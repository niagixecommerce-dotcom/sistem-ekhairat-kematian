import express from 'express';
import { db, getNextCode } from './db.js';
import { hashPassword, verifyPassword, signToken, requireAuth, requireRole } from './auth.js';

export const apiRouter = express.Router();

// ==========================================
// 1. AUTHENTICATION & ORGANIZATION REGISTER
// ==========================================

apiRouter.post('/auth/register-org', (req, res) => {
  try {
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
    } = req.body || {};

    if (!org_name?.trim() || !full_name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({
        error: 'Sila lengkapkan Nama Badan Khairat, Nama Pentadbir, Emel, dan Kata Laluan (min. 6 aksara).',
      });
    }

    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(email.trim());
    if (existing) {
      return res.status(409).json({ error: 'Emel ini telah didaftarkan. Sila guna emel lain atau log masuk.' });
    }

    const orgResult = db
      .prepare(
        `INSERT INTO organizations (name, type, reg_no, phone, address, deposit_amount, death_fee_amount, benefit_amount, chairman_name, logo_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        org_name.trim(),
        org_type.trim(),
        reg_no.trim(),
        org_phone.trim(),
        org_address.trim(),
        Number(deposit_amount) || 50,
        Number(death_fee_amount) || 10,
        Number(benefit_amount) || 1500,
        full_name.trim(),
        logo_data || ''
      );

    const orgId = Number(orgResult.lastInsertRowid);
    const pwdHash = hashPassword(password);

    const userResult = db
      .prepare(
        `INSERT INTO users (org_id, full_name, email, phone, password_hash, role)
         VALUES (?, ?, ?, ?, ?, 'Admin')`
      )
      .run(orgId, full_name.trim(), email.trim().toLowerCase(), user_phone.trim(), pwdHash);

    const userId = Number(userResult.lastInsertRowid);
    const user = db
      .prepare('SELECT id, org_id, full_name, email, phone, role, is_active FROM users WHERE id = ?')
      .get(userId);
    const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(orgId);
    const token = signToken({ userId, orgId, role: 'Admin' });

    res.status(201).json({ token, user, org });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ralat pelayan semasa pendaftaran.' });
  }
});

apiRouter.post('/auth/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Sila masukkan emel dan kata laluan.' });
    }
    const userRow = db
      .prepare('SELECT * FROM users WHERE lower(email) = lower(?)')
      .get(email.trim());

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Emel atau kata laluan tidak tepat.' });
    }
    if (!userRow.is_active) {
      return res.status(403).json({ error: 'Akaun anda telah dinyahaktifkan oleh pentadbir.' });
    }

    const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(userRow.org_id);
    const token = signToken({ userId: userRow.id, orgId: userRow.org_id, role: userRow.role });
    const { password_hash, ...user } = userRow;

    res.json({ token, user, org });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ralat semasa log masuk.' });
  }
});

apiRouter.get('/auth/me', requireAuth, (req, res) => {
  const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(req.user.org_id);
  res.json({ user: req.user, org });
});

// ==========================================
// 2. DASHBOARD & ANALYTICS
// ==========================================

apiRouter.get('/dashboard', requireAuth, (req, res) => {
  const orgId = req.user.org_id;

  const masukRow = db
    .prepare(`SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt FROM transactions WHERE org_id = ? AND type = 'Masuk'`)
    .get(orgId);
  const keluarRow = db
    .prepare(`SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt FROM transactions WHERE org_id = ? AND type = 'Keluar'`)
    .get(orgId);

  const memberStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Aktif' THEN 1 ELSE 0 END) AS active_count,
        COALESCE(SUM(deposit_balance), 0) AS total_deposits
       FROM members WHERE org_id = ?`
    )
    .get(orgId);

  const unpaidStats = db
    .prepare(
      `SELECT
        COUNT(*) AS unpaid_count,
        COALESCE(SUM(amount), 0) AS unpaid_amount,
        COUNT(DISTINCT member_id) AS unpaid_members
       FROM death_contributions WHERE org_id = ? AND status = 'Belum Bayar'`
    )
    .get(orgId);

  const deathStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total_deaths,
        COALESCE(SUM(CASE WHEN benefit_paid = 1 THEN benefit_amount ELSE 0 END), 0) AS total_benefits_paid,
        SUM(CASE WHEN benefit_paid = 0 THEN 1 ELSE 0 END) AS pending_benefits
       FROM deaths WHERE org_id = ?`
    )
    .get(orgId);

  const currentYear = new Date().getFullYear();
  const annualStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total_billed,
        SUM(CASE WHEN status = 'Sudah Bayar' THEN 1 ELSE 0 END) AS paid_count,
        SUM(CASE WHEN status = 'Belum Bayar' THEN 1 ELSE 0 END) AS unpaid_count,
        COALESCE(SUM(CASE WHEN status = 'Sudah Bayar' THEN amount ELSE 0 END), 0) AS collected_amount
       FROM annual_fees WHERE org_id = ? AND fee_year = ?`
    )
    .get(orgId, currentYear);

  const recentDeaths = db
    .prepare(
      `SELECT d.*,
        (SELECT COUNT(*) FROM death_contributions dc WHERE dc.death_id = d.id AND dc.status = 'Sudah Bayar') AS paid_count,
        (SELECT COUNT(*) FROM death_contributions dc WHERE dc.death_id = d.id) AS total_billed,
        (SELECT COALESCE(SUM(amount), 0) FROM death_contributions dc WHERE dc.death_id = d.id AND dc.status = 'Sudah Bayar') AS collected_amount
       FROM deaths d WHERE d.org_id = ? ORDER BY d.death_date DESC, d.id DESC LIMIT 5`
    )
    .all(orgId);

  const monthly = db
    .prepare(
      `SELECT
        substr(tx_date, 1, 7) AS month,
        COALESCE(SUM(CASE WHEN type = 'Masuk' THEN amount ELSE 0 END), 0) AS masuk,
        COALESCE(SUM(CASE WHEN type = 'Keluar' THEN amount ELSE 0 END), 0) AS keluar
       FROM transactions
       WHERE org_id = ?
       GROUP BY substr(tx_date, 1, 7)
       ORDER BY month ASC
       LIMIT 12`
    )
    .all(orgId);

  res.json({
    totalBalance: (masukRow?.total || 0) - (keluarRow?.total || 0),
    totalMasuk: masukRow?.total || 0,
    masukCount: masukRow?.cnt || 0,
    totalKeluar: keluarRow?.total || 0,
    keluarCount: keluarRow?.cnt || 0,
    memberStats,
    unpaidStats,
    deathStats,
    annualStats,
    currentYear,
    recentDeaths,
    monthly,
  });
});

