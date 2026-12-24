import React, { useEffect, useState } from 'react';
import { Plus, Download, Trash2, ArrowDownCircle, ArrowUpCircle, X } from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { formatRM, formatDate } from '../lib/format.js';

export default function TransactionsPage({ user }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const canEdit = ['Admin', 'Bendahari'].includes(user?.role);

  const [form, setForm] = useState({
    type: 'Masuk',
    category: 'Sumbangan / Derma Khairat',
    amount: '',
    tx_date: new Date().toISOString().slice(0, 10),
    party_name: '',
    notes: '',
  });

  async function loadTx() {
    setLoading(true);
    try {
      const data = await apiFetch('/transactions');
      setRows(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTx();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await apiFetch('/transactions', {
        method: 'POST',
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      setModalOpen(false);
      setForm({
        type: 'Masuk',
        category: 'Sumbangan / Derma Khairat',
        amount: '',
        tx_date: new Date().toISOString().slice(0, 10),
        party_name: '',
        notes: '',
      });
      await loadTx();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleDelete(id) {
    if (!confirm('Padam transaksi ini daripada lejar?')) return;
    try {
      await apiFetch(`/transactions/${id}`, { method: 'DELETE' });
      await loadTx();
    } catch (err) {
      alert(err.message);
    }
  }

  function exportCsv() {
    const headers = ['Tarikh', 'Jenis', 'Kategori', 'No Rujukan', 'Nama / Pihak', 'Jumlah (RM)', 'Catatan'];
    const csvRows = [
      headers.join(','),
      ...filtered.map((r) =>
        [
          r.tx_date,
          r.type,
          `"${(r.category || '').replace(/"/g, '""')}"`,
          r.reference_no,
          `"${(r.party_name || '').replace(/"/g, '""')}"`,
          r.amount,
          `"${(r.notes || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lejar-khairat-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = rows.filter((r) => (filterType === 'all' ? true : r.type === filterType));
  const totalMasuk = rows.filter((r) => r.type === 'Masuk').reduce((a, b) => a + b.amount, 0);
  const totalKeluar = rows.filter((r) => r.type === 'Keluar').reduce((a, b) => a + b.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold gold-gradient-text">
            Kewangan &amp; Lejar Transaksi
          </h1>
          <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
            Semua rekod deposit pendaftaran, kutipan kematian, sumbangan, dan bayaran manfaat waris.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2 rounded-xl gold-pill-btn text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Eksport CSV</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-4 py-2 rounded-xl gold-btn text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Rekod Transaksi</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="kpi-emerald rounded-2xl p-4">
          <p className="text-xs text-emerald-100/80 uppercase font-semibold">Jumlah Masuk</p>
          <p className="text-2xl font-extrabold text-white mt-1">{formatRM(totalMasuk)}</p>
        </div>
        <div className="kpi-ruby rounded-2xl p-4">
          <p className="text-xs text-rose-100/80 uppercase font-semibold">Jumlah Keluar</p>
          <p className="text-2xl font-extrabold text-white mt-1">{formatRM(totalKeluar)}</p>
        </div>
        <div className="kpi-amber rounded-2xl p-4">
          <p className="text-xs text-amber-100/80 uppercase font-semibold">Baki Bersih</p>
          <p className="text-2xl font-extrabold text-white mt-1">{formatRM(totalMasuk - totalKeluar)}</p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2">
        {[
          { id: 'all', label: 'Semua Transaksi' },
          { id: 'Masuk', label: 'Wang Masuk' },
          { id: 'Keluar', label: 'Wang Keluar' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilterType(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              filterType === t.id ? 'gold-btn' : 'gold-pill-btn'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Ledger Table */}
      <div className="gold-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#b2ccc9]">Memuatkan lejar...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#b2ccc9]">Tiada transaksi direkodkan.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#d4af57]/20 bg-[#041c1e]/70 text-[11px] uppercase tracking-wider text-[#dfba64]">
                  <th className="py-3 px-4">Tarikh &amp; Rujukan</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Nama / Pihak</th>
                  <th className="py-3 px-4 text-right">Jumlah</th>
                  {canEdit && <th className="py-3 px-4 text-right">Padam</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d4af57]/15 text-sm">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#f5f1e6]">{formatDate(r.tx_date)}</p>
                      <p className="text-[11px] text-[#789a98]">{r.reference_no || '-'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e9e3d3]">
                        {r.type === 'Masuk' ? (
                          <ArrowDownCircle className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <ArrowUpCircle className="w-3.5 h-3.5 text-rose-400" />
                        )}
                        {r.category}
                      </span>
                      {r.notes && <p className="text-[11px] text-[#789a98] mt-0.5">{r.notes}</p>}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#b2ccc9]">{r.party_name || '-'}</td>
                    <td
                      className={`py-3 px-4 text-right font-extrabold ${
                        r.type === 'Masuk' ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {r.type === 'Masuk' ? '+' : '-'} {formatRM(r.amount)}
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="gold-card rounded-3xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#fae7b2]">Rekod Transaksi Baharu</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#b2ccc9] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#041c1e] border border-[#d4af57]/25">
                {['Masuk', 'Keluar'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        type: t,
                        category:
                          t === 'Masuk' ? 'Sumbangan / Derma Khairat' : 'Kos Pengurusan Jenazah',
                      })
                    }
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      form.type === t ? 'gold-btn' : 'text-[#b2ccc9]'
                    }`}
                  >
                    {t === 'Masuk' ? 'Wang Masuk' : 'Wang Keluar'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Jumlah (RM) *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tarikh *</label>
                  <input
                    type="date"
                    required
                    value={form.tx_date}
                    onChange={(e) => setForm({ ...form, tx_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Kategori *</label>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Nama Penyumbang / Penerima</label>
                  <input
                    type="text"
                    value={form.party_name}
                    onChange={(e) => setForm({ ...form, party_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Catatan</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl gold-pill-btn text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl gold-btn text-xs cursor-pointer">
                  Simpan Transaksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
