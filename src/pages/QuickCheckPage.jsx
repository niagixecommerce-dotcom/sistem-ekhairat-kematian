import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  CheckCircle2,
  XCircle,
  MessageCircle,
  RotateCcw,
  Banknote,
  QrCode,
  Receipt,
  Calendar,
  HeartCrack,
} from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { formatRM, formatDate, toWhatsAppUrl } from '../lib/format.js';
import ReceiptModal from '../components/ReceiptModal.jsx';

export default function QuickCheckPage({ user, org }) {
  const [collectionTab, setCollectionTab] = useState('death'); // 'death' | 'annual'
  const [deathYear, setDeathYear] = useState(String(new Date().getFullYear()));
  const [deathId, setDeathId] = useState('');
  const [annualYear, setAnnualYear] = useState(String(new Date().getFullYear()));
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const [deathData, setDeathData] = useState({ deaths: [], selectedDeathId: null, summary: {}, rows: [] });
  const [annualData, setAnnualData] = useState({ year: new Date().getFullYear(), summary: {}, rows: [] });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  const canEdit = ['Admin', 'Bendahari', 'AJK Kutipan'].includes(user?.role);

  const loadDeathMatrix = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (deathYear) params.set('year', deathYear);
      if (deathId) params.set('death_id', deathId);
      params.set('status', statusFilter);
      if (query.trim()) params.set('q', query.trim());

      const res = await apiFetch(`/payments/matrix?${params.toString()}`);
      setDeathData(res);
      if (res.selectedDeathId && String(res.selectedDeathId) !== deathId) {
        setDeathId(String(res.selectedDeathId));
      } else if (!res.selectedDeathId && deathId) {
        setDeathId('');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [deathYear, deathId, statusFilter, query]);

  const loadAnnualFees = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('year', annualYear);
      params.set('status', statusFilter);
      if (query.trim()) params.set('q', query.trim());

      const res = await apiFetch(`/annual-fees?${params.toString()}`);
      setAnnualData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [annualYear, statusFilter, query]);

  useEffect(() => {
    if (collectionTab === 'death') loadDeathMatrix();
    else loadAnnualFees();
  }, [collectionTab, loadDeathMatrix, loadAnnualFees]);

  async function handleMarkDeathPaid(row, method) {
    setBusyId(row.id);
    setFeedback('');
    try {
      const res = await apiFetch('/payments/mark-paid', {
        method: 'POST',
        body: JSON.stringify({ contribution_id: row.id, payment_method: method }),
      });
      setFeedback(`Kutipan RM10 ${row.full_name} (${method}) direkod — Resit ${res.receipt_no}`);
      setActiveReceipt({
        receipt_no: res.receipt_no,
        member_name: row.full_name,
        member_no: row.member_no,
        ic_number: row.ic_number,
        amount: row.amount,
        payment_method: method,
        paid_at: new Date().toISOString(),
        purpose: `Kutipan Kematian ${row.case_no} (${row.deceased_name})`,
      });
      await loadDeathMatrix();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkDeathUnpaid(row) {
    if (!confirm(`Batalkan status bayaran kutipan kematian untuk ${row.full_name}?`)) return;
    setBusyId(row.id);
    try {
      await apiFetch('/payments/mark-unpaid', {
        method: 'POST',
        body: JSON.stringify({ contribution_id: row.id }),
      });
      await loadDeathMatrix();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAnnualPaid(row, method) {
    setBusyId(row.id);
    setFeedback('');
    try {
      const res = await apiFetch('/annual-fees/mark-paid', {
        method: 'POST',
        body: JSON.stringify({ fee_id: row.id, payment_method: method }),
      });
      setFeedback(`Yuran Tahunan ${row.fee_year} ${row.full_name} (${method}) direkod — Resit ${res.receipt_no}`);
      setActiveReceipt({
        receipt_no: res.receipt_no,
        member_name: row.full_name,
        member_no: row.member_no,
        ic_number: row.ic_number,
        amount: row.amount,
        payment_method: method,
        paid_at: new Date().toISOString(),
        purpose: `Yuran Tahunan Khairat Tahun ${row.fee_year}`,
      });
      await loadAnnualFees();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAnnualUnpaid(row) {
    if (!confirm(`Batalkan rekod yuran tahunan ${row.fee_year} untuk ${row.full_name}?`)) return;
    setBusyId(row.id);
    try {
      await apiFetch('/annual-fees/mark-unpaid', {
        method: 'POST',
        body: JSON.stringify({ fee_id: row.id }),
      });
      await loadAnnualFees();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const summary = collectionTab === 'death' ? deathData.summary || {} : annualData.summary || {};
  const rows = collectionTab === 'death' ? deathData.rows || [] : annualData.rows || [];
  const currentYear = new Date().getFullYear();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold gold-gradient-text">
            Rekod Kutipan (Collection) &amp; Resit
          </h1>
          <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
            Rekod kutipan RM{org?.death_fee_amount ?? 10}/kematian &amp; yuran tahunan RM{org?.deposit_amount ?? 50}/tahun, semak siapa sudah atau belum bayar, dan jana resit rasmi.
          </p>
        </div>
      </div>

      {/* Main Collection Type Switcher */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            setCollectionTab('death');
            setFeedback('');
          }}
          className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition cursor-pointer ${
            collectionTab === 'death'
              ? 'gold-btn'
              : 'gold-card text-[#f5f1e6] hover:border-[#d4af57]/60'
          }`}
        >
          <div className={`p-2.5 rounded-xl ${collectionTab === 'death' ? 'bg-[#052224]/20' : 'bg-[#d4af57]/15'}`}>
            <HeartCrack className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold">Kutipan Kematian (RM{org?.death_fee_amount ?? 10} / Ahli)</p>
            <p className={`text-xs ${collectionTab === 'death' ? 'text-[#052224]/80' : 'text-[#b2ccc9]'}`}>
              Dikutip daripada semua ahli setiap kali kematian berlaku
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCollectionTab('annual');
            setFeedback('');
          }}
          className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition cursor-pointer ${
            collectionTab === 'annual'
              ? 'gold-btn'
              : 'gold-card text-[#f5f1e6] hover:border-[#d4af57]/60'
          }`}
        >
          <div className={`p-2.5 rounded-xl ${collectionTab === 'annual' ? 'bg-[#052224]/20' : 'bg-[#d4af57]/15'}`}>
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold">Yuran Tahunan (RM{org?.deposit_amount ?? 50} / Tahun)</p>
            <p className={`text-xs ${collectionTab === 'annual' ? 'text-[#052224]/80' : 'text-[#b2ccc9]'}`}>
              Semak ahli yang telah bayar atau belum bayar yuran tahunan
            </p>
          </div>
        </button>
      </div>

      {/* Summary Bar */}
      <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="gold-card rounded-2xl p-4">
          <p className="text-[11px] text-[#b2ccc9] uppercase font-semibold">Jumlah Ahli Dibilkan</p>
          <p className="text-xl font-extrabold text-[#f5f1e6] mt-1">{summary.total || 0} Ahli</p>
        </div>
        <div className="kpi-emerald rounded-2xl p-4">
          <p className="text-[11px] text-emerald-100/80 uppercase font-semibold">Sudah Bayar</p>
          <p className="text-xl font-extrabold text-white mt-1">
            {summary.paid || 0} Ahli ({formatRM(summary.collected_amount)})
          </p>
        </div>
        <div className="kpi-ruby rounded-2xl p-4">
          <p className="text-[11px] text-rose-100/80 uppercase font-semibold">Belum Bayar</p>
          <p className="text-xl font-extrabold text-white mt-1">
            {summary.unpaid || 0} Ahli ({formatRM((summary.expected_amount || 0) - (summary.collected_amount || 0))})
          </p>
        </div>
        <div className="kpi-amber rounded-2xl p-4">
          <p className="text-[11px] text-amber-100/80 uppercase font-semibold">Sasaran Kutipan</p>
          <p className="text-xl font-extrabold text-white mt-1">{formatRM(summary.expected_amount)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print gold-card rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {collectionTab === 'death' ? (
            <>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">
                  Tahun Kematian
                </label>
                <select
                  value={deathYear}
                  onChange={(e) => {
                    setDeathYear(e.target.value);
                    setDeathId('');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl gold-input text-sm"
                >
                  <option value="all">Semua</option>
                  {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">
                  Pilih Kes Kematian
                </label>
                <select
                  value={deathId}
                  onChange={(e) => setDeathId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl gold-input text-sm"
                >
                  <option value="all">Semua Kes ({deathYear === 'all' ? 'Semua' : deathYear})</option>
                  {(deathData.deaths || []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.case_no} — {d.deceased_name} ({formatDate(d.death_date)})
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="md:col-span-5">
              <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">
                Pilih Tahun Yuran Tahunan
              </label>
              <select
                value={annualYear}
                onChange={(e) => setAnnualYear(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl gold-input text-sm"
              >
                {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                  <option key={yr} value={yr}>
                    Tahun {yr} (RM{org?.deposit_amount ?? 50} / Ahli)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="md:col-span-4">
            <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">
              Carian Pantas (Nama / No. IC / No. Tel / No. Ahli)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#789a98] absolute left-3 top-3" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari ahli..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl gold-input text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">
              Tapis Status Bayaran
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#041c1e] border border-[#d4af57]/25">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'Belum Bayar', label: 'Belum' },
                { id: 'Sudah Bayar', label: 'Sudah' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    statusFilter === tab.id ? 'gold-btn' : 'text-[#b2ccc9] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {feedback && (
          <div className="p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-400/40 text-emerald-200 text-xs font-medium">
            {feedback}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="no-print gold-card rounded-2xl overflow-hidden">
        {collectionTab === 'death' && (deathData.deaths || []).length === 0 ? (
          <div className="p-10 text-center text-sm text-[#b2ccc9]">
            Tiada rekod kematian lagi. Apabila anda merekodkan kes kematian baharu, senarai kutipan RM{org?.death_fee_amount ?? 10} bagi setiap ahli akan dijana di sini.
          </div>
        ) : loading ? (
          <div className="p-8 text-center text-sm text-[#b2ccc9]">Menyemak rekod kutipan...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#b2ccc9]">
            Tiada rekod ahli sepadan dengan penapis anda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#d4af57]/20 bg-[#041c1e]/70 text-[11px] uppercase tracking-wider text-[#dfba64]">
                  <th className="py-3 px-4">Ahli &amp; No. IC</th>
                  <th className="py-3 px-4">No. Telefon</th>
                  <th className="py-3 px-4">
                    {collectionTab === 'death' ? 'Kes Kematian & Jumlah' : 'Yuran Tahunan'}
                  </th>
                  <th className="py-3 px-4">Status &amp; No. Resit</th>
                  <th className="py-3 px-4 text-right">Rekod Kutipan / Resit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d4af57]/15 text-sm">
                {rows.map((row) => {
                  const isPaid = row.status === 'Sudah Bayar';
                  const waText =
                    collectionTab === 'death'
                      ? `Assalamualaikum ${row.full_name}, peringatan mesra kutipan khairat kematian ${row.case_no} (${row.deceased_name}) sebanyak ${formatRM(row.amount)} untuk ${org?.name}. Terima kasih.`
                      : `Assalamualaikum ${row.full_name}, peringatan mesra bayaran Yuran Tahunan ${row.fee_year} sebanyak ${formatRM(row.amount)} untuk ${org?.name}. Terima kasih.`;
                  const waUrl = toWhatsAppUrl(row.phone, waText);

                  return (
                    <tr key={row.id} className="hover:bg-white/[0.03] transition">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#f5f1e6]">{row.full_name}</p>
                        <p className="text-xs text-[#b2ccc9]">
                          {row.member_no} • IC: {row.ic_number}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#e9e3d3]">{row.phone}</td>
                      <td className="py-3 px-4">
                        {collectionTab === 'death' ? (
                          <>
                            <p className="text-xs font-semibold text-[#e9e3d3]">{row.deceased_name}</p>
                            <p className="text-[11px] text-[#dfba64] font-bold">
                              {row.case_no} • {formatRM(row.amount)}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-xs font-semibold text-[#e9e3d3]">Tahun {row.fee_year}</p>
                            <p className="text-[11px] text-[#dfba64] font-bold">{formatRM(row.amount)}</p>
                          </>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isPaid ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Sudah Bayar
                            </span>
                            <p className="text-[11px] text-[#b2ccc9] mt-1">
                              {row.payment_method} • {row.receipt_no}
                            </p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40">
                            <XCircle className="w-3.5 h-3.5" />
                            Belum Bayar
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {!isPaid ? (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === row.id}
                                  onClick={() =>
                                    collectionTab === 'death'
                                      ? handleMarkDeathPaid(row, 'Tunai')
                                      : handleMarkAnnualPaid(row, 'Tunai')
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Banknote className="w-3.5 h-3.5" />
                                  <span>Tunai</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === row.id}
                                  onClick={() =>
                                    collectionTab === 'death'
                                      ? handleMarkDeathPaid(row, 'Online / QR')
                                      : handleMarkAnnualPaid(row, 'Online / QR')
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>Online / QR</span>
                                </button>
                              </>
                            )}
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg bg-green-600/20 border border-green-400/40 text-green-300 hover:bg-green-600/35"
                                title="Hantar peringatan WhatsApp"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveReceipt({
                                  receipt_no: row.receipt_no,
                                  member_name: row.full_name,
                                  member_no: row.member_no,
                                  ic_number: row.ic_number,
                                  amount: row.amount,
                                  payment_method: row.payment_method,
                                  paid_at: row.paid_at,
                                  purpose:
                                    collectionTab === 'death'
                                      ? `Kutipan Kematian ${row.case_no} (${row.deceased_name})`
                                      : `Yuran Tahunan Khairat Tahun ${row.fee_year}`,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg gold-btn text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Resit</span>
                            </button>
                            {['Admin', 'Bendahari'].includes(user?.role) && (
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() =>
                                  collectionTab === 'death'
                                    ? handleMarkDeathUnpaid(row)
                                    : handleMarkAnnualUnpaid(row)
                                }
                                className="px-2.5 py-1.5 rounded-lg gold-pill-btn text-xs inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Batal</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReceiptModal
        receipt={activeReceipt}
        org={org}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}