// ==========================================
// 3. MEMBERS & DEPENDENTS (AHLI & WARIS)
// ==========================================

apiRouter.get('/members', requireAuth, (req, res) => {
  const orgId = req.user.org_id;
  const currentYear = new Date().getFullYear();
  const members = db
    .prepare(
      `SELECT m.*,
        (SELECT COUNT(*) FROM death_contributions dc WHERE dc.member_id = m.id AND dc.status = 'Belum Bayar') AS unpaid_count,
        (SELECT COALESCE(SUM(amount), 0) FROM death_contributions dc WHERE dc.member_id = m.id AND dc.status = 'Belum Bayar') AS unpaid_amount,
        (SELECT status FROM annual_fees af WHERE af.member_id = m.id AND af.fee_year = ?) AS annual_status,
        (SELECT receipt_no FROM annual_fees af WHERE af.member_id = m.id AND af.fee_year = ?) AS annual_receipt_no
       FROM members m WHERE m.org_id = ? ORDER BY m.id DESC`
    )
    .all(currentYear, currentYear, orgId);

  const dependents = db
    .prepare('SELECT * FROM dependents WHERE org_id = ? ORDER BY is_primary_heir DESC, id ASC')
    .all(orgId);

  const paidAnnuals = db
    .prepare("SELECT * FROM annual_fees WHERE org_id = ? AND status = 'Sudah Bayar' ORDER BY fee_year DESC")
    .all(orgId);

  const paidContribs = db
    .prepare(
      `SELECT dc.*, d.case_no, d.deceased_name
       FROM death_contributions dc
       JOIN deaths d ON d.id = dc.death_id
       WHERE dc.org_id = ? AND dc.status = 'Sudah Bayar'
       ORDER BY dc.paid_at DESC`
    )
    .all(orgId);

  const depMap = new Map();
  for (const d of dependents) {
    if (!depMap.has(d.member_id)) depMap.set(d.member_id, []);
    depMap.get(d.member_id).push(d);
  }

  const receiptMap = new Map();
  for (const a of paidAnnuals) {
    if (!receiptMap.has(a.member_id)) receiptMap.set(a.member_id, []);
    receiptMap.get(a.member_id).push({
      receipt_no: a.receipt_no,
      amount: a.amount,
      payment_method: a.payment_method,
      paid_at: a.paid_at,
      purpose: `Yuran Tahunan Khairat Tahun ${a.fee_year}`,
    });
  }
  for (const c of paidContribs) {
    if (!receiptMap.has(c.member_id)) receiptMap.set(c.member_id, []);
    receiptMap.get(c.member_id).push({
      receipt_no: c.receipt_no,
      amount: c.amount,
      payment_method: c.payment_method,
      paid_at: c.paid_at,
      purpose: `Kutipan Kematian ${c.case_no} (${c.deceased_name})`,
    });
  }

  const enriched = members.map((m) => ({
    ...m,
    dependents: depMap.get(m.id) || [],
    receipts: receiptMap.get(m.id) || [],
  }));

  res.json(enriched);
});

