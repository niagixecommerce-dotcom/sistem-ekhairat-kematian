import React, { useEffect, useState } from 'react';
import { Printer, FileSpreadsheet, Calendar, HeartCrack } from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { formatRM, formatDate } from '../lib/format.js';

export default function ReportsPage({ org }) {
  const currentYear = new Date().getFullYear();
  const [reportType, setReportType] = useState('all'); // 'all' | 'annual' | 'death'
  const [year, setYear] = useState(String(currentYear));
  const [selectedDeathId, setSelectedDeathId] = useState('all');

  const [dash, setDash] = useState(null);
  const [deaths, setDeaths] = useState([]);
  const [txs, setTxs] = useState([]);
  const [annualData, setAnnualData] = useState({ summary: {}, rows: [] });
  const [deathMatrix, setDeathMatrix] = useState({ deaths: [], summary: {}, rows: [] });

  const [includeTx, setIncludeTx] = useState(true);
  const [includeSignatures, setIncludeSignatures] = useState(true);

  useEffect(() => {
    Promise.all([apiFetch('/dashboard'), apiFetch('/deaths'), apiFetch('/transactions')])
      .then(([d, de, t]) => {
        setDash(d);
        setDeaths(de);
        setTxs(t);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (reportType === 'annual') {
      apiFetch(`/annual-fees?year=${year}&status=all`)
        .then(setAnnualData)
        .catch(console.error);
    } else if (reportType === 'death') {
      const params = new URLSearchParams();
      params.set('year', year);
      params.set('death_id', selectedDeathId);
      params.set('status', 'all');
      apiFetch(`/payments/matrix?${params.toString()}`)
        .then(setDeathMatrix)
        .catch(console.error);
    }
  }, [reportType, year, selectedDeathId]);

  const reportTitles = {
    all: 'Penyata Kewangan & Keseluruhan',
    annual: `Laporan Kutipan Yuran Tahunan (${year})`,
    death: `Laporan Kutipan Kes Kematian (${year === 'all' ? 'Semua Tahun' : year})`,
  };

  return (
    <div className="space-y-6">
      {/* Controls (Hidden on Print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold gold-gradient-text">
            Laporan Rasmi &amp; Cetakan A4
          </h1>
          <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
            Pilih jenis laporan: Keseluruhan, Kutipan Yuran Tahunan, atau Kutipan Kes Kematian.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-5 py-2.5 rounded-xl gold-btn text-xs inline-flex items-center gap-2 cursor-pointer self-start"
        >
          <Printer className="w-4 h-4" />
          <span>Cetak Laporan / Simpan PDF</span>
        </button>
      </div>

      {/* 3 Report Type Tabs */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            id: 'all',
            label: 'Laporan Semua (Keseluruhan)',
            desc: 'Ringkasan dana, kes kematian & lejar',
            icon: FileSpreadsheet,
          },
          {
            id: 'annual',
            label: `Kutipan Yuran Tahunan (RM${org?.deposit_amount ?? 50})`,
            desc: 'Senarai ahli sudah & belum bayar tahunan',
            icon: Calendar,
          },
          {
            id: 'death',
            label: `Kutipan Kes Kematian (RM${org?.death_fee_amount ?? 10})`,
            desc: 'Senarai kutipan ahli mengikut kes kematian',
            icon: HeartCrack,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = reportType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportType(t.id)}
              className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition cursor-pointer ${
                active ? 'gold-btn' : 'gold-card text-[#f5f1e6] hover:border-[#d4af57]/60'
              }`}
            >
              <div className={`p-2 rounded-xl ${active ? 'bg-[#052224]/20' : 'bg-[#d4af57]/15'}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold">{t.label}</p>
                <p className={`text-[11px] ${active ? 'text-[#052224]/80' : 'text-[#b2ccc9]'}`}>
                  {t.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="no-print gold-card rounded-2xl p-4 flex flex-wrap items-center gap-4 text-xs">
        {reportType !== 'all' && (
          <div className="flex items-center gap-2">
            <span className="text-[#b2ccc9] font-semibold">Tahun:</span>
            <select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setSelectedDeathId('all');
              }}
              className="px-3 py-1.5 rounded-lg gold-input text-xs"
            >
              {reportType === 'death' && <option value="all">Semua Tahun</option>}
              {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        )}

        {reportType === 'death' && (
          <div className="flex items-center gap-2">
            <span className="text-[#b2ccc9] font-semibold">Kes Kematian:</span>
            <select
              value={selectedDeathId}
              onChange={(e) => setSelectedDeathId(e.target.value)}
              className="px-3 py-1.5 rounded-lg gold-input text-xs"
            >
              <option value="all">Semua Kes</option>
              {(deathMatrix.deaths || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.case_no} — {d.deceased_name}
                </option>
              ))}
            </select>
          </div>
        )}

        {reportType === 'all' && (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeTx}
              onChange={(e) => setIncludeTx(e.target.checked)}
            />
            <span>Sertakan Senarai Transaksi</span>
          </label>
        )}

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeSignatures}
            onChange={(e) => setIncludeSignatures(e.target.checked)}
          />
          <span>Sertakan Ruang Tandatangan Rasmi AJK</span>
        </label>
      </div>

      {/* White A4 Paper Preview */}
      <div className="print-sheet bg-white text-slate-900 rounded-2xl shadow-2xl p-6 sm:p-10 max-w-4xl mx-auto space-y-6 border border-slate-200">
        {/* Letterhead */}
        <div className="border-b-2 border-slate-800 pb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {org?.logo_data && (
              <img src={org.logo_data} alt="Logo" className="w-16 h-16 object-contain" />
            )}
            <div>
              <h2 className="text-xl font-extrabold uppercase tracking-tight text-slate-900">
                {org?.name}
              </h2>
              <p className="text-xs text-slate-600">
                {org?.type} {org?.reg_no ? `• No. Pendaftaran: ${org.reg_no}` : ''}
              </p>
              <p className="text-xs text-slate-600">
                {org?.address} {org?.phone ? `• Tel: ${org.phone}` : ''}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs font-bold uppercase text-slate-600">{reportTitles[reportType]}</p>
            <p className="text-sm font-bold text-slate-800">
              Tarikh Cetak: {formatDate(new Date().toISOString().slice(0, 10))}
            </p>
          </div>
        </div>

        {/* REPORT 1: ALL / KESELURUHAN */}
        {reportType === 'all' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border border-slate-300 bg-slate-50">
                <p className="text-[10px] font-bold uppercase text-slate-500">Baki Dana Semasa</p>
                <p className="text-base font-extrabold text-slate-900 mt-1">
                  {formatRM(dash?.totalBalance)}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Jumlah Masuk</p>
                <p className="text-base font-extrabold text-emerald-800 mt-1">
                  {formatRM(dash?.totalMasuk)}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-rose-200 bg-rose-50">
                <p className="text-[10px] font-bold uppercase text-rose-700">Jumlah Keluar</p>
                <p className="text-base font-extrabold text-rose-800 mt-1">
                  {formatRM(dash?.totalKeluar)}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-amber-200 bg-amber-50">
                <p className="text-[10px] font-bold uppercase text-amber-800">Ahli Aktif / Tunggakan</p>
                <p className="text-base font-extrabold text-amber-900 mt-1">
                  {dash?.memberStats?.active_count || 0} / {dash?.unpaidStats?.unpaid_members || 0}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2">
                Ringkasan Kes Kematian &amp; Manfaat Waris
              </h3>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-300 p-2 text-left">No. Kes</th>
                    <th className="border border-slate-300 p-2 text-left">Nama Si Mati</th>
                    <th className="border border-slate-300 p-2 text-left">Tarikh</th>
                    <th className="border border-slate-300 p-2 text-right">Kutipan Ahli</th>
                    <th className="border border-slate-300 p-2 text-right">Manfaat Dibayar</th>
                  </tr>
                </thead>
                <tbody>
                  {deaths.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-slate-300 p-3 text-center text-slate-500">
                        Tiada rekod kematian.
                      </td>
                    </tr>
                  ) : (
                    deaths.map((d) => (
                      <tr key={d.id}>
                        <td className="border border-slate-300 p-2 font-semibold">{d.case_no}</td>
                        <td className="border border-slate-300 p-2">{d.deceased_name}</td>
                        <td className="border border-slate-300 p-2">{formatDate(d.death_date)}</td>
                        <td className="border border-slate-300 p-2 text-right">
                          {formatRM(d.collected_amount)} ({d.paid_count}/{d.total_billed})
                        </td>
                        <td className="border border-slate-300 p-2 text-right font-semibold">
                          {d.benefit_paid ? formatRM(d.benefit_amount) : 'Belum Dibayar'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {includeTx && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2">
                  Senarai Transaksi Kewangan ({Math.min(txs.length, 50)} Terkini)
                </h3>
                <table className="w-full text-xs border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="border border-slate-300 p-2 text-left">Tarikh</th>
                      <th className="border border-slate-300 p-2 text-left">Rujukan</th>
                      <th className="border border-slate-300 p-2 text-left">Kategori &amp; Pihak</th>
                      <th className="border border-slate-300 p-2 text-right">Masuk (RM)</th>
                      <th className="border border-slate-300 p-2 text-right">Keluar (RM)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txs.slice(0, 50).map((t) => (
                      <tr key={t.id}>
                        <td className="border border-slate-300 p-2">{formatDate(t.tx_date)}</td>
                        <td className="border border-slate-300 p-2">{t.reference_no}</td>
                        <td className="border border-slate-300 p-2">
                          {t.category} {t.party_name ? `— ${t.party_name}` : ''}
                        </td>
                        <td className="border border-slate-300 p-2 text-right text-emerald-700 font-semibold">
                          {t.type === 'Masuk' ? t.amount.toFixed(2) : '-'}
                        </td>
                        <td className="border border-slate-300 p-2 text-right text-rose-700 font-semibold">
                          {t.type === 'Keluar' ? t.amount.toFixed(2) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* REPORT 2: ANNUAL FEES ONLY */}
        {reportType === 'annual' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border border-slate-300 bg-slate-50">
                <p className="text-[10px] font-bold uppercase text-slate-500">Jumlah Ahli ({year})</p>
                <p className="text-base font-extrabold text-slate-900 mt-1">
                  {annualData.summary?.total || 0} Ahli
                </p>
              </div>
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Sudah Bayar</p>
                <p className="text-base font-extrabold text-emerald-800 mt-1">
                  {annualData.summary?.paid || 0} Ahli ({formatRM(annualData.summary?.collected_amount)})
                </p>
              </div>
              <div className="p-3 rounded-lg border border-rose-200 bg-rose-50">
                <p className="text-[10px] font-bold uppercase text-rose-700">Belum Bayar</p>
                <p className="text-base font-extrabold text-rose-800 mt-1">
                  {annualData.summary?.unpaid || 0} Ahli
                </p>
              </div>
              <div className="p-3 rounded-lg border border-amber-200 bg-amber-50">
                <p className="text-[10px] font-bold uppercase text-amber-800">Sasaran Kutipan</p>
                <p className="text-base font-extrabold text-amber-900 mt-1">
                  {formatRM(annualData.summary?.expected_amount)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2">
                Senarai Kutipan Yuran Tahunan {year}
              </h3>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-300 p-2 text-left">No. Ahli</th>
                    <th className="border border-slate-300 p-2 text-left">Nama Ahli &amp; No. IC</th>
                    <th className="border border-slate-300 p-2 text-left">No. Tel</th>
                    <th className="border border-slate-300 p-2 text-left">Status</th>
                    <th className="border border-slate-300 p-2 text-left">No. Resit &amp; Kaedah</th>
                    <th className="border border-slate-300 p-2 text-right">Jumlah (RM)</th>
                  </tr>
                </thead>
                <tbody>
                  {(annualData.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-slate-300 p-3 text-center text-slate-500">
                        Tiada rekod yuran tahunan untuk tahun {year}.
                      </td>
                    </tr>
                  ) : (
                    annualData.rows.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-slate-300 p-2 font-semibold">{r.member_no}</td>
                        <td className="border border-slate-300 p-2">
                          <strong>{r.full_name}</strong>
                          <br />
                          <span className="text-[10px] text-slate-500">{r.ic_number}</span>
                        </td>
                        <td className="border border-slate-300 p-2">{r.phone}</td>
                        <td className="border border-slate-300 p-2">
                          <span
                            className={`font-bold ${
                              r.status === 'Sudah Bayar' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="border border-slate-300 p-2">
                          {r.receipt_no ? `${r.receipt_no} (${r.payment_method})` : '-'}
                        </td>
                        <td className="border border-slate-300 p-2 text-right font-semibold">
                          {r.amount.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* REPORT 3: DEATH COLLECTIONS ONLY */}
        {reportType === 'death' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border border-slate-300 bg-slate-50">
                <p className="text-[10px] font-bold uppercase text-slate-500">Bilangan Bil Ahli</p>
                <p className="text-base font-extrabold text-slate-900 mt-1">
                  {deathMatrix.summary?.total || 0} Bil
                </p>
              </div>
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Sudah Bayar</p>
                <p className="text-base font-extrabold text-emerald-800 mt-1">
                  {deathMatrix.summary?.paid || 0} ({formatRM(deathMatrix.summary?.collected_amount)})
                </p>
              </div>
              <div className="p-3 rounded-lg border border-rose-200 bg-rose-50">
                <p className="text-[10px] font-bold uppercase text-rose-700">Belum Bayar</p>
                <p className="text-base font-extrabold text-rose-800 mt-1">
                  {deathMatrix.summary?.unpaid || 0} Ahli
                </p>
              </div>
              <div className="p-3 rounded-lg border border-amber-200 bg-amber-50">
                <p className="text-[10px] font-bold uppercase text-amber-800">Sasaran Kutipan</p>
                <p className="text-base font-extrabold text-amber-900 mt-1">
                  {formatRM(deathMatrix.summary?.expected_amount)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2">
                Senarai Terperinci Kutipan Kes Kematian
              </h3>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-300 p-2 text-left">Kes Kematian</th>
                    <th className="border border-slate-300 p-2 text-left">Nama Ahli &amp; No. IC</th>
                    <th className="border border-slate-300 p-2 text-left">No. Tel</th>
                    <th className="border border-slate-300 p-2 text-left">Status</th>
                    <th className="border border-slate-300 p-2 text-left">No. Resit &amp; Kaedah</th>
                    <th className="border border-slate-300 p-2 text-right">Jumlah (RM)</th>
                  </tr>
                </thead>
                <tbody>
                  {(deathMatrix.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-slate-300 p-3 text-center text-slate-500">
                        Tiada rekod kutipan kematian untuk pilihan ini.
                      </td>
                    </tr>
                  ) : (
                    deathMatrix.rows.map((r) => (
                      <tr key={r.id}>
                        <td className="border border-slate-300 p-2">
                          <strong>{r.case_no}</strong>
                          <br />
                          <span className="text-[10px] text-slate-500">{r.deceased_name}</span>
                        </td>
                        <td className="border border-slate-300 p-2">
                          <strong>{r.full_name}</strong>
                          <br />
                          <span className="text-[10px] text-slate-500">
                            {r.member_no} • {r.ic_number}
                          </span>
                        </td>
                        <td className="border border-slate-300 p-2">{r.phone}</td>
                        <td className="border border-slate-300 p-2">
                          <span
                            className={`font-bold ${
                              r.status === 'Sudah Bayar' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="border border-slate-300 p-2">
                          {r.receipt_no ? `${r.receipt_no} (${r.payment_method})` : '-'}
                        </td>
                        <td className="border border-slate-300 p-2 text-right font-semibold">
                          {r.amount.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Signatures */}
        {includeSignatures && (
          <div className="grid grid-cols-3 gap-6 pt-10 text-xs text-center">
            <div>
              <div className="border-b border-slate-400 h-12 mb-2" />
              <p className="font-bold">{org?.treasurer_name || 'Bendahari'}</p>
              <p className="text-slate-500">Disediakan Oleh (Bendahari)</p>
            </div>
            <div>
              <div className="border-b border-slate-400 h-12 mb-2" />
              <p className="font-bold">{org?.auditor_name || 'Pemeriksa Kira-kira'}</p>
              <p className="text-slate-500">Disemak Oleh (Pemeriksa)</p>
            </div>
            <div>
              <div className="border-b border-slate-400 h-12 mb-2" />
              <p className="font-bold">{org?.chairman_name || 'Pengerusi'}</p>
              <p className="text-slate-500">Disahkan Oleh (Pengerusi)</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
