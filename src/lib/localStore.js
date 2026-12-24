// Standalone LocalStorage + Optional Firebase RTDB Cloud Sync engine
// Allows e-Khairat Kematian to run directly via file:///.../index.html or GitHub Pages without a backend server.

const DB_KEY = 'ekhairat_standalone_db_v1';
const CLOUD_URL_KEY = 'ekhairat_cloud_sync_url';
// Jika mahu semua peranti terus sambung tanpa taip URL, masukkan URL Firebase anda di bawah sebelum build:
const DEFAULT_CLOUD_SYNC_URL = '';

function defaultDb() {
  return {
    seq: { orgs: 0, users: 0, members: 0, dependents: 0, deaths: 0, contribs: 0, annuals: 0, txs: 0 },
    organizations: [],
    users: [],
    members: [],
    dependents: [],
    deaths: [],
    death_contributions: [],
    annual_fees: [],
    transactions: [],
  };
}

export function getCloudSyncUrl() {
  return localStorage.getItem(CLOUD_URL_KEY) || DEFAULT_CLOUD_SYNC_URL;
}

export function setCloudSyncUrl(url) {
  const clean = (url || '').trim().replace(/\/+$/, '');
  if (clean) localStorage.setItem(CLOUD_URL_KEY, clean);
  else localStorage.removeItem(CLOUD_URL_KEY);
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return defaultDb();
    return { ...defaultDb(), ...JSON.parse(raw) };
  } catch {
    return defaultDb();
  }
}

function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  const cloudUrl = getCloudSyncUrl();
  if (cloudUrl) {
    fetch(`${cloudUrl}/ekhairat_db.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(db),
    }).catch(() => {});
  }
}

export async function pullFromCloud() {
  const cloudUrl = getCloudSyncUrl();
  if (!cloudUrl) throw new Error('Sila masukkan URL Firebase Realtime Database dahulu.');
  const res = await fetch(`${cloudUrl}/ekhairat_db.json`);
  if (!res.ok) throw new Error(`Gagal menyegerak dari awan (${res.status})`);
  const data = await res.json();
  if (data && Array.isArray(data.organizations)) {
    localStorage.setItem(DB_KEY, JSON.stringify({ ...defaultDb(), ...data }));
    return true;
  }
  return false;
}

export async function pushToCloud() {
  const cloudUrl = getCloudSyncUrl();
  if (!cloudUrl) throw new Error('Sila masukkan URL Firebase Realtime Database dahulu.');
  const db = loadDb();
  const res = await fetch(`${cloudUrl}/ekhairat_db.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(db),
  });
  if (!res.ok) throw new Error(`Gagal memuat naik ke awan (${res.status})`);
  return true;
}

export function importJsonBackup(payload) {
  if (!payload || !payload.organization) {
    throw new Error('Format fail sandaran JSON tidak sah.');
  }
  const db = loadDb();
  const org = payload.organization;
  const exists = db.organizations.find((o) => o.id === org.id);
  if (!exists) db.organizations.push(org);

  const mergeList = (target, incoming) => {
    if (!Array.isArray(incoming)) return;
    for (const item of incoming) {
      if (!target.some((x) => x.id === item.id)) target.push(item);
    }
  };
  mergeList(db.members, payload.members);
  mergeList(db.dependents, payload.dependents);
  mergeList(db.deaths, payload.deaths);
  mergeList(db.death_contributions, payload.death_contributions);
  mergeList(db.annual_fees, payload.annual_fees);
  mergeList(db.transactions, payload.transactions);
  saveDb(db);
}

function nextCode(arr, orgId, prefix) {
  const count = arr.filter((x) => x.org_id === orgId).length + 1;
  return `${prefix}-${String(count).padStart(4, '0')}`;
}

function makeToken(user) {
  return `local:${user.id}:${user.org_id}`;
}

function parseUserFromToken(db, token) {
  if (!token || !token.startsWith('local:')) return null;
  const [, uid] = token.split(':');
  const u = db.users.find((x) => x.id === Number(uid));
  if (!u || !u.is_active) return null;
  const { password_hash, ...safe } = u;
  return safe;
}