apiRouter.post('/members', requireAuth, requireRole('Admin', 'Bendahari', 'AJK Kutipan'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const org = db.prepare('SELECT deposit_amount FROM organizations WHERE id = ?').get(orgId);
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
    } = req.body || {};

    if (!full_name?.trim() || !ic_number?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: 'Nama penuh, No. IC, dan No. Telefon ahli wajib diisi.' });
    }

    const regDate = registered_at || new Date().toISOString().slice(0, 10);
    const regYear = Number(regDate.slice(0, 4)) || new Date().getFullYear();

    // Count deaths already recorded in regYear
    const priorDeaths = db
      .prepare("SELECT id, case_no, deceased_name, fee_per_member FROM deaths WHERE org_id = ? AND substr(death_date, 1, 4) = ?")
      .all(orgId, String(regYear));

    const annualAmt = Number(org?.deposit_amount ?? 50);
    const priorDeathsTotal = priorDeaths.reduce((s, d) => s + Number(d.fee_per_member || org?.death_fee_amount || 10), 0);
    const expectedTotal = annualAmt + priorDeathsTotal;

    const depAmt = deposit_balance !== undefined ? Number(deposit_balance) : expectedTotal;

    const memberNo = getNextCode('members', 'member_no', 'KHR', orgId);

    const result = db
      .prepare(
        `INSERT INTO members (org_id, member_no, full_name, ic_number, phone, address, deposit_balance, initial_deposit, status, registered_at, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orgId,
        memberNo,
        full_name.trim(),
        ic_number.trim(),
        phone.trim(),
        address.trim(),
        depAmt,
        depAmt,
        status,
        regDate,
        notes.trim()
      );

    const memberId = Number(result.lastInsertRowid);

    const insertDep = db.prepare(
      `INSERT INTO dependents (org_id, member_id, full_name, ic_number, phone, relationship, is_primary_heir)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const d of dependents) {
      if (d.full_name?.trim()) {
        insertDep.run(
          orgId,
          memberId,
          d.full_name.trim(),
          (d.ic_number || '').trim(),
          (d.phone || '').trim(),
          d.relationship || 'Pasangan',
          d.is_primary_heir ? 1 : 0
        );
      }
    }

    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const payMethod = req.body?.payment_method || 'Tunai';

    let regReceipt = null;

    if (depAmt > 0) {
      const refNo = getNextCode('transactions', 'reference_no', 'THN', orgId);
      regReceipt = {
        receipt_no: refNo,
        member_name: full_name.trim(),
        member_no: memberNo,
        ic_number: ic_number.trim(),
        amount: depAmt,
        payment_method: payMethod,
        paid_at: nowStr,
        purpose:
          depAmt > annualAmt
            ? `Pendaftaran Ahli & Yuran Tahunan ${regYear} + Kematian Terdahulu`
            : `Pendaftaran Ahli & Yuran Tahunan ${regYear}`,
      };
      db.prepare(
        `INSERT INTO annual_fees (org_id, member_id, fee_year, amount, status, payment_method, paid_at, receipt_no, recorded_by)
         VALUES (?, ?, ?, ?, 'Sudah Bayar', ?, ?, ?, ?)`
      ).run(orgId, memberId, regYear, annualAmt, payMethod, nowStr, refNo, req.user.id);

      db.prepare(
        `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, notes, created_by)
         VALUES (?, 'Masuk', 'Yuran Tahunan Ahli', ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        orgId,
        annualAmt,
        regDate,
        refNo,
        full_name.trim(),
        memberId,
        `Yuran tahunan ${regYear} & pendaftaran ahli ${memberNo}`,
        req.user.id
      );

      // Also record prior deaths in regYear as paid if total paid covers them
      const paidForDeaths = Math.max(0, depAmt - annualAmt);
      let remaining = paidForDeaths;
      for (const pd of priorDeaths) {
        const fee = Number(pd.fee_per_member || org?.death_fee_amount || 10);
        if (remaining >= fee) {
          remaining -= fee;
          const kRef = getNextCode('death_contributions', 'receipt_no', 'KUT', orgId);
          db.prepare(
            `INSERT OR IGNORE INTO death_contributions (org_id, death_id, member_id, amount, status, payment_method, paid_at, receipt_no, recorded_by)
             VALUES (?, ?, ?, ?, 'Sudah Bayar', ?, ?, ?, ?)`
          ).run(orgId, pd.id, memberId, fee, payMethod, nowStr, kRef, req.user.id);
          db.prepare(
            `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, death_id, notes, created_by)
             VALUES (?, 'Masuk', 'Kutipan Kematian Ahli', ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            orgId,
            fee,
            regDate,
            kRef,
            full_name.trim(),
            memberId,
            pd.id,
            `Kutipan kematian terdahulu ${pd.case_no} (${pd.deceased_name}) semasa pendaftaran ahli lewat`,
            req.user.id
          );
        } else {
          db.prepare(
            `INSERT OR IGNORE INTO death_contributions (org_id, death_id, member_id, amount, status)
             VALUES (?, ?, ?, ?, 'Belum Bayar')`
          ).run(orgId, pd.id, memberId, fee);
        }
      }
    } else {
      db.prepare(
        `INSERT INTO annual_fees (org_id, member_id, fee_year, amount, status)
         VALUES (?, ?, ?, ?, 'Belum Bayar')`
      ).run(orgId, memberId, regYear, annualAmt);
      for (const pd of priorDeaths) {
        const fee = Number(pd.fee_per_member || org?.death_fee_amount || 10);
        db.prepare(
          `INSERT OR IGNORE INTO death_contributions (org_id, death_id, member_id, amount, status)
           VALUES (?, ?, ?, ?, 'Belum Bayar')`
        ).run(orgId, pd.id, memberId, fee);
      }
    }

    res.status(201).json({ id: memberId, member_no: memberNo, receipt: regReceipt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mendaftarkan ahli.' });
  }
});

apiRouter.put('/members/:id', requireAuth, requireRole('Admin', 'Bendahari', 'AJK Kutipan'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const memberId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM members WHERE id = ? AND org_id = ?').get(memberId, orgId);
    if (!existing) return res.status(404).json({ error: 'Ahli tidak ditemui.' });

    const {
      full_name,
      ic_number,
      phone,
      address = '',
      status = 'Aktif',
      notes = '',
      dependents,
    } = req.body || {};

    db.prepare(
      `UPDATE members SET full_name = ?, ic_number = ?, phone = ?, address = ?, status = ?, notes = ?
       WHERE id = ? AND org_id = ?`
    ).run(
      (full_name || existing.full_name).trim(),
      (ic_number || existing.ic_number).trim(),
      (phone || existing.phone).trim(),
      address.trim(),
      status,
      notes.trim(),
      memberId,
      orgId
    );

    if (Array.isArray(dependents)) {
      db.prepare('DELETE FROM dependents WHERE member_id = ? AND org_id = ?').run(memberId, orgId);
      const insertDep = db.prepare(
        `INSERT INTO dependents (org_id, member_id, full_name, ic_number, phone, relationship, is_primary_heir, is_deceased)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const d of dependents) {
        if (d.full_name?.trim()) {
          insertDep.run(
            orgId,
            memberId,
            d.full_name.trim(),
            (d.ic_number || '').trim(),
            (d.phone || '').trim(),
            d.relationship || 'Pasangan',
            d.is_primary_heir ? 1 : 0,
            d.is_deceased ? 1 : 0
          );
        }
      }
    }

    let updatedReceipt = null;
    // Handle paying current year's annual fee during member update
    if (req.body?.pay_annual_now) {
      const currentYear = new Date().getFullYear();
      const org = db.prepare('SELECT deposit_amount FROM organizations WHERE id = ?').get(orgId);
      const annualAmt = Number(org?.deposit_amount ?? 50);
      const existingFee = db
        .prepare('SELECT * FROM annual_fees WHERE org_id = ? AND member_id = ? AND fee_year = ?')
        .get(orgId, memberId, currentYear);

      if (!existingFee || existingFee.status !== 'Sudah Bayar') {
        const payMethod = req.body.payment_method || 'Tunai';
        const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
        const todayStr = nowStr.slice(0, 10);
        const receiptNo = getNextCode('annual_fees', 'receipt_no', 'THN', orgId);

        if (existingFee) {
          db.prepare(
            `UPDATE annual_fees
             SET status = 'Sudah Bayar', payment_method = ?, paid_at = ?, receipt_no = ?, recorded_by = ?
             WHERE id = ?`
          ).run(payMethod, nowStr, receiptNo, req.user.id, existingFee.id);
        } else {
          db.prepare(
            `INSERT INTO annual_fees (org_id, member_id, fee_year, amount, status, payment_method, paid_at, receipt_no, recorded_by)
             VALUES (?, ?, ?, ?, 'Sudah Bayar', ?, ?, ?, ?)`
          ).run(orgId, memberId, currentYear, annualAmt, payMethod, nowStr, receiptNo, req.user.id);
        }

        db.prepare(
          `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, notes, created_by)
           VALUES (?, 'Masuk', 'Yuran Tahunan Ahli', ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          orgId,
          existingFee ? existingFee.amount : annualAmt,
          todayStr,
          receiptNo,
          (full_name || existing.full_name).trim(),
          memberId,
          `Yuran Tahunan ${currentYear} (Kemaskini Ahli) - ${payMethod}`,
          req.user.id
        );

        updatedReceipt = {
          receipt_no: receiptNo,
          member_name: (full_name || existing.full_name).trim(),
          member_no: existing.member_no,
          ic_number: (ic_number || existing.ic_number).trim(),
          amount: existingFee ? existingFee.amount : annualAmt,
          payment_method: payMethod,
          paid_at: nowStr,
          purpose: `Yuran Tahunan Khairat Tahun ${currentYear}`,
        };
      }
    }

    res.json({ success: true, receipt: updatedReceipt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengemaskini maklumat ahli.' });
  }
});

