import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { formatRM, formatDate } from '../lib/format.js';

export default function ReceiptModal({ receipt, org, onClose }) {
  if (!receipt) return null;

  return (
    <div className="print-modal-root fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="print-modal-inner w-full max-w-3xl space-y-3 my-auto">
        {/* Action Bar (hidden when printing) */}
        <div className="no-print flex items-center justify-between bg-[#062628] border border-[#d4af57]/40 rounded-2xl px-4 py-3">
          <span className="text-xs font-bold text-[#fae7b2] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Pratonton Resit Rasmi (Format Penuh A4)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded-xl gold-btn text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Resit / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#b2ccc9] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Full A4 Printable Official Receipt */}
        <div className="print-sheet bg-white text-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-300">
          {/* Top Accent Strip */}
          <div className="h-2.5 bg-gradient-to-r from-[#052224] via-[#115e59] to-[#b98e35]" />

          <div className="p-8 sm:p-10 space-y-7">
            {/* Letterhead */}
            <div className="border-b-2 border-slate-800 pb-5 flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                {org?.logo_data ? (
                  <img src={org.logo_data} alt="Logo" className="w-16 h-16 object-contain" />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#052224] text-[#fae7b2] flex items-center justify-center text-2xl font-extrabold">
                    {(org?.name || 'K')[0].toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-xl font-extrabold uppercase tracking-tight text-slate-900">
                    {org?.name}
                  </h2>
                  <p className="text-xs text-slate-600 font-medium">
                    {org?.type} {org?.reg_no ? `• No. Pendaftaran: ${org.reg_no}` : ''}
                  </p>
                  {(org?.address || org?.phone) && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      {org?.address} {org?.phone ? `• Tel: ${org.phone}` : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-block px-3 py-1 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold uppercase tracking-wider">
                  RESIT RASMI
                </span>
                <p className="text-sm font-extrabold text-slate-900 mt-2">
                  No: {receipt.receipt_no}
                </p>
                <p className="text-xs text-slate-600">
                  Tarikh: {receipt.paid_at ? formatDate(receipt.paid_at) : formatDate(new Date().toISOString())}
                </p>
              </div>
            </div>

            {/* Payer Details Grid */}
            <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Diterima Daripada
                </p>
                <p className="text-sm font-extrabold text-slate-900">{receipt.member_name}</p>
                <p className="text-slate-600">No. Ahli: <strong>{receipt.member_no}</strong></p>
                <p className="text-slate-600">No. Kad Pengenalan: <strong>{receipt.ic_number}</strong></p>
              </div>
              <div className="space-y-1.5 text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Maklumat Transaksi
                </p>
                <p className="text-slate-700">
                  Kaedah Bayaran: <strong className="text-slate-900">{receipt.payment_method}</strong>
                </p>
                <p className="text-slate-700">
                  Status: <strong className="text-emerald-700">LUNAS / DITERIMA</strong>
                </p>
              </div>
            </div>

            {/* Formal Itemized Table */}
            <div>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="border border-slate-700 p-3 text-left w-12">Bil.</th>
                    <th className="border border-slate-700 p-3 text-left">Keterangan / Tujuan Bayaran</th>
                    <th className="border border-slate-700 p-3 text-center w-28">Status</th>
                    <th className="border border-slate-700 p-3 text-right w-36">Jumlah (RM)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 p-3 text-center font-semibold">1</td>
                    <td className="border border-slate-300 p-3 font-semibold text-slate-900">
                      {receipt.purpose}
                    </td>
                    <td className="border border-slate-300 p-3 text-center font-bold text-emerald-700">
                      Sah
                    </td>
                    <td className="border border-slate-300 p-3 text-right font-bold text-slate-900">
                      {Number(receipt.amount || 0).toFixed(2)}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-emerald-50">
                    <td colSpan={3} className="border border-slate-300 p-3 text-right font-extrabold uppercase text-slate-700">
                      Jumlah Keseluruhan Dibayar
                    </td>
                    <td className="border border-slate-300 p-3 text-right text-lg font-extrabold text-emerald-800">
                      {formatRM(receipt.amount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Signatory & Footer */}
            <div className="pt-8 grid grid-cols-2 gap-8 items-end text-xs">
              <div className="text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700">Catatan:</p>
                <p>1. Sila simpan resit ini sebagai bukti pembayaran rasmi.</p>
                <p>2. Resit ini dijana secara digital oleh sistem e-Khairat Kematian.</p>
              </div>
              <div className="text-center">
                <div className="border-b border-slate-400 h-14 mb-2" />
                <p className="font-bold text-slate-900">
                  {org?.treasurer_name || org?.chairman_name || 'Bendahari / Pentadbir'}
                </p>
                <p className="text-slate-500">Tandatangan &amp; Cop Rasmi Badan</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