export async function handleLocalApi(path, options = {}, token = null) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const [cleanPath, queryStr] = path.split('?');
  const query = new URLSearchParams(queryStr || '');
  const db = loadDb();

  // AUTH
  if (cleanPath === '/auth/register-org' && method === 'POST') {
    if (getCloudSyncUrl()) {
      try {
        await pullFromCloud();
      } catch {}
    }
    const freshDb = loadDb();
    Object.assign(db, freshDb);
    const {
      org_name,
      org_type = 'Badan Khairat Kematian',
      reg_no = '',
      org_phone = '',
      org_address = '',
      deposit_amount = 50,
      death_fee_amount = 10,
      benefit_amount = 1500,
      logo_data = '',
      full_name,
      email,
      user_phone = '',
      password,
    } = body;

    if (!org_name?.trim() || !full_name?.trim() || !email?.trim() || !password || password.length < 6) {
      throw new Error('Sila lengkapkan Nama Badan Khairat, Nama Pentadbir, Emel, dan Kata Laluan (min. 6 aksara).');
    }
    if (db.users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      throw new Error('Emel ini telah didaftarkan. Sila guna emel lain atau log masuk.');
    }

    db.seq.orgs += 1;
    const org = {
      id: db.seq.orgs,
      name: org_name.trim(),
      type: org_type.trim(),
      reg_no: reg_no.trim(),
      phone: org_phone.trim(),
      address: org_address.trim(),
      deposit_amount: Number(deposit_amount) || 50,
      death_fee_amount: Number(death_fee_amount) || 10,
      benefit_amount: Number(benefit_amount) || 1500,
      chairman_name: full_name.trim(),
      treasurer_name: '',
      auditor_name: '',
      logo_data: logo_data || '',
      created_at: new Date().toISOString(),
    };
    db.organizations.push(org);

    db.seq.users += 1;
    const userRow = {
      id: db.seq.users,
      org_id: org.id,
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      phone: user_phone.trim(),
      password_hash: password,
      role: 'Admin',
      is_active: 1,
      created_at: new Date().toISOString(),
    };
    db.users.push(userRow);
    saveDb(db);

    const { password_hash, ...user } = userRow;
    return { token: makeToken(user), user, org };
  }

  if (cleanPath === '/auth/login' && method === 'POST') {
    if (getCloudSyncUrl()) {
      try {
        await pullFromCloud();
      } catch {}
    }
    const freshDb = loadDb();
    Object.assign(db, freshDb);
    const { email, password } = body;
    const u = db.users.find((x) => x.email.toLowerCase() === (email || '').trim().toLowerCase());
    if (!u || u.password_hash !== password) {
      throw new Error('Emel atau kata laluan tidak tepat.');
    }
    if (!u.is_active) throw new Error('Akaun anda telah dinyahaktifkan oleh pentadbir.');
    const org = db.organizations.find((o) => o.id === u.org_id);
    const { password_hash, ...user } = u;
    return { token: makeToken(user), user, org };
  }

  const user = parseUserFromToken(db, token);
  if (!user) throw new Error('Sesi tamat atau tidak sah. Sila log masuk semula.');
  const orgId = user.org_id;
  const org = db.organizations.find((o) => o.id === orgId);

  if (cleanPath === '/auth/me') {
    return { user, org };
  }

  // DASHBOARD
  if (cleanPath === '/dashboard') {
    const orgTx = db.transactions.filter((t) => t.org_id === orgId);
    const masuk = orgTx.filter((t) => t.type === 'Masuk');
    const keluar = orgTx.filter((t) => t.type === 'Keluar');
    const totalMasuk = masuk.reduce((s, t) => s + Number(t.amount), 0);
    const totalKeluar = keluar.reduce((s, t) => s + Number(t.amount), 0);

    const orgMembers = db.members.filter((m) => m.org_id === orgId);
    const activeMembers = orgMembers.filter((m) => m.status === 'Aktif');
    const totalDeposits = orgMembers.reduce((s, m) => s + Number(m.deposit_balance), 0);

    const orgContribs = db.death_contributions.filter((c) => c.org_id === orgId);
    const unpaid = orgContribs.filter((c) => c.status === 'Belum Bayar');
    const unpaidMembers = new Set(unpaid.map((c) => c.member_id)).size;

    const orgDeaths = db.deaths
      .filter((d) => d.org_id === orgId)
      .sort((a, b) => b.death_date.localeCompare(a.death_date) || b.id - a.id);

    const recentDeaths = orgDeaths.slice(0, 5).map((d) => {
      const dc = orgContribs.filter((c) => c.death_id === d.id);
      const paid = dc.filter((c) => c.status === 'Sudah Bayar');
      return {
        ...d,
        paid_count: paid.length,
        total_billed: dc.length,
        collected_amount: paid.reduce((s, c) => s + Number(c.amount), 0),
      };
    });

    const monthMap = new Map();
    for (const t of orgTx) {
      const m = (t.tx_date || '').slice(0, 7);
      if (!monthMap.has(m)) monthMap.set(m, { month: m, masuk: 0, keluar: 0 });
      const entry = monthMap.get(m);
      if (t.type === 'Masuk') entry.masuk += Number(t.amount);
      else entry.keluar += Number(t.amount);
    }

    const currentYear = new Date().getFullYear();
    const orgAnnuals = (db.annual_fees || []).filter((a) => a.org_id === orgId && a.fee_year === currentYear);

    return {
      totalBalance: totalMasuk - totalKeluar,
      totalMasuk,
      masukCount: masuk.length,
      totalKeluar,
      keluarCount: keluar.length,
      memberStats: {
        total: orgMembers.length,
        active_count: activeMembers.length,
        total_deposits: totalDeposits,
      },
      unpaidStats: {
        unpaid_count: unpaid.length,
        unpaid_amount: unpaid.reduce((s, c) => s + Number(c.amount), 0),
        unpaid_members: unpaidMembers,
      },
      deathStats: {
        total_deaths: orgDeaths.length,
        total_benefits_paid: orgDeaths.filter((d) => d.benefit_paid).reduce((s, d) => s + Number(d.benefit_amount), 0),
      },
      annualStats: {
        total_billed: orgAnnuals.length,
        paid_count: orgAnnuals.filter((a) => a.status === 'Sudah Bayar').length,
        unpaid_count: orgAnnuals.filter((a) => a.status === 'Belum Bayar').length,
        collected_amount: orgAnnuals.filter((a) => a.status === 'Sudah Bayar').reduce((s, a) => s + Number(a.amount), 0),
      },
      currentYear,
      recentDeaths,
      monthly: Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-12),
    };
  }

  // MEMBERS
  if (cleanPath === '/members' && method === 'GET') {
    const currentYear = new Date().getFullYear();
    const orgMembers = db.members.filter((m) => m.org_id === orgId).sort((a, b) => b.id - a.id);
    return orgMembers.map((m) => {
      const deps = db.dependents.filter((d) => d.member_id === m.id);
      const unpaid = db.death_contributions.filter((c) => c.member_id === m.id && c.status === 'Belum Bayar');
      const paidAnnuals = (db.annual_fees || []).filter((a) => a.member_id === m.id && a.status === 'Sudah Bayar');
      const paidContribs = db.death_contributions.filter((c) => c.member_id === m.id && c.status === 'Sudah Bayar');
      const ann = (db.annual_fees || []).find((a) => a.member_id === m.id && a.fee_year === currentYear);

      const receipts = [
        ...paidAnnuals.map((a) => ({
          receipt_no: a.receipt_no,
          amount: a.amount,
          payment_method: a.payment_method,
          paid_at: a.paid_at,
          purpose: `Yuran Tahunan Khairat Tahun ${a.fee_year}`,
        })),
        ...paidContribs.map((c) => {
          const d = db.deaths.find((x) => x.id === c.death_id);
          return {
            receipt_no: c.receipt_no,
            amount: c.amount,
            payment_method: c.payment_method,
            paid_at: c.paid_at,
            purpose: `Kutipan Kematian ${d?.case_no || ''} (${d?.deceased_name || ''})`,
          };
        }),
      ];

      return {
        ...m,
        dependents: deps,
        unpaid_count: unpaid.length,
        unpaid_amount: unpaid.reduce((s, c) => s + Number(c.amount), 0),
        annual_status: ann?.status || 'Belum Bayar',
        annual_receipt_no: ann?.receipt_no || '',
        receipts,
      };
    });
  }

  if (cleanPath === '/members' && method === 'POST') {
    const {
      full_name,
      ic_number,
      phone,
      address = '',
      deposit_balance,
      status = 'Aktif',
      registered_at,
      notes = '',
      dependents = [],
    } = body;
    if (!full_name?.trim() || !ic_number?.trim() || !phone?.trim()) {
      throw new Error('Nama penuh, No. IC, dan No. Telefon ahli wajib diisi.');
    }
    const regDate = registered_at || new Date().toISOString().slice(0, 10);
    const regYear = Number(regDate.slice(0, 4)) || new Date().getFullYear();

    const priorDeaths = db.deaths.filter(
      (d) => d.org_id === orgId && (d.death_date || '').startsWith(String(regYear))
    );
    const annualAmt = Number(org?.deposit_amount ?? 50);
    const priorDeathsTotal = priorDeaths.reduce(
      (s, d) => s + Number(d.fee_per_member || org?.death_fee_amount || 10),
      0
    );
    const expectedTotal = annualAmt + priorDeathsTotal;

    const depAmt = deposit_balance !== undefined ? Number(deposit_balance) : expectedTotal;
    const memberNo = nextCode(db.members, orgId, 'KHR');

    db.seq.members += 1;
    const member = {
      id: db.seq.members,
      org_id: orgId,
      member_no: memberNo,
      full_name: full_name.trim(),
      ic_number: ic_number.trim(),
      phone: phone.trim(),
      address: address.trim(),
      deposit_balance: depAmt,
      initial_deposit: depAmt,
      status,
      registered_at: regDate,
      notes: notes.trim(),
    };
    db.members.push(member);

    for (const d of dependents) {
      if (d.full_name?.trim()) {
        db.seq.dependents += 1;
        db.dependents.push({
          id: db.seq.dependents,
          org_id: orgId,
          member_id: member.id,
          full_name: d.full_name.trim(),
          ic_number: (d.ic_number || '').trim(),
          phone: (d.phone || '').trim(),
          relationship: d.relationship || 'Pasangan',
          is_primary_heir: d.is_primary_heir ? 1 : 0,
          is_deceased: 0,
        });
      }
    }

    db.seq.annuals = (db.seq.annuals || 0) + 1;
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const payMethod = body.payment_method || 'Tunai';

    let regReceipt = null;
    if (depAmt > 0) {
      const refNo = nextCode(db.transactions, orgId, 'THN');
      regReceipt = {
        receipt_no: refNo,
        member_name: member.full_name,
        member_no: memberNo,
        ic_number: member.ic_number,
        amount: depAmt,
        payment_method: payMethod,
        paid_at: nowStr,
        purpose:
          depAmt > annualAmt
            ? `Pendaftaran Ahli & Yuran Tahunan ${regYear} + Kematian Terdahulu`
            : `Pendaftaran Ahli & Yuran Tahunan ${regYear}`,
      };
      db.annual_fees.push({
        id: db.seq.annuals,
        org_id: orgId,
        member_id: member.id,
        fee_year: regYear,
        amount: annualAmt,
        status: 'Sudah Bayar',
        payment_method: payMethod,
        paid_at: nowStr,
        receipt_no: refNo,
      });

      db.seq.txs += 1;
      db.transactions.push({
        id: db.seq.txs,
        org_id: orgId,
        type: 'Masuk',
        category: 'Yuran Tahunan Ahli',
        amount: annualAmt,
        tx_date: regDate,
        reference_no: refNo,
        party_name: member.full_name,
        member_id: member.id,
        notes: `Yuran tahunan ${regYear} & pendaftaran ahli ${memberNo}`,
      });

      let remaining = Math.max(0, depAmt - annualAmt);
      for (const pd of priorDeaths) {
        const fee = Number(pd.fee_per_member || org?.death_fee_amount || 10);
        db.seq.contribs += 1;
        if (remaining >= fee) {
          remaining -= fee;
          const kRef = nextCode(db.death_contributions, orgId, 'KUT');
          db.death_contributions.push({
            id: db.seq.contribs,
            org_id: orgId,
            death_id: pd.id,
            member_id: member.id,
            amount: fee,
            status: 'Sudah Bayar',
            payment_method: payMethod,
            paid_at: nowStr,
            receipt_no: kRef,
          });
          db.seq.txs += 1;
          db.transactions.push({
            id: db.seq.txs,
            org_id: orgId,
            type: 'Masuk',
            category: 'Kutipan Kematian Ahli',
            amount: fee,
            tx_date: regDate,
            reference_no: kRef,
            party_name: member.full_name,
            member_id: member.id,
            death_id: pd.id,
            notes: `Kutipan kematian terdahulu ${pd.case_no} (${pd.deceased_name}) semasa pendaftaran ahli lewat`,
          });
        } else {
          db.death_contributions.push({
            id: db.seq.contribs,
            org_id: orgId,
            death_id: pd.id,
            member_id: member.id,
            amount: fee,
            status: 'Belum Bayar',
            payment_method: '',
            paid_at: '',
            receipt_no: '',
          });
        }
      }
    } else {
      db.annual_fees.push({
        id: db.seq.annuals,
        org_id: orgId,
        member_id: member.id,
        fee_year: regYear,
        amount: annualAmt,
        status: 'Belum Bayar',
        payment_method: '',
        paid_at: '',
        receipt_no: '',
      });
      for (const pd of priorDeaths) {
        const fee = Number(pd.fee_per_member || org?.death_fee_amount || 10);
        db.seq.contribs += 1;
        db.death_contributions.push({
          id: db.seq.contribs,
          org_id: orgId,
          death_id: pd.id,
          member_id: member.id,
          amount: fee,
          status: 'Belum Bayar',
          payment_method: '',
          paid_at: '',
          receipt_no: '',
        });
      }
    }
    saveDb(db);
    return { id: member.id, member_no: memberNo, receipt: regReceipt };
  }

  const memberTopupMatch = cleanPath.match(/^\/members\/(\d+)\/topup$/);
  if (memberTopupMatch && method === 'POST') {
    const memberId = Number(memberTopupMatch[1]);
    const amount = Number(body.amount || 0);
    const m = db.members.find((x) => x.id === memberId && x.org_id === orgId);
    if (!m) throw new Error('Ahli tidak ditemui.');
    m.deposit_balance += amount;
    db.seq.txs += 1;
    db.transactions.push({
      id: db.seq.txs,
      org_id: orgId,
      type: 'Masuk',
      category: 'Tambah Nilai Deposit',
      amount,
      tx_date: new Date().toISOString().slice(0, 10),
      reference_no: nextCode(db.transactions, orgId, 'RES'),
      party_name: m.full_name,
      member_id: m.id,
      notes: body.notes || 'Tambah nilai deposit ahli',
    });
    saveDb(db);
    return { success: true, new_balance: m.deposit_balance };
  }

  const memberIdMatch = cleanPath.match(/^\/members\/(\d+)$/);
  if (memberIdMatch && method === 'PUT') {
    const memberId = Number(memberIdMatch[1]);
    const m = db.members.find((x) => x.id === memberId && x.org_id === orgId);
    if (!m) throw new Error('Ahli tidak ditemui.');
    m.full_name = (body.full_name || m.full_name).trim();
    m.ic_number = (body.ic_number || m.ic_number).trim();
    m.phone = (body.phone || m.phone).trim();
    m.address = (body.address ?? m.address).trim();
    m.status = body.status || m.status;
    m.notes = (body.notes ?? m.notes).trim();

    if (Array.isArray(body.dependents)) {
      db.dependents = db.dependents.filter((d) => d.member_id !== memberId);
      for (const d of body.dependents) {
        if (d.full_name?.trim()) {
          db.seq.dependents += 1;
          db.dependents.push({
            id: db.seq.dependents,
            org_id: orgId,
            member_id: memberId,
            full_name: d.full_name.trim(),
            ic_number: (d.ic_number || '').trim(),
            phone: (d.phone || '').trim(),
            relationship: d.relationship || 'Pasangan',
            is_primary_heir: d.is_primary_heir ? 1 : 0,
            is_deceased: d.is_deceased ? 1 : 0,
          });
        }
      }
    }

    let updatedReceipt = null;
    if (body.pay_annual_now) {
      const currentYear = new Date().getFullYear();
      const annualAmt = Number(org?.deposit_amount ?? 50);
      if (!Array.isArray(db.annual_fees)) db.annual_fees = [];
      let feeRow = db.annual_fees.find(
        (a) => a.org_id === orgId && a.member_id === memberId && a.fee_year === currentYear
      );
      if (!feeRow || feeRow.status !== 'Sudah Bayar') {
        const payMethod = body.payment_method || 'Tunai';
        const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
        const receiptNo = nextCode(db.annual_fees, orgId, 'THN');
        if (feeRow) {
          feeRow.status = 'Sudah Bayar';
          feeRow.payment_method = payMethod;
          feeRow.paid_at = nowStr;
          feeRow.receipt_no = receiptNo;
        } else {
          db.seq.annuals = (db.seq.annuals || 0) + 1;
          feeRow = {
            id: db.seq.annuals,
            org_id: orgId,
            member_id: memberId,
            fee_year: currentYear,
            amount: annualAmt,
            status: 'Sudah Bayar',
            payment_method: payMethod,
            paid_at: nowStr,
            receipt_no: receiptNo,
          };
          db.annual_fees.push(feeRow);
        }
        db.seq.txs += 1;
        db.transactions.push({
          id: db.seq.txs,
          org_id: orgId,
          type: 'Masuk',
          category: 'Yuran Tahunan Ahli',
          amount: feeRow.amount,
          tx_date: nowStr.slice(0, 10),
          reference_no: receiptNo,
          party_name: m.full_name,
          member_id: memberId,
          notes: `Yuran Tahunan ${currentYear} (Kemaskini Ahli) - ${payMethod}`,
        });
        updatedReceipt = {
          receipt_no: receiptNo,
          member_name: m.full_name,
          member_no: m.member_no,
          ic_number: m.ic_number,
          amount: feeRow.amount,
          payment_method: payMethod,
          paid_at: nowStr,
          purpose: `Yuran Tahunan Khairat Tahun ${currentYear}`,
        };
      }
    }

    saveDb(db);
    return { success: true, receipt: updatedReceipt };
  }

  if (memberIdMatch && method === 'DELETE') {
    const memberId = Number(memberIdMatch[1]);
    db.members = db.members.filter((m) => !(m.id === memberId && m.org_id === orgId));
    db.dependents = db.dependents.filter((d) => d.member_id !== memberId);
    db.death_contributions = db.death_contributions.filter((c) => c.member_id !== memberId);
    saveDb(db);
    return { success: true };
  }

  // DEATHS
  if (cleanPath === '/deaths' && method === 'GET') {
    return db.deaths
      .filter((d) => d.org_id === orgId)
      .sort((a, b) => b.death_date.localeCompare(a.death_date) || b.id - a.id)
      .map((d) => {
        const dc = db.death_contributions.filter((c) => c.death_id === d.id);
        const paid = dc.filter((c) => c.status === 'Sudah Bayar');
        const unpaid = dc.filter((c) => c.status === 'Belum Bayar');
        return {
          ...d,
          paid_count: paid.length,
          unpaid_count: unpaid.length,
          total_billed: dc.length,
          collected_amount: paid.reduce((s, c) => s + Number(c.amount), 0),
        };
      });
  }

  if (cleanPath === '/deaths' && method === 'POST') {
    const {
      deceased_name,
      deceased_ic = '',
      member_id = null,
      dependent_id = null,
      death_date,
      burial_date = '',
      heir_name = '',
      heir_phone = '',
      fee_per_member,
      benefit_amount,
      pay_benefit_now = false,
      payment_method = 'Tunai',
      auto_deduct_deposit = false,
      notes = '',
    } = body;
    if (!deceased_name?.trim() || !death_date) {
      throw new Error('Nama si mati dan tarikh kematian wajib diisi.');
    }
    const caseNo = nextCode(db.deaths, orgId, 'KMT');
    const fee = fee_per_member !== undefined ? Number(fee_per_member) : Number(org?.death_fee_amount ?? 10);
    const benefit = benefit_amount !== undefined ? Number(benefit_amount) : Number(org?.benefit_amount ?? 1500);
    const voucherNo = pay_benefit_now ? nextCode(db.transactions, orgId, 'BAU') : '';
    const paidDate = pay_benefit_now ? new Date().toISOString().slice(0, 10) : '';

    db.seq.deaths += 1;
    const death = {
      id: db.seq.deaths,
      org_id: orgId,
      case_no: caseNo,
      deceased_name: deceased_name.trim(),
      deceased_ic: deceased_ic.trim(),
      member_id: member_id ? Number(member_id) : null,
      dependent_id: dependent_id ? Number(dependent_id) : null,
      death_date,
      burial_date,
      heir_name: heir_name.trim(),
      heir_phone: heir_phone.trim(),
      fee_per_member: fee,
      benefit_amount: benefit,
      benefit_paid: pay_benefit_now ? 1 : 0,
      benefit_paid_date: paidDate,
      payment_method: pay_benefit_now ? payment_method : '',
      voucher_no: voucherNo,
      notes: notes.trim(),
    };
    db.deaths.push(death);

    if (dependent_id) {
      const dep = db.dependents.find((x) => x.id === Number(dependent_id));
      if (dep) dep.is_deceased = 1;
    } else if (member_id) {
      const mem = db.members.find((x) => x.id === Number(member_id));
      if (mem) mem.status = 'Meninggal';
    }

    const activeMembers = db.members.filter((m) => m.org_id === orgId && m.status === 'Aktif');
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    for (const m of activeMembers) {
      db.seq.contribs += 1;
      if (auto_deduct_deposit && m.deposit_balance >= fee) {
        m.deposit_balance -= fee;
        db.death_contributions.push({
          id: db.seq.contribs,
          org_id: orgId,
          death_id: death.id,
          member_id: m.id,
          amount: fee,
          status: 'Sudah Bayar',
          payment_method: 'Tolak Deposit',
          paid_at: nowStr,
          receipt_no: nextCode(db.death_contributions, orgId, 'KUT'),
        });
      } else {
        db.death_contributions.push({
          id: db.seq.contribs,
          org_id: orgId,
          death_id: death.id,
          member_id: m.id,
          amount: fee,
          status: 'Belum Bayar',
          payment_method: '',
          paid_at: '',
          receipt_no: '',
        });
      }
    }

    if (pay_benefit_now && benefit > 0) {
      db.seq.txs += 1;
      db.transactions.push({
        id: db.seq.txs,
        org_id: orgId,
        type: 'Keluar',
        category: 'Manfaat Kematian Waris',
        amount: benefit,
        tx_date: paidDate,
        reference_no: voucherNo,
        party_name: heir_name.trim() || deceased_name.trim(),
        death_id: death.id,
        notes: `Bayaran manfaat kematian kes ${caseNo} (${deceased_name.trim()})`,
      });
    }
    saveDb(db);
    return { id: death.id, case_no: caseNo, billed_members: activeMembers.length };
  }

  const deathPayMatch = cleanPath.match(/^\/deaths\/(\d+)\/pay-benefit$/);
  if (deathPayMatch && method === 'POST') {
    const deathId = Number(deathPayMatch[1]);
    const d = db.deaths.find((x) => x.id === deathId && x.org_id === orgId);
    if (!d) throw new Error('Rekod kematian tidak ditemui.');
    if (d.benefit_paid) throw new Error('Manfaat kematian telah pun dibayar.');
    const pDate = body.paid_date || new Date().toISOString().slice(0, 10);
    const voucherNo = nextCode(db.transactions, orgId, 'BAU');
    const recipient = (body.heir_name || d.heir_name || d.deceased_name).trim();
    d.benefit_paid = 1;
    d.benefit_paid_date = pDate;
    d.payment_method = body.payment_method || 'Tunai';
    d.voucher_no = voucherNo;
    d.heir_name = recipient;

    db.seq.txs += 1;
    db.transactions.push({
      id: db.seq.txs,
      org_id: orgId,
      type: 'Keluar',
      category: 'Manfaat Kematian Waris',
      amount: d.benefit_amount,
      tx_date: pDate,
      reference_no: voucherNo,
      party_name: recipient,
      death_id: d.id,
      notes: `Bayaran manfaat kematian kes ${d.case_no} (${d.deceased_name})`,
    });
    saveDb(db);
    return { success: true, voucher_no: voucherNo };
  }

  const deathIdMatch = cleanPath.match(/^\/deaths\/(\d+)$/);
  if (deathIdMatch && method === 'DELETE') {
    const deathId = Number(deathIdMatch[1]);
    db.deaths = db.deaths.filter((d) => !(d.id === deathId && d.org_id === orgId));
    db.death_contributions = db.death_contributions.filter((c) => c.death_id !== deathId);
    saveDb(db);
    return { success: true };
  }

  // QUICK PAYMENT CHECK
  if (cleanPath === '/payments/matrix') {
    const reqYear = query.get('year');
    const deaths = db.deaths
      .filter((d) => d.org_id === orgId && (!reqYear || reqYear === 'all' || (d.death_date || '').startsWith(reqYear)))
      .sort((a, b) => b.death_date.localeCompare(a.death_date) || b.id - a.id);

    const reqDeathId = query.get('death_id');
    let selectedDeathId =
      reqDeathId === 'all' ? 'all' : reqDeathId ? Number(reqDeathId) : deaths[0]?.id || null;
    if (selectedDeathId && selectedDeathId !== 'all' && !deaths.some((d) => d.id === selectedDeathId)) {
      selectedDeathId = deaths[0]?.id || null;
    }
    const status = query.get('status') || 'all';
    const q = (query.get('q') || '').trim().toLowerCase();

    const deathIdSet = new Set(deaths.map((d) => d.id));
    // Ensure every active member has a contribution row for deaths in scope
    const activeMembers = db.members.filter((m) => m.org_id === orgId && m.status === 'Aktif');
    let addedContrib = false;
    for (const d of deaths) {
      if (selectedDeathId && selectedDeathId !== 'all' && d.id !== selectedDeathId) continue;
      for (const m of activeMembers) {
        if (!d.dependent_id && d.member_id === m.id) continue;
        const exists = db.death_contributions.some((c) => c.death_id === d.id && c.member_id === m.id);
        if (!exists) {
          db.seq.contribs += 1;
          db.death_contributions.push({
            id: db.seq.contribs,
            org_id: orgId,
            death_id: d.id,
            member_id: m.id,
            amount: Number(d.fee_per_member || org?.death_fee_amount || 10),
            status: 'Belum Bayar',
            payment_method: '',
            paid_at: '',
            receipt_no: '',
          });
          addedContrib = true;
        }
      }
    }
    if (addedContrib) saveDb(db);

    const baseContribs = db.death_contributions.filter(
      (c) =>
        c.org_id === orgId &&
        deathIdSet.has(c.death_id) &&
        (selectedDeathId === 'all' || !selectedDeathId || c.death_id === selectedDeathId)
    );

    const summary = {
      total: baseContribs.length,
      paid: baseContribs.filter((c) => c.status === 'Sudah Bayar').length,
      unpaid: baseContribs.filter((c) => c.status === 'Belum Bayar').length,
      collected_amount: baseContribs.filter((c) => c.status === 'Sudah Bayar').reduce((s, c) => s + Number(c.amount), 0),
      expected_amount: baseContribs.reduce((s, c) => s + Number(c.amount), 0),
    };

    const rows = baseContribs
      .map((c) => {
        const m = db.members.find((x) => x.id === c.member_id);
        const d = deaths.find((x) => x.id === c.death_id);
        if (!m || !d) return null;
        return {
          ...c,
          member_no: m.member_no,
          full_name: m.full_name,
          ic_number: m.ic_number,
          phone: m.phone,
          deposit_balance: m.deposit_balance,
          case_no: d.case_no,
          deceased_name: d.deceased_name,
          death_date: d.death_date,
        };
      })
      .filter(Boolean)
      .filter((r) => (status === 'all' ? true : r.status === status))
      .filter((r) =>
        !q
          ? true
          : r.full_name.toLowerCase().includes(q) ||
            r.ic_number.toLowerCase().includes(q) ||
            r.phone.toLowerCase().includes(q) ||
            r.member_no.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Belum Bayar' ? -1 : 1;
        return a.full_name.localeCompare(b.full_name);
      });

    return { deaths, selectedDeathId, summary, rows };
  }

  if (cleanPath === '/payments/mark-paid' && method === 'POST') {
    const { contribution_id, payment_method = 'Tunai' } = body;
    const c = db.death_contributions.find((x) => x.id === Number(contribution_id) && x.org_id === orgId);
    if (!c) throw new Error('Rekod bil tidak ditemui.');
    const m = db.members.find((x) => x.id === c.member_id);
    const d = db.deaths.find((x) => x.id === c.death_id);
    if (payment_method === 'Tolak Deposit' && m.deposit_balance < c.amount) {
      throw new Error(`Baki deposit ${m.full_name} (${m.deposit_balance}) tidak mencukupi.`);
    }

    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const receiptNo = nextCode(db.death_contributions, orgId, 'KUT');
    c.status = 'Sudah Bayar';
    c.payment_method = payment_method;
    c.paid_at = nowStr;
    c.receipt_no = receiptNo;

    if (payment_method === 'Tolak Deposit') {
      m.deposit_balance -= c.amount;
    } else {
      db.seq.txs += 1;
      db.transactions.push({
        id: db.seq.txs,
        org_id: orgId,
        type: 'Masuk',
        category: 'Kutipan Kematian Ahli',
        amount: c.amount,
        tx_date: nowStr.slice(0, 10),
        reference_no: receiptNo,
        party_name: m.full_name,
        member_id: m.id,
        death_id: c.death_id,
        notes: `Kutipan kematian ${d?.case_no || ''} (${d?.deceased_name || ''}) - ${payment_method}`,
      });
    }
    saveDb(db);
    return { success: true, receipt_no: receiptNo };
  }

  if (cleanPath === '/payments/mark-unpaid' && method === 'POST') {
    const c = db.death_contributions.find((x) => x.id === Number(body.contribution_id) && x.org_id === orgId);
    if (!c) throw new Error('Rekod bil tidak ditemui.');
    if (c.payment_method === 'Tolak Deposit') {
      const m = db.members.find((x) => x.id === c.member_id);
      if (m) m.deposit_balance += c.amount;
    } else if (c.receipt_no) {
      db.transactions = db.transactions.filter((t) => !(t.org_id === orgId && t.reference_no === c.receipt_no));
    }
    c.status = 'Belum Bayar';
    c.payment_method = '';
    c.paid_at = '';
    c.receipt_no = '';
    saveDb(db);
    return { success: true };
  }

  // ANNUAL FEES COLLECTION (YURAN TAHUNAN RM50)
  if (cleanPath === '/annual-fees' && method === 'GET') {
    const year = Number(query.get('year')) || new Date().getFullYear();
    const status = query.get('status') || 'all';
    const q = (query.get('q') || '').trim().toLowerCase();
    const feeAmount = Number(org?.deposit_amount ?? 50);

    if (!Array.isArray(db.annual_fees)) db.annual_fees = [];
    const activeMembers = db.members.filter((m) => m.org_id === orgId && m.status === 'Aktif');
    let added = false;
    for (const m of activeMembers) {
      const exists = db.annual_fees.some((a) => a.org_id === orgId && a.member_id === m.id && a.fee_year === year);
      if (!exists) {
        db.seq.annuals = (db.seq.annuals || 0) + 1;
        db.annual_fees.push({
          id: db.seq.annuals,
          org_id: orgId,
          member_id: m.id,
          fee_year: year,
          amount: feeAmount,
          status: 'Belum Bayar',
          payment_method: '',
          paid_at: '',
          receipt_no: '',
        });
        added = true;
      }
    }
    if (added) saveDb(db);

    const base = db.annual_fees.filter((a) => a.org_id === orgId && a.fee_year === year);
    const summary = {
      total: base.length,
      paid: base.filter((a) => a.status === 'Sudah Bayar').length,
      unpaid: base.filter((a) => a.status === 'Belum Bayar').length,
      collected_amount: base.filter((a) => a.status === 'Sudah Bayar').reduce((s, a) => s + Number(a.amount), 0),
      expected_amount: base.reduce((s, a) => s + Number(a.amount), 0),
    };

    const rows = base
      .map((a) => {
        const m = db.members.find((x) => x.id === a.member_id);
        if (!m) return null;
        return {
          ...a,
          member_no: m.member_no,
          full_name: m.full_name,
          ic_number: m.ic_number,
          phone: m.phone,
          member_status: m.status,
        };
      })
      .filter(Boolean)
      .filter((r) => (status === 'all' ? true : r.status === status))
      .filter((r) =>
        !q
          ? true
          : r.full_name.toLowerCase().includes(q) ||
            r.ic_number.toLowerCase().includes(q) ||
            r.phone.toLowerCase().includes(q) ||
            r.member_no.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Belum Bayar' ? -1 : 1;
        return a.full_name.localeCompare(b.full_name);
      });

    return { year, summary, rows };
  }

  if (cleanPath === '/annual-fees/mark-paid' && method === 'POST') {
    const { fee_id, payment_method = 'Tunai' } = body;
    const f = (db.annual_fees || []).find((x) => x.id === Number(fee_id) && x.org_id === orgId);
    if (!f) throw new Error('Rekod yuran tahunan tidak ditemui.');
    const m = db.members.find((x) => x.id === f.member_id);
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const receiptNo = nextCode(db.annual_fees, orgId, 'THN');
    f.status = 'Sudah Bayar';
    f.payment_method = payment_method;
    f.paid_at = nowStr;
    f.receipt_no = receiptNo;

    db.seq.txs += 1;
    db.transactions.push({
      id: db.seq.txs,
      org_id: orgId,
      type: 'Masuk',
      category: 'Yuran Tahunan Ahli',
      amount: f.amount,
      tx_date: nowStr.slice(0, 10),
      reference_no: receiptNo,
      party_name: m?.full_name || '',
      member_id: f.member_id,
      notes: `Yuran Tahunan ${f.fee_year} - ${payment_method}`,
    });
    saveDb(db);
    return { success: true, receipt_no: receiptNo };
  }

  if (cleanPath === '/annual-fees/mark-unpaid' && method === 'POST') {
    const f = (db.annual_fees || []).find((x) => x.id === Number(body.fee_id) && x.org_id === orgId);
    if (!f) throw new Error('Rekod yuran tahunan tidak ditemui.');
    if (f.receipt_no) {
      db.transactions = db.transactions.filter((t) => !(t.org_id === orgId && t.reference_no === f.receipt_no));
    }
    f.status = 'Belum Bayar';
    f.payment_method = '';
    f.paid_at = '';
    f.receipt_no = '';
    saveDb(db);
    return { success: true };
  }

  // TRANSACTIONS
  if (cleanPath === '/transactions' && method === 'GET') {
    return db.transactions
      .filter((t) => t.org_id === orgId)
      .sort((a, b) => b.tx_date.localeCompare(a.tx_date) || b.id - a.id);
  }

  if (cleanPath === '/transactions' && method === 'POST') {
    const { type, category, amount, tx_date, reference_no = '', party_name = '', notes = '' } = body;
    db.seq.txs += 1;
    const ref = reference_no.trim() || nextCode(db.transactions, orgId, type === 'Masuk' ? 'RES' : 'BAU');
    db.transactions.push({
      id: db.seq.txs,
      org_id: orgId,
      type,
      category: category.trim(),
      amount: Number(amount),
      tx_date: tx_date || new Date().toISOString().slice(0, 10),
      reference_no: ref,
      party_name: party_name.trim(),
      notes: notes.trim(),
    });
    saveDb(db);
    return { id: db.seq.txs, reference_no: ref };
  }

  const txIdMatch = cleanPath.match(/^\/transactions\/(\d+)$/);
  if (txIdMatch && method === 'DELETE') {
    db.transactions = db.transactions.filter((t) => !(t.id === Number(txIdMatch[1]) && t.org_id === orgId));
    saveDb(db);
    return { success: true };
  }

  // ORG USERS & SETTINGS
  if (cleanPath === '/org/users' && method === 'GET') {
    return db.users
      .filter((u) => u.org_id === orgId)
      .map(({ password_hash, ...safe }) => safe);
  }

  if (cleanPath === '/org/users' && method === 'POST') {
    const { full_name, email, phone = '', password, role = 'Bendahari' } = body;
    if (db.users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      throw new Error('Emel ini sudah digunakan.');
    }
    db.seq.users += 1;
    db.users.push({
      id: db.seq.users,
      org_id: orgId,
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password_hash: password,
      role,
      is_active: 1,
      created_at: new Date().toISOString(),
    });
    saveDb(db);
    return { id: db.seq.users };
  }

  const userIdMatch = cleanPath.match(/^\/org\/users\/(\d+)$/);
  if (userIdMatch && method === 'PUT') {
    const target = db.users.find((u) => u.id === Number(userIdMatch[1]) && u.org_id === orgId);
    if (!target) throw new Error('Pengguna tidak ditemui.');
    if (body.is_active !== undefined) target.is_active = body.is_active ? 1 : 0;
    if (body.role) target.role = body.role;
    saveDb(db);
    return { success: true };
  }

  if (userIdMatch && method === 'DELETE') {
    const uid = Number(userIdMatch[1]);
    if (uid === user.id) throw new Error('Anda tidak boleh memadam akaun anda sendiri.');
    db.users = db.users.filter((u) => !(u.id === uid && u.org_id === orgId));
    saveDb(db);
    return { success: true };
  }

  if (cleanPath === '/org/settings' && method === 'PUT') {
    Object.assign(org, {
      name: (body.name ?? org.name).trim(),
      reg_no: (body.reg_no ?? org.reg_no).trim(),
      phone: (body.phone ?? org.phone).trim(),
      address: (body.address ?? org.address).trim(),
      deposit_amount: body.deposit_amount !== undefined ? Number(body.deposit_amount) : org.deposit_amount,
      death_fee_amount: body.death_fee_amount !== undefined ? Number(body.death_fee_amount) : org.death_fee_amount,
      benefit_amount: body.benefit_amount !== undefined ? Number(body.benefit_amount) : org.benefit_amount,
      chairman_name: (body.chairman_name ?? org.chairman_name).trim(),
      treasurer_name: (body.treasurer_name ?? org.treasurer_name).trim(),
      auditor_name: (body.auditor_name ?? org.auditor_name).trim(),
      logo_data: body.logo_data !== undefined ? body.logo_data : org.logo_data,
    });
    saveDb(db);
    return org;
  }

  if (cleanPath === '/backup/export') {
    return {
      exported_at: new Date().toISOString(),
      organization: org,
      members: db.members.filter((m) => m.org_id === orgId),
      dependents: db.dependents.filter((d) => d.org_id === orgId),
      deaths: db.deaths.filter((d) => d.org_id === orgId),
      death_contributions: db.death_contributions.filter((c) => c.org_id === orgId),
      annual_fees: (db.annual_fees || []).filter((a) => a.org_id === orgId),
      transactions: db.transactions.filter((t) => t.org_id === orgId),
    };
  }

  throw new Error(`Endpoint tidak disokong: ${method} ${cleanPath}`);
}