apiRouter.post('/members/:id/topup', requireAuth, requireRole('Admin', 'Bendahari', 'AJK Kutipan'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const memberId = Number(req.params.id);
    const amount = Number(req.body?.amount || 0);
    const notes = req.body?.notes || 'Tambah nilai deposit ahli';
    if (amount <= 0) return res.status(400).json({ error: 'Jumlah tambah nilai mesti lebih daripada RM0.' });

    const member = db.prepare('SELECT * FROM members WHERE id = ? AND org_id = ?').get(memberId, orgId);
    if (!member) return res.status(404).json({ error: 'Ahli tidak ditemui.' });

    db.prepare('UPDATE members SET deposit_balance = deposit_balance + ? WHERE id = ?').run(amount, memberId);
    const refNo = getNextCode('transactions', 'reference_no', 'RES', orgId);
    db.prepare(
      `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, notes, created_by)
       VALUES (?, 'Masuk', 'Tambah Nilai Deposit', ?, date('now', 'localtime'), ?, ?, ?, ?, ?)`
    ).run(orgId, amount, refNo, member.full_name, memberId, notes, req.user.id);

    res.json({ success: true, new_balance: member.deposit_balance + amount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menambah nilai deposit.' });
  }
});

apiRouter.delete('/members/:id', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  const orgId = req.user.org_id;
  const memberId = Number(req.params.id);
  const info = db.prepare('DELETE FROM members WHERE id = ? AND org_id = ?').run(memberId, orgId);
  if (info.changes === 0) return res.status(404).json({ error: 'Ahli tidak ditemui.' });
  res.json({ success: true });
});

// ==========================================
// 4. DEATH RECORDS & BENEFIT PAYOUT (RM1,500)
// ==========================================

apiRouter.get('/deaths', requireAuth, (req, res) => {
  const orgId = req.user.org_id;
  const deaths = db
    .prepare(
      `SELECT d.*,
        (SELECT COUNT(*) FROM death_contributions dc WHERE dc.death_id = d.id AND dc.status = 'Sudah Bayar') AS paid_count,
        (SELECT COUNT(*) FROM death_contributions dc WHERE dc.death_id = d.id AND dc.status = 'Belum Bayar') AS unpaid_count,
        (SELECT COUNT(*) FROM death_contributions dc WHERE dc.death_id = d.id) AS total_billed,
        (SELECT COALESCE(SUM(amount), 0) FROM death_contributions dc WHERE dc.death_id = d.id AND dc.status = 'Sudah Bayar') AS collected_amount
       FROM deaths d WHERE d.org_id = ? ORDER BY d.death_date DESC, d.id DESC`
    )
    .all(orgId);
  res.json(deaths);
});

