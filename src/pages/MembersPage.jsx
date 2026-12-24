import React, { useEffect, useState } from 'react';
import {
  Search,
  UserPlus,
  Edit3,
  Trash2,
  Plus,
  Wallet,
  Users,
  X,
  Phone,
  CreditCard,
  Receipt,
} from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { formatRM, formatDate } from '../lib/format.js';
import ReceiptModal from '../components/ReceiptModal.jsx';

export default function MembersPage({ user, org, openModalTrigger }) {
  const [members, setMembers] = useState([]);
  const [deaths, setDeaths] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [topupTarget, setTopupTarget] = useState(null);
  const [topupAmount, setTopupAmount] = useState('50');
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [memberReceipts, setMemberReceipts] = useState([]);

  const canEdit = ['Admin', 'Bendahari', 'AJK Kutipan'].includes(user?.role);

  const calcInitialFee = (regDateStr, deathList) => {
    const yr = (regDateStr || new Date().toISOString().slice(0, 10)).slice(0, 4);
    const annual = Number(org?.deposit_amount ?? 50);
    const prior = (deathList || []).filter((d) => (d.death_date || '').startsWith(yr));
    const priorFee = prior.reduce((s, d) => s + Number(d.fee_per_member || org?.death_fee_amount || 10), 0);
    return { annual, priorCount: prior.length, priorFee, total: annual + priorFee, year: yr };
  };

  const emptyForm = (deathList = deaths) => {
    const today = new Date().toISOString().slice(0, 10);
    const calc = calcInitialFee(today, deathList);
    return {
      full_name: '',
      ic_number: '',
      phone: '',
      address: '',
      registered_at: today,
      pay_now: true,
      pay_annual_now: false,
      deposit_balance: calc.total,
      payment_method: 'Tunai',
      status: 'Aktif',
      notes: '',
      dependents: [{ full_name: '', ic_number: '', phone: '', relationship: 'Pasangan', is_primary_heir: true }],
    };
  };

  const [form, setForm] = useState(() => emptyForm([]));

  async function loadMembers() {
    setLoading(true);
    try {
      const [data, deathList] = await Promise.all([apiFetch('/members'), apiFetch('/deaths')]);
      setMembers(data);
      setDeaths(deathList);
      setForm((prev) => {
        const calc = calcInitialFee(prev.registered_at, deathList);
        return { ...prev, deposit_balance: calc.total };
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMembers();
  }, []);

  useEffect(() => {
    if (openModalTrigger > 0) {
      setEditing(null);
      setForm(emptyForm());
      setModalOpen(true);
    }
  }, [openModalTrigger]);

  function openNew() {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  }

  function openEdit(m) {
    setEditing(m);
    setForm({
      full_name: m.full_name,
      ic_number: m.ic_number,
      phone: m.phone,
      address: m.address || '',
      deposit_balance: m.deposit_balance,
      pay_now: false,
      pay_annual_now: false,
      payment_method: 'Tunai',
      status: m.status,
      notes: m.notes || '',
      dependents:
        m.dependents?.length > 0
          ? m.dependents.map((d) => ({ ...d, is_primary_heir: Boolean(d.is_primary_heir) }))
          : [{ full_name: '', ic_number: '', phone: '', relationship: 'Pasangan', is_primary_heir: true }],
    });
    setModalOpen(true);
  }

  function addDependentRow() {
    setForm((prev) => ({
      ...prev,
      dependents: [
        ...prev.dependents,
        { full_name: '', ic_number: '', phone: '', relationship: 'Anak', is_primary_heir: false },
      ],
    }));
  }

  function removeDependentRow(idx) {
    setForm((prev) => ({
      ...prev,
      dependents: prev.dependents.filter((_, i) => i !== idx),
    }));
  }

  function updateDependent(idx, field, val) {
    setForm((prev) => ({
      ...prev,
      dependents: prev.dependents.map((d, i) => (i === idx ? { ...d, [field]: val } : d)),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        deposit_balance: !editing && !form.pay_now ? 0 : form.deposit_balance,
        dependents: form.dependents.filter((d) => d.full_name.trim()),
      };
      let res;
      if (editing) {
        res = await apiFetch(`/members/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        res = await apiFetch('/members', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadMembers();
      if (res?.receipt) {
        setMemberReceipts([res.receipt]);
        setActiveReceipt(res.receipt);
      }
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleTopup(e) {
    e.preventDefault();
    if (!topupTarget) return;
    try {
      await apiFetch(`/members/${topupTarget.id}/topup`, {
        method: 'POST',
        body: JSON.stringify({ amount: Number(topupAmount) }),
      });
      setTopupTarget(null);
      await loadMembers();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleDelete(m) {
    if (!confirm(`Padam rekod ahli ${m.full_name}?`)) return;
    try {
      await apiFetch(`/members/${m.id}`, { method: 'DELETE' });
      await loadMembers();
    } catch (err) {
      alert(err.message);
    }
  }

  const filtered = members.filter((m) => {
    if (statusFilter === 'tunggakan' && m.unpaid_count === 0) return false;
    if (statusFilter === 'aktif' && m.status !== 'Aktif') return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      m.full_name.toLowerCase().includes(q) ||
      m.ic_number.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q) ||
      m.member_no.toLowerCase().includes(q) ||
      (m.dependents || []).some(
        (d) =>
          d.full_name.toLowerCase().includes(q) ||
          (d.ic_number || '').toLowerCase().includes(q)
      )
    );
  });

  return (
    <div>
      <div className="no-print space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold gold-gradient-text">
            Senarai Ahli &amp; Waris
          </h1>
          <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
            Rekod ahli berdaftar, deposit RM{org?.deposit_amount ?? 50}, No. IC, No. Telefon &amp; senarai waris terlibat.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openNew}
            className="px-4 py-2.5 rounded-xl gold-btn text-xs flex items-center gap-2 cursor-pointer self-start"
          >
            <UserPlus className="w-4 h-4" />
            <span>Daftar Ahli &amp; Deposit</span>
          </button>
        )}
      </div>

      {/* Search & Filter */}
      <div className="gold-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#789a98] absolute left-3 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama ahli, nama waris, No. IC, atau No. Telefon..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl gold-input text-sm"
          />
        </div>
        <div className="flex gap-1.5 p-1 rounded-xl bg-[#041c1e] border border-[#d4af57]/25">
          {[
            { id: 'all', label: `Semua (${members.length})` },
            { id: 'aktif', label: 'Aktif' },
            { id: 'tunggakan', label: 'Ada Tunggakan' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                statusFilter === t.id ? 'gold-btn' : 'text-[#b2ccc9] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Member Cards Grid */}
      {loading ? (
        <div className="p-8 text-center text-sm text-[#b2ccc9]">Memuatkan senarai ahli...</div>
      ) : filtered.length === 0 ? (
        <div className="gold-card rounded-2xl p-10 text-center text-sm text-[#b2ccc9]">
          Tiada ahli ditemui. Klik "Daftar Ahli &amp; Deposit" untuk mendaftarkan ahli pertama.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <div key={m.id} className="gold-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#d4af57]/20 text-[#fae7b2]">
                      {m.member_no}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        m.status === 'Aktif'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : m.status === 'Meninggal'
                          ? 'bg-slate-500/30 text-slate-200'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {m.status}
                    </span>
                    {m.unpaid_count > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-200 border border-rose-400/40">
                        Tunggakan {m.unpaid_count} kes ({formatRM(m.unpaid_amount)})
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#f5f1e6] mt-1.5">{m.full_name}</h3>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#b2ccc9] mt-1">
                    <span className="inline-flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-[#dfba64]" /> {m.ic_number}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#dfba64]" /> {m.phone}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[10px] uppercase text-[#b2ccc9]">Yuran Tahun {new Date().getFullYear()}</p>
                  <p
                    className={`text-xs font-extrabold mt-0.5 px-2.5 py-1 rounded-full inline-block ${
                      m.annual_status === 'Sudah Bayar'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                    }`}
                  >
                    {m.annual_status === 'Sudah Bayar' ? 'Sudah Bayar' : 'Belum Bayar'}
                  </p>
                  {m.annual_receipt_no && (
                    <p className="text-[10px] text-[#dfba64] mt-1">Resit: {m.annual_receipt_no}</p>
                  )}
                </div>
              </div>

              {/* Waris / Tanggungan */}
              <div className="p-3 rounded-xl bg-[#041c1e]/70 border border-[#d4af57]/15">
                <p className="text-[11px] font-bold text-[#dfba64] uppercase mb-1.5 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Waris &amp; Tanggungan ({m.dependents?.length || 0})</span>
                </p>
                {(!m.dependents || m.dependents.length === 0) ? (
                  <p className="text-xs text-[#789a98]">Tiada waris didaftarkan.</p>
                ) : (
                  <div className="space-y-1.5">
                    {m.dependents.map((d) => (
                      <div
                        key={d.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#e9e3d3]"
                      >
                        <span>
                          <strong className={d.is_deceased ? 'line-through text-slate-400' : ''}>
                            {d.full_name}
                          </strong>{' '}
                          <span className="text-[#b2ccc9]">({d.relationship})</span>
                          {Boolean(d.is_primary_heir) && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#d4af57]/20 text-[#fae7b2]">
                              Waris Utama
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-[#b2ccc9]">
                          {d.ic_number ? `IC: ${d.ic_number}` : ''} {d.phone ? `• ${d.phone}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1 text-xs text-[#789a98]">
                <span>Daftar: {formatDate(m.registered_at)}</span>
                <div className="flex items-center gap-2">
                  {(m.receipts?.length > 0 || m.annual_receipt_no) && (
                    <button
                      type="button"
                      onClick={() => {
                        const list =
                          m.receipts?.length > 0
                            ? m.receipts.map((r) => ({
                                ...r,
                                member_name: m.full_name,
                                member_no: m.member_no,
                                ic_number: m.ic_number,
                              }))
                            : [
                                {
                                  receipt_no: m.annual_receipt_no,
                                  member_name: m.full_name,
                                  member_no: m.member_no,
                                  ic_number: m.ic_number,
                                  amount: org?.deposit_amount ?? 50,
                                  payment_method: 'Tunai',
                                  paid_at: m.registered_at,
                                  purpose: `Yuran Tahunan Khairat Tahun ${new Date().getFullYear()}`,
                                },
                              ];
                        setMemberReceipts(list);
                        setActiveReceipt(list[0]);
                      }}
                      className="px-2.5 py-1 rounded-lg gold-btn text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>Resit {m.receipts?.length > 1 ? `(${m.receipts.length})` : ''}</span>
                    </button>
                  )}
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="px-2.5 py-1 rounded-lg gold-pill-btn text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      {['Admin', 'Bendahari'].includes(user?.role) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          className="p-1.5 rounded-lg bg-rose-950/60 border border-rose-400/30 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Daftar / Edit Ahli */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="gold-card rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#fae7b2]">
                {editing ? 'Kemaskini Maklumat Ahli & Waris' : 'Daftar Ahli Baharu & Yuran'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#b2ccc9] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Nama Penuh Ahli *</label>
                  <input
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">No. Kad Pengenalan (IC) *</label>
                  <input
                    type="text"
                    required
                    value={form.ic_number}
                    onChange={(e) => setForm({ ...form, ic_number: e.target.value })}
                    placeholder="cth: 820512-10-5431"
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">No. Telefon *</label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="cth: 012-3456789"
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Alamat Rumah</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                {!editing ? (() => {
                  const feeInfo = calcInitialFee(form.registered_at, deaths);
                  return (
                    <>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Tarikh Pendaftaran</label>
                        <input
                          type="date"
                          value={form.registered_at || ''}
                          onChange={(e) => {
                            const nextDate = e.target.value;
                            const nextCalc = calcInitialFee(nextDate, deaths);
                            setForm({
                              ...form,
                              registered_at: nextDate,
                              deposit_balance: form.pay_now ? nextCalc.total : 0,
                            });
                          }}
                          className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Pilihan Pembayaran</label>
                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#041c1e] border border-[#d4af57]/25">
                          <button
                            type="button"
                            onClick={() =>
                              setForm({ ...form, pay_now: true, deposit_balance: feeInfo.total })
                            }
                            className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              form.pay_now ? 'gold-btn' : 'text-[#b2ccc9] hover:text-white'
                            }`}
                          >
                            Bayar Sekarang
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm({ ...form, pay_now: false, deposit_balance: 0 })
                            }
                            className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              !form.pay_now ? 'gold-btn' : 'text-[#b2ccc9] hover:text-white'
                            }`}
                          >
                            Bayar Kemudian
                          </button>
                        </div>
                      </div>

                      {form.pay_now ? (
                        <div className="sm:col-span-2 p-3.5 rounded-2xl bg-[#041c1e]/80 border border-[#d4af57]/35 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#b2ccc9]">Yuran Tahunan ({feeInfo.year})</span>
                            <span className="font-bold text-[#f5f1e6]">{formatRM(feeInfo.annual)}</span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#b2ccc9]">
                              Kematian Terdahulu Tahun {feeInfo.year} ({feeInfo.priorCount} kes × RM{org?.death_fee_amount ?? 10})
                            </span>
                            <span className="font-bold text-[#dfba64]">{formatRM(feeInfo.priorFee)}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#d4af57]/20 items-center">
                            <div>
                              <label className="block text-[11px] text-[#b2ccc9] mb-1">Kaedah Bayaran</label>
                              <select
                                value={form.payment_method || 'Tunai'}
                                onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                                className="w-full px-3 py-1.5 rounded-lg gold-input text-xs"
                              >
                                <option value="Tunai">Tunai</option>
                                <option value="Online / QR">Online / QR</option>
                              </select>
                            </div>
                            <div className="text-right">
                              <label className="block text-[11px] font-bold text-[#fae7b2] mb-1">
                                Jumlah Perlu Dibayar (RM)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={form.deposit_balance}
                                onChange={(e) => setForm({ ...form, deposit_balance: e.target.value })}
                                className="w-full px-3 py-1.5 rounded-lg gold-input text-sm font-extrabold text-right"
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="sm:col-span-2 p-3 rounded-xl bg-amber-950/50 border border-amber-400/35 text-xs text-amber-200">
                          Ahli akan didaftarkan dengan status <strong>Belum Bayar</strong> bagi Yuran Tahunan {feeInfo.year} ({formatRM(feeInfo.annual)})
                          {feeInfo.priorCount > 0 ? ` dan ${feeInfo.priorCount} kes kematian terdahulu (${formatRM(feeInfo.priorFee)})` : ''}. Bayaran boleh direkod kemudian di Kemaskini Ahli atau Rekod Kutipan.
                        </div>
                      )}
                    </>
                  );
                })() : (
                  <div className="sm:col-span-2 p-3.5 rounded-2xl bg-[#041c1e]/80 border border-[#d4af57]/35 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#fae7b2]">
                        Status Yuran Tahun {new Date().getFullYear()}
                      </span>
                      <span
                        className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                          editing.annual_status === 'Sudah Bayar'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                        }`}
                      >
                        {editing.annual_status === 'Sudah Bayar'
                          ? `Sudah Bayar (${editing.annual_receipt_no || 'Selesai'})`
                          : 'Belum Bayar'}
                      </span>
                    </div>

                    {editing.annual_status !== 'Sudah Bayar' && (
                      <div className="pt-2 border-t border-[#d4af57]/20 space-y-2">
                        <label className="flex items-center gap-2 text-xs text-[#e9e3d3] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(form.pay_annual_now)}
                            onChange={(e) => setForm({ ...form, pay_annual_now: e.target.checked })}
                          />
                          <span>
                            Rekod bayaran Yuran Tahunan {new Date().getFullYear()} sekarang ({formatRM(org?.deposit_amount ?? 50)})
                          </span>
                        </label>
                        {form.pay_annual_now && (
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-[#b2ccc9]">Kaedah Bayaran:</span>
                            <select
                              value={form.payment_method || 'Tunai'}
                              onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                              className="px-3 py-1.5 rounded-lg gold-input text-xs"
                            >
                              <option value="Tunai">Tunai</option>
                              <option value="Online / QR">Online / QR</option>
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Status Keahlian</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Tidak Aktif">Tidak Aktif</option>
                    <option value="Meninggal">Meninggal</option>
                  </select>
                </div>
              </div>

              {/* Waris Section */}
              <div className="p-4 rounded-2xl bg-[#041c1e]/70 border border-[#d4af57]/20 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#dfba64]">
                    Senarai Waris / Tanggungan Terlibat
                  </p>
                  <button
                    type="button"
                    onClick={addDependentRow}
                    className="px-2.5 py-1 rounded-lg gold-pill-btn text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Waris
                  </button>
                </div>

                {form.dependents.map((d, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#062628]/80 border border-[#d4af57]/15 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
                  >
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] text-[#b2ccc9] mb-1">Nama Waris</label>
                      <input
                        type="text"
                        value={d.full_name}
                        onChange={(e) => updateDependent(idx, 'full_name', e.target.value)}
                        placeholder="Nama penuh waris"
                        className="w-full px-2.5 py-1.5 rounded-lg gold-input text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-[#b2ccc9] mb-1">No. IC</label>
                      <input
                        type="text"
                        value={d.ic_number}
                        onChange={(e) => updateDependent(idx, 'ic_number', e.target.value)}
                        placeholder="No. IC"
                        className="w-full px-2.5 py-1.5 rounded-lg gold-input text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-[#b2ccc9] mb-1">No. Tel</label>
                      <input
                        type="text"
                        value={d.phone}
                        onChange={(e) => updateDependent(idx, 'phone', e.target.value)}
                        placeholder="01x-xxx"
                        className="w-full px-2.5 py-1.5 rounded-lg gold-input text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-[#b2ccc9] mb-1">Hubungan</label>
                      <select
                        value={d.relationship}
                        onChange={(e) => updateDependent(idx, 'relationship', e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg gold-input text-xs"
                      >
                        <option value="Pasangan">Pasangan</option>
                        <option value="Anak">Anak</option>
                        <option value="Ibu / Bapa">Ibu / Bapa</option>
                        <option value="Adik-Beradik">Adik-Beradik</option>
                        <option value="Waris Lain">Waris Lain</option>
                      </select>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeDependentRow(idx)}
                        className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                        title="Buang baris"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl gold-pill-btn text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl gold-btn text-xs cursor-pointer">
                  {editing ? 'Simpan Perubahan' : 'Daftar Ahli'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Topup Deposit */}
      {topupTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="gold-card rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#fae7b2]">Tambah Nilai Deposit Ahli</h3>
            <p className="text-xs text-[#b2ccc9]">
              Ahli: <strong className="text-white">{topupTarget.full_name}</strong> (Baki semasa:{' '}
              {formatRM(topupTarget.deposit_balance)})
            </p>
            <form onSubmit={handleTopup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Jumlah Tambahan (RM)</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl gold-input text-sm font-bold"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTopupTarget(null)}
                  className="px-4 py-2 rounded-xl gold-pill-btn text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl gold-btn text-xs cursor-pointer">
                  Sahkan Tambah Nilai
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>

      {activeReceipt && (
        <div className="fixed inset-0 z-50">
          {memberReceipts.length > 1 && (
            <div className="no-print fixed top-3 left-1/2 -translate-x-1/2 z-[60] flex flex-wrap gap-1.5 bg-[#062628] border border-[#d4af57]/40 px-3 py-2 rounded-2xl shadow-xl">
              {memberReceipts.map((r) => (
                <button
                  key={r.receipt_no}
                  type="button"
                  onClick={() => setActiveReceipt(r)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    activeReceipt.receipt_no === r.receipt_no ? 'gold-btn' : 'gold-pill-btn'
                  }`}
                >
                  {r.receipt_no} ({formatRM(r.amount)})
                </button>
              ))}
            </div>
          )}
          <ReceiptModal
            receipt={activeReceipt}
            org={org}
            onClose={() => {
              setActiveReceipt(null);
              setMemberReceipts([]);
            }}
          />
        </div>
      )}
    </div>
  );
}