apiRouter.post('/deaths', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const org = db.prepare('SELECT death_fee_amount, benefit_amount FROM organizations WHERE id = ?').get(orgId);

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
    } = req.body || {};

    if (!deceased_name?.trim() || !death_date) {
      return res.status(400).json({ error: 'Nama si mati dan tarikh kematian wajib diisi.' });
    }

    const caseNo = getNextCode('deaths', 'case_no', 'KMT', orgId);
    const fee = fee_per_member !== undefined ? Number(fee_per_member) : Number(org?.death_fee_amount ?? 10);
    const benefit = benefit_amount !== undefined ? Number(benefit_amount) : Number(org?.benefit_amount ?? 1500);
    const voucherNo = pay_benefit_now ? getNextCode('transactions', 'reference_no', 'BAU', orgId) : '';
    const paidDate = pay_benefit_now ? new Date().toISOString().slice(0, 10) : '';

    const deathRes = db
      .prepare(
        `INSERT INTO deaths (
          org_id, case_no, deceased_name, deceased_ic, member_id, dependent_id,
          death_date, burial_date, heir_name, heir_phone, fee_per_member,
          benefit_amount, benefit_paid, benefit_paid_date, payment_method, voucher_no, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orgId,
        caseNo,
        deceased_name.trim(),
        deceased_ic.trim(),
        member_id ? Number(member_id) : null,
        dependent_id ? Number(dependent_id) : null,
        death_date,
        burial_date,
        heir_name.trim(),
        heir_phone.trim(),
        fee,
        benefit,
        pay_benefit_now ? 1 : 0,
        paidDate,
        pay_benefit_now ? payment_method : '',
        voucherNo,
        notes.trim(),
        req.user.id
      );

    const deathId = Number(deathRes.lastInsertRowid);

    // Update deceased status on member/dependent
    if (dependent_id) {
      db.prepare('UPDATE dependents SET is_deceased = 1 WHERE id = ? AND org_id = ?').run(Number(dependent_id), orgId);
    } else if (member_id) {
      db.prepare("UPDATE members SET status = 'Meninggal' WHERE id = ? AND org_id = ?").run(Number(member_id), orgId);
    }

    // Generate RM10 contribution billing for all active members
    const activeMembers = db
      .prepare("SELECT id, full_name, deposit_balance FROM members WHERE org_id = ? AND status = 'Aktif'")
      .all(orgId);

    const insertContrib = db.prepare(
      `INSERT INTO death_contributions (org_id, death_id, member_id, amount, status, payment_method, paid_at, receipt_no, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    for (const m of activeMembers) {
      if (auto_deduct_deposit && m.deposit_balance >= fee) {
        const rcpt = getNextCode('death_contributions', 'receipt_no', 'KUT', orgId);
        db.prepare('UPDATE members SET deposit_balance = deposit_balance - ? WHERE id = ?').run(fee, m.id);
        insertContrib.run(orgId, deathId, m.id, fee, 'Sudah Bayar', 'Tolak Deposit', nowStr, rcpt, req.user.id);
      } else {
        insertContrib.run(orgId, deathId, m.id, fee, 'Belum Bayar', '', '', '', null);
      }
    }

    // Record RM1,500 benefit payout if paid immediately
    if (pay_benefit_now && benefit > 0) {
      db.prepare(
        `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, death_id, notes, created_by)
         VALUES (?, 'Keluar', 'Manfaat Kematian Waris', ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        orgId,
        benefit,
        paidDate,
        voucherNo,
        heir_name.trim() || deceased_name.trim(),
        member_id ? Number(member_id) : null,
        deathId,
        `Bayaran manfaat kematian kes ${caseNo} (${deceased_name.trim()})`,
        req.user.id
      );
    }

    res.status(201).json({ id: deathId, case_no: caseNo, billed_members: activeMembers.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal merekodkan kes kematian.' });
  }
});

apiRouter.post('/deaths/:id/pay-benefit', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const deathId = Number(req.params.id);
    const death = db.prepare('SELECT * FROM deaths WHERE id = ? AND org_id = ?').get(deathId, orgId);
    if (!death) return res.status(404).json({ error: 'Rekod kematian tidak ditemui.' });
    if (death.benefit_paid) return res.status(400).json({ error: 'Manfaat kematian telah pun dibayar.' });

    const { payment_method = 'Tunai', paid_date, heir_name } = req.body || {};
    const pDate = paid_date || new Date().toISOString().slice(0, 10);
    const voucherNo = getNextCode('transactions', 'reference_no', 'BAU', orgId);
    const recipient = (heir_name || death.heir_name || death.deceased_name).trim();

    db.prepare(
      `UPDATE deaths SET benefit_paid = 1, benefit_paid_date = ?, payment_method = ?, voucher_no = ?, heir_name = ?
       WHERE id = ? AND org_id = ?`
    ).run(pDate, payment_method, voucherNo, recipient, deathId, orgId);

    db.prepare(
      `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, death_id, notes, created_by)
       VALUES (?, 'Keluar', 'Manfaat Kematian Waris', ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orgId,
      death.benefit_amount,
      pDate,
      voucherNo,
      recipient,
      death.member_id,
      deathId,
      `Bayaran manfaat kematian kes ${death.case_no} (${death.deceased_name}) - ${payment_method}`,
      req.user.id
    );

    res.json({ success: true, voucher_no: voucherNo });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal merekodkan bayaran manfaat.' });
  }
});

apiRouter.delete('/deaths/:id', requireAuth, requireRole('Admin'), (req, res) => {
  const orgId = req.user.org_id;
  const deathId = Number(req.params.id);
  const info = db.prepare('DELETE FROM deaths WHERE id = ? AND org_id = ?').run(deathId, orgId);
  if (info.changes === 0) return res.status(404).json({ error: 'Rekod kematian tidak ditemui.' });
  res.json({ success: true });
});

// ==========================================
// 5. QUICK PAYMENT CHECK (SEMAKAN PANTAS)
// ==========================================

apiRouter.get('/payments/matrix', requireAuth, (req, res) => {
  const orgId = req.user.org_id;
  const { death_id, year, status = 'all', q = '' } = req.query;

  let deathsQuery = 'SELECT id, case_no, deceased_name, death_date, fee_per_member FROM deaths WHERE org_id = ?';
  const deathsParams = [orgId];
  if (year && year !== 'all') {
    deathsQuery += ' AND substr(death_date, 1, 4) = ?';
    deathsParams.push(String(year));
  }
  deathsQuery += ' ORDER BY death_date DESC, id DESC';

  const deaths = db.prepare(deathsQuery).all(...deathsParams);

  let selectedDeathId = death_id === 'all' ? 'all' : death_id ? Number(death_id) : deaths[0]?.id || null;
  if (selectedDeathId && selectedDeathId !== 'all' && !deaths.some((d) => d.id === selectedDeathId)) {
    selectedDeathId = deaths[0]?.id || null;
  }

  // Ensure every active member has a contribution row for deaths in scope
  const activeMembers = db
    .prepare("SELECT id FROM members WHERE org_id = ? AND status = 'Aktif'")
    .all(orgId);
  const ensureContrib = db.prepare(
    `INSERT OR IGNORE INTO death_contributions (org_id, death_id, member_id, amount, status)
     VALUES (?, ?, ?, ?, 'Belum Bayar')`
  );
  for (const d of deaths) {
    if (selectedDeathId && selectedDeathId !== 'all' && d.id !== selectedDeathId) continue;
    for (const m of activeMembers) {
      ensureContrib.run(orgId, d.id, m.id, Number(d.fee_per_member || 10));
    }
  }

  let where = 'dc.org_id = ?';
  const params = [orgId];

  if (year && year !== 'all') {
    where += ' AND substr(d.death_date, 1, 4) = ?';
    params.push(String(year));
  }
  if (selectedDeathId && selectedDeathId !== 'all') {
    where += ' AND dc.death_id = ?';
    params.push(selectedDeathId);
  }
  if (status === 'Belum Bayar' || status === 'Sudah Bayar') {
    where += ' AND dc.status = ?';
    params.push(status);
  }
  if (q.trim()) {
    const like = `%${q.trim()}%`;
    where += ' AND (m.full_name LIKE ? OR m.ic_number LIKE ? OR m.phone LIKE ? OR m.member_no LIKE ?)';
    params.push(like, like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT dc.*, m.member_no, m.full_name, m.ic_number, m.phone, m.deposit_balance,
              d.case_no, d.deceased_name, d.death_date
       FROM death_contributions dc
       JOIN members m ON m.id = dc.member_id
       JOIN deaths d ON d.id = dc.death_id
       WHERE ${where}
       ORDER BY CASE WHEN dc.status = 'Belum Bayar' THEN 0 ELSE 1 END, m.full_name ASC`
    )
    .all(...params);

  // Summary for selected death (or all in year) without search/status filter
  let sumWhere = 'dc.org_id = ?';
  const sumParams = [orgId];
  if (year && year !== 'all') {
    sumWhere += ' AND substr(d.death_date, 1, 4) = ?';
    sumParams.push(String(year));
  }
  if (selectedDeathId && selectedDeathId !== 'all') {
    sumWhere += ' AND dc.death_id = ?';
    sumParams.push(selectedDeathId);
  }
  const summary = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN dc.status = 'Sudah Bayar' THEN 1 ELSE 0 END) AS paid,
        SUM(CASE WHEN dc.status = 'Belum Bayar' THEN 1 ELSE 0 END) AS unpaid,
        COALESCE(SUM(CASE WHEN dc.status = 'Sudah Bayar' THEN dc.amount ELSE 0 END), 0) AS collected_amount,
        COALESCE(SUM(dc.amount), 0) AS expected_amount
       FROM death_contributions dc
       JOIN deaths d ON d.id = dc.death_id
       WHERE ${sumWhere}`
    )
    .get(...sumParams);

  res.json({ deaths, selectedDeathId, summary, rows });
});

apiRouter.post('/payments/mark-paid', requireAuth, requireRole('Admin', 'Bendahari', 'AJK Kutipan'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const { contribution_id, payment_method = 'Tunai' } = req.body || {};

    const contrib = db
      .prepare(
        `SELECT dc.*, m.full_name AS member_name, m.deposit_balance, d.case_no, d.deceased_name
         FROM death_contributions dc
         JOIN members m ON m.id = dc.member_id
         JOIN deaths d ON d.id = dc.death_id
         WHERE dc.id = ? AND dc.org_id = ?`
      )
      .get(Number(contribution_id), orgId);

    if (!contrib) return res.status(404).json({ error: 'Rekod bil tidak ditemui.' });
    if (contrib.status === 'Sudah Bayar') return res.status(400).json({ error: 'Bil ini telah pun dibayar.' });

    if (payment_method === 'Tolak Deposit' && contrib.deposit_balance < contrib.amount) {
      return res.status(400).json({
        error: `Baki deposit ${contrib.member_name} (RM${contrib.deposit_balance.toFixed(2)}) tidak mencukupi untuk tolakan RM${contrib.amount.toFixed(2)}.`,
      });
    }

    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const todayStr = nowStr.slice(0, 10);
    const receiptNo = getNextCode('death_contributions', 'receipt_no', 'KUT', orgId);

    db.prepare(
      `UPDATE death_contributions
       SET status = 'Sudah Bayar', payment_method = ?, paid_at = ?, receipt_no = ?, recorded_by = ?
       WHERE id = ? AND org_id = ?`
    ).run(payment_method, nowStr, receiptNo, req.user.id, contrib.id, orgId);

    if (payment_method === 'Tolak Deposit') {
      db.prepare('UPDATE members SET deposit_balance = deposit_balance - ? WHERE id = ?').run(
        contrib.amount,
        contrib.member_id
      );
    } else {
      // Direct Tunai or Online / QR adds cash inflow to organization ledger
      db.prepare(
        `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, death_id, notes, created_by)
         VALUES (?, 'Masuk', 'Kutipan Kematian Ahli', ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        orgId,
        contrib.amount,
        todayStr,
        receiptNo,
        contrib.member_name,
        contrib.member_id,
        contrib.death_id,
        `Kutipan kematian ${contrib.case_no} (${contrib.deceased_name}) - ${payment_method}`,
        req.user.id
      );
    }

    res.json({ success: true, receipt_no: receiptNo });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal merekodkan bayaran.' });
  }
});

apiRouter.post('/payments/mark-unpaid', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const { contribution_id } = req.body || {};
    const contrib = db
      .prepare('SELECT * FROM death_contributions WHERE id = ? AND org_id = ?')
      .get(Number(contribution_id), orgId);

    if (!contrib) return res.status(404).json({ error: 'Rekod bil tidak ditemui.' });
    if (contrib.status !== 'Sudah Bayar') return res.status(400).json({ error: 'Bil ini sememangnya belum dibayar.' });

    if (contrib.payment_method === 'Tolak Deposit') {
      db.prepare('UPDATE members SET deposit_balance = deposit_balance + ? WHERE id = ?').run(
        contrib.amount,
        contrib.member_id
      );
    } else if (contrib.receipt_no) {
      db.prepare('DELETE FROM transactions WHERE org_id = ? AND reference_no = ?').run(orgId, contrib.receipt_no);
    }

    db.prepare(
      `UPDATE death_contributions
       SET status = 'Belum Bayar', payment_method = '', paid_at = '', receipt_no = '', recorded_by = NULL
       WHERE id = ? AND org_id = ?`
    ).run(contrib.id, orgId);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal membatalkan status bayaran.' });
  }
});

// ==========================================
// 5B. ANNUAL FEES COLLECTION (YURAN TAHUNAN RM50)
// ==========================================

apiRouter.get('/annual-fees', requireAuth, (req, res) => {
  const orgId = req.user.org_id;
  const year = Number(req.query.year) || new Date().getFullYear();
  const status = req.query.status || 'all';
  const q = (req.query.q || '').trim();

  const org = db.prepare('SELECT deposit_amount FROM organizations WHERE id = ?').get(orgId);
  const feeAmount = Number(org?.deposit_amount ?? 50);

  // Ensure every active member has an annual_fees row for this year
  const activeMembers = db
    .prepare("SELECT id FROM members WHERE org_id = ? AND status = 'Aktif'")
    .all(orgId);
  const ensureStmt = db.prepare(
    `INSERT OR IGNORE INTO annual_fees (org_id, member_id, fee_year, amount, status)
     VALUES (?, ?, ?, ?, 'Belum Bayar')`
  );
  for (const m of activeMembers) {
    ensureStmt.run(orgId, m.id, year, feeAmount);
  }

  let where = 'af.org_id = ? AND af.fee_year = ?';
  const params = [orgId, year];
  if (status === 'Belum Bayar' || status === 'Sudah Bayar') {
    where += ' AND af.status = ?';
    params.push(status);
  }
  if (q) {
    const like = `%${q}%`;
    where += ' AND (m.full_name LIKE ? OR m.ic_number LIKE ? OR m.phone LIKE ? OR m.member_no LIKE ?)';
    params.push(like, like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT af.*, m.member_no, m.full_name, m.ic_number, m.phone, m.status AS member_status
       FROM annual_fees af
       JOIN members m ON m.id = af.member_id
       WHERE ${where}
       ORDER BY CASE WHEN af.status = 'Belum Bayar' THEN 0 ELSE 1 END, m.full_name ASC`
    )
    .all(...params);

  const summary = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Sudah Bayar' THEN 1 ELSE 0 END) AS paid,
        SUM(CASE WHEN status = 'Belum Bayar' THEN 1 ELSE 0 END) AS unpaid,
        COALESCE(SUM(CASE WHEN status = 'Sudah Bayar' THEN amount ELSE 0 END), 0) AS collected_amount,
        COALESCE(SUM(amount), 0) AS expected_amount
       FROM annual_fees WHERE org_id = ? AND fee_year = ?`
    )
    .get(orgId, year);

  res.json({ year, summary, rows });
});

apiRouter.post('/annual-fees/mark-paid', requireAuth, requireRole('Admin', 'Bendahari', 'AJK Kutipan'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const { fee_id, payment_method = 'Tunai' } = req.body || {};

    const fee = db
      .prepare(
        `SELECT af.*, m.full_name AS member_name
         FROM annual_fees af
         JOIN members m ON m.id = af.member_id
         WHERE af.id = ? AND af.org_id = ?`
      )
      .get(Number(fee_id), orgId);

    if (!fee) return res.status(404).json({ error: 'Rekod yuran tahunan tidak ditemui.' });
    if (fee.status === 'Sudah Bayar') return res.status(400).json({ error: 'Yuran tahunan ini telah pun dibayar.' });

    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const todayStr = nowStr.slice(0, 10);
    const receiptNo = getNextCode('annual_fees', 'receipt_no', 'THN', orgId);

    db.prepare(
      `UPDATE annual_fees
       SET status = 'Sudah Bayar', payment_method = ?, paid_at = ?, receipt_no = ?, recorded_by = ?
       WHERE id = ? AND org_id = ?`
    ).run(payment_method, nowStr, receiptNo, req.user.id, fee.id, orgId);

    db.prepare(
      `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, member_id, notes, created_by)
       VALUES (?, 'Masuk', 'Yuran Tahunan Ahli', ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orgId,
      fee.amount,
      todayStr,
      receiptNo,
      fee.member_name,
      fee.member_id,
      `Yuran Tahunan ${fee.fee_year} - ${payment_method}`,
      req.user.id
    );

    res.json({ success: true, receipt_no: receiptNo });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal merekodkan bayaran yuran tahunan.' });
  }
});

apiRouter.post('/annual-fees/mark-unpaid', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const { fee_id } = req.body || {};
    const fee = db.prepare('SELECT * FROM annual_fees WHERE id = ? AND org_id = ?').get(Number(fee_id), orgId);
    if (!fee) return res.status(404).json({ error: 'Rekod yuran tahunan tidak ditemui.' });

    if (fee.receipt_no) {
      db.prepare('DELETE FROM transactions WHERE org_id = ? AND reference_no = ?').run(orgId, fee.receipt_no);
    }
    db.prepare(
      `UPDATE annual_fees
       SET status = 'Belum Bayar', payment_method = '', paid_at = '', receipt_no = '', recorded_by = NULL
       WHERE id = ? AND org_id = ?`
    ).run(fee.id, orgId);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal membatalkan bayaran yuran tahunan.' });
  }
});

// ==========================================
// 6. TRANSACTIONS LEDGER
// ==========================================

apiRouter.get('/transactions', requireAuth, (req, res) => {
  const orgId = req.user.org_id;
  const rows = db
    .prepare('SELECT * FROM transactions WHERE org_id = ? ORDER BY tx_date DESC, id DESC')
    .all(orgId);
  res.json(rows);
});

apiRouter.post('/transactions', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const { type, category, amount, tx_date, reference_no = '', party_name = '', notes = '' } = req.body || {};
    if (!['Masuk', 'Keluar'].includes(type) || !category?.trim() || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Jenis, kategori, dan jumlah transaksi sah diperlukan.' });
    }
    const ref = reference_no.trim() || getNextCode('transactions', 'reference_no', type === 'Masuk' ? 'RES' : 'BAU', orgId);
    const dateStr = tx_date || new Date().toISOString().slice(0, 10);

    const memberNo = getNextCode('members', 'member_no', 'KHR', orgId);

    const result = db
      .prepare(
        `INSERT INTO transactions (org_id, type, category, amount, tx_date, reference_no, party_name, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(orgId, type, category.trim(), Number(amount), dateStr, ref, party_name.trim(), notes.trim(), req.user.id);

    res.status(201).json({ id: Number(result.lastInsertRowid), reference_no: ref });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal merekodkan transaksi.' });
  }
});

apiRouter.delete('/transactions/:id', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  const info = db
    .prepare('DELETE FROM transactions WHERE id = ? AND org_id = ?')
    .run(Number(req.params.id), req.user.org_id);
  if (info.changes === 0) return res.status(404).json({ error: 'Transaksi tidak ditemui.' });
  res.json({ success: true });
});

// ==========================================
// 7. ORGANIZATION SETTINGS & OPERATORS (AJK)
// ==========================================

apiRouter.get('/org/users', requireAuth, (req, res) => {
  const users = db
    .prepare('SELECT id, org_id, full_name, email, phone, role, is_active, created_at FROM users WHERE org_id = ? ORDER BY id ASC')
    .all(req.user.org_id);
  res.json(users);
});

apiRouter.post('/org/users', requireAuth, requireRole('Admin'), (req, res) => {
  try {
    const orgId = req.user.org_id;
    const { full_name, email, phone = '', password, role = 'Bendahari' } = req.body || {};
    if (!full_name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: 'Nama, emel, dan kata laluan (min. 6 aksara) diperlukan.' });
    }
    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(email.trim());
    if (existing) return res.status(409).json({ error: 'Emel ini sudah digunakan.' });

    const memberNo = getNextCode('members', 'member_no', 'KHR', orgId);

    const result = db
      .prepare(
        `INSERT INTO users (org_id, full_name, email, phone, password_hash, role)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(orgId, full_name.trim(), email.trim().toLowerCase(), phone.trim(), hashPassword(password), role);

    res.status(201).json({ id: Number(result.lastInsertRowid) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mendaftarkan pengendali sistem.' });
  }
});

apiRouter.put('/org/users/:id', requireAuth, requireRole('Admin'), (req, res) => {
  const orgId = req.user.org_id;
  const userId = Number(req.params.id);
  const { role, is_active, full_name, phone } = req.body || {};
  const target = db.prepare('SELECT * FROM users WHERE id = ? AND org_id = ?').get(userId, orgId);
  if (!target) return res.status(404).json({ error: 'Pengguna tidak ditemui.' });

  db.prepare('UPDATE users SET full_name = ?, phone = ?, role = ?, is_active = ? WHERE id = ? AND org_id = ?').run(
    (full_name || target.full_name).trim(),
    phone !== undefined ? phone.trim() : target.phone,
    role || target.role,
    is_active !== undefined ? (is_active ? 1 : 0) : target.is_active,
    userId,
    orgId
  );
  res.json({ success: true });
});

apiRouter.delete('/org/users/:id', requireAuth, requireRole('Admin'), (req, res) => {
  const userId = Number(req.params.id);
  if (userId === req.user.id) {
    return res.status(400).json({ error: 'Anda tidak boleh memadam akaun anda sendiri.' });
  }
  db.prepare('DELETE FROM users WHERE id = ? AND org_id = ?').run(userId, req.user.org_id);
  res.json({ success: true });
});

apiRouter.put('/org/settings', requireAuth, requireRole('Admin', 'Bendahari'), (req, res) => {
  const orgId = req.user.org_id;
  const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(orgId);
  if (!org) return res.status(404).json({ error: 'Organisasi tidak ditemui.' });

  const {
    name,
    type,
    reg_no,
    phone,
    address,
    deposit_amount,
    death_fee_amount,
    benefit_amount,
    chairman_name,
    treasurer_name,
    auditor_name,
    logo_data,
  } = req.body || {};

  db.prepare(
    `UPDATE organizations SET
      name = ?, type = ?, reg_no = ?, phone = ?, address = ?,
      deposit_amount = ?, death_fee_amount = ?, benefit_amount = ?,
      chairman_name = ?, treasurer_name = ?, auditor_name = ?, logo_data = ?
     WHERE id = ?`
  ).run(
    (name ?? org.name).trim(),
    (type ?? org.type).trim(),
    (reg_no ?? org.reg_no).trim(),
    (phone ?? org.phone).trim(),
    (address ?? org.address).trim(),
    deposit_amount !== undefined ? Number(deposit_amount) : org.deposit_amount,
    death_fee_amount !== undefined ? Number(death_fee_amount) : org.death_fee_amount,
    benefit_amount !== undefined ? Number(benefit_amount) : org.benefit_amount,
    (chairman_name ?? org.chairman_name).trim(),
    (treasurer_name ?? org.treasurer_name).trim(),
    (auditor_name ?? org.auditor_name).trim(),
    logo_data !== undefined ? logo_data : org.logo_data,
    orgId
  );

  const updated = db.prepare('SELECT * FROM organizations WHERE id = ?').get(orgId);
  res.json(updated);
});

apiRouter.get('/backup/export', requireAuth, (req, res) => {
  const orgId = req.user.org_id;
  const payload = {
    exported_at: new Date().toISOString(),
    organization: db.prepare('SELECT * FROM organizations WHERE id = ?').get(orgId),
    members: db.prepare('SELECT * FROM members WHERE org_id = ?').all(orgId),
    dependents: db.prepare('SELECT * FROM dependents WHERE org_id = ?').all(orgId),
    deaths: db.prepare('SELECT * FROM deaths WHERE org_id = ?').all(orgId),
    death_contributions: db.prepare('SELECT * FROM death_contributions WHERE org_id = ?').all(orgId),
    annual_fees: db.prepare('SELECT * FROM annual_fees WHERE org_id = ?').all(orgId),
    transactions: db.prepare('SELECT * FROM transactions WHERE org_id = ?').all(orgId),
  };
  res.json(payload);
});
