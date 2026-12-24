import React, { useEffect, useState } from 'react';
import {
  HeartCrack,
  Plus,
  CheckCircle2,
  Banknote,
  Trash2,
  X,
  ArrowRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { formatRM, formatDate } from '../lib/format.js';

export default function DeathsPage({ user, org, onNavigate }) {
  const [deaths, setDeaths] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const canManage = ['Admin', 'Bendahari'].includes(user?.role);

  const [form, setForm] = useState({
    selectedPerson: '',
    deceased_name: '',
    deceased_ic: '',
    member_id: '',
    dependent_id: '',
    death_date: new Date().toISOString().slice(0, 10),
    burial_date: new Date().toISOString().slice(0, 10),
    heir_name: '',
    heir_phone: '',
    fee_per_member: org?.death_fee_amount ?? 10,
    benefit_amount: org?.benefit_amount ?? 1500,
    pay_benefit_now: true,
    payment_method: 'Tunai',
    auto_deduct_deposit: false,
    notes: '',
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [dList, mList] = await Promise.all([apiFetch('/deaths'), apiFetch('/members')]);
      setDeaths(dList);
      setMembers(mList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function handleSelectPerson(val) {
    setForm((prev) => ({ ...prev, selectedPerson: val }));
    if (!val) return;
    const [kind, idStr] = val.split(':');
    const id = Number(idStr);
    if (kind === 'member') {
      const m = members.find((x) => x.id === id);
      if (m) {
        const primaryHeir = m.dependents?.find((d) => d.is_primary_heir) || m.dependents?.[0];
        setForm((prev) => ({
          ...prev,
          selectedPerson: val,
          deceased_name: m.full_name,
          deceased_ic: m.ic_number,
          member_id: m.id,
          dependent_id: '',
          heir_name: primaryHeir?.full_name || '',
          heir_phone: primaryHeir?.phone || m.phone || '',
        }));
      }
    } else if (kind === 'dep') {
      for (const m of members) {
        const dep = (m.dependents || []).find((d) => d.id === id);
        if (dep) {
          setForm((prev) => ({
            ...prev,
            selectedPerson: val,
            deceased_name: dep.full_name,
            deceased_ic: dep.ic_number || '',
            member_id: m.id,
            dependent_id: dep.id,
            heir_name: m.full_name,
            heir_phone: m.phone,
          }));
          break;
        }
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await apiFetch('/deaths', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handlePayBenefit(death) {
    const method = prompt(
      `Rekod bayaran manfaat ${formatRM(death.benefit_amount)} kepada waris (${death.heir_name || death.deceased_name}). Masukkan kaedah (Tunai / Online / Cek):`,
      'Tunai'
    );
    if (!method) return;
    try {
      await apiFetch(`/deaths/${death.id}/pay-benefit`, {
        method: 'POST',
        body: JSON.stringify({ payment_method: method }),
      });
      await loadAll();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleDelete(death) {
    if (!confirm(`Padam rekod kematian ${death.deceased_name} (${death.case_no})?`)) return;
    try {
      await apiFetch(`/deaths/${death.id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold gold-gradient-text">
            Rekod Kematian &amp; Manfaat Waris
          </h1>
          <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
            Rekod kes kematian, jana bil RM{org?.death_fee_amount ?? 10}/ahli secara automatik, dan rekod bayaran manfaat RM{org?.benefit_amount ?? 1500}.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2.5 rounded-xl gold-btn text-xs flex items-center gap-2 cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Rekod Kematian Baharu</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-[#b2ccc9]">Memuatkan rekod kematian...</div>
      ) : deaths.length === 0 ? (
        <div className="gold-card rounded-2xl p-10 text-center text-sm text-[#b2ccc9]">
          Tiada rekod kematian didaftarkan.
        </div>
      ) : (
        <div className="space-y-4">
          {deaths.map((d) => {
            const pct = d.total_billed > 0 ? Math.round((d.paid_count / d.total_billed) * 100) : 0;
            return (
              <div key={d.id} className="gold-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#d4af57]/20 text-[#fae7b2]">
                        {d.case_no}
                      </span>
                      <span className="text-xs text-[#b2ccc9]">
                        Tarikh Meninggal: <strong className="text-white">{formatDate(d.death_date)}</strong>
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-[#f5f1e6] flex items-center gap-2">
                      <HeartCrack className="w-4 h-4 text-[#dfba64]" />
                      <span>Allahyarham / Allahyarhamah {d.deceased_name}</span>
                    </h3>
                    <p className="text-xs text-[#b2ccc9]">
                      No. IC: {d.deceased_ic || '-'} • Waris Penerima: <strong className="text-[#e9e3d3]">{d.heir_name || '-'}</strong> ({d.heir_phone || '-'})
                    </p>
                    {d.notes && <p className="text-xs text-[#789a98] italic">Nota: {d.notes}</p>}
                  </div>

                  <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                    {d.benefit_paid ? (
                      <div className="px-3 py-2 rounded-xl bg-emerald-950/70 border border-emerald-400/40 text-right">
                        <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Manfaat {formatRM(d.benefit_amount)} Dibayar
                        </p>
                        <p className="text-[11px] text-emerald-200/80">
                          {formatDate(d.benefit_paid_date)} • {d.payment_method} • {d.voucher_no}
                        </p>
                      </div>
                    ) : (
                      canManage && (
                        <button
                          type="button"
                          onClick={() => handlePayBenefit(d)}
                          className="px-4 py-2 rounded-xl gold-btn text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Banknote className="w-4 h-4" />
                          <span>Bayar Manfaat {formatRM(d.benefit_amount)}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Progress Kutipan RM10 */}
                <div className="p-3.5 rounded-xl bg-[#041c1e]/70 border border-[#d4af57]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#b2ccc9]">
                        Kutipan Ahli ({formatRM(d.fee_per_member)}/ahli):{' '}
                        <strong className="text-emerald-300">{d.paid_count} Sudah Bayar</strong> •{' '}
                        <strong className="text-rose-300">{d.unpaid_count} Belum Bayar</strong>
                      </span>
                      <span className="font-bold text-[#fae7b2]">
                        {formatRM(d.collected_amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#b98e35] to-emerald-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('quick-check')}
                      className="px-3 py-1.5 rounded-lg gold-pill-btn text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Semak Ahli</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {user?.role === 'Admin' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(d)}
                        className="p-1.5 rounded-lg bg-rose-950/60 border border-rose-400/30 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                        title="Padam rekod"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Rekod Kematian */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="gold-card rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#fae7b2]">Rekod Kematian Baharu</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#b2ccc9] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Pilih daripada Ahli / Waris Berdaftar (Pilihan)
                </label>
                <select
                  value={form.selectedPerson}
                  onChange={(e) => handleSelectPerson(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                >
                  <option value="">-- Isi Manual / Pilih Ahli atau Waris --</option>
                  {members.map((m) => (
                    <optgroup key={m.id} label={`${m.member_no} - ${m.full_name}`}>
                      <option value={`member:${m.id}`}>[Ahli] {m.full_name} ({m.ic_number})</option>
                      {(m.dependents || []).map((dep) => (
                        <option key={dep.id} value={`dep:${dep.id}`}>
                          [Waris: {dep.relationship}] {dep.full_name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Nama Si Mati *</label>
                  <input
                    type="text"
                    required
                    value={form.deceased_name}
                    onChange={(e) => setForm({ ...form, deceased_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">No. IC Si Mati</label>
                  <input
                    type="text"
                    value={form.deceased_ic}
                    onChange={(e) => setForm({ ...form, deceased_ic: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tarikh Kematian *</label>
                  <input
                    type="date"
                    required
                    value={form.death_date}
                    onChange={(e) => setForm({ ...form, death_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tarikh Pengebumian</label>
                  <input
                    type="date"
                    value={form.burial_date}
                    onChange={(e) => setForm({ ...form, burial_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Nama Waris Penerima</label>
                  <input
                    type="text"
                    value={form.heir_name}
                    onChange={(e) => setForm({ ...form, heir_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">No. Tel Waris</label>
                  <input
                    type="text"
                    value={form.heir_phone}
                    onChange={(e) => setForm({ ...form, heir_phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Kutipan Setiap Ahli (RM)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.fee_per_member}
                    onChange={(e) => setForm({ ...form, fee_per_member: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Manfaat Dibayar (RM)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.benefit_amount}
                    onChange={(e) => setForm({ ...form, benefit_amount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl gold-input text-sm font-bold"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#041c1e]/70 border border-[#d4af57]/20 space-y-2.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.pay_benefit_now}
                    onChange={(e) => setForm({ ...form, pay_benefit_now: e.target.checked })}
                  />
                  <span>Rekod bayaran manfaat RM{form.benefit_amount} kepada waris sekarang juga</span>
                </label>
                <p className="text-[11px] text-[#b2ccc9]">
                  Nota: Bil kutipan RM{form.fee_per_member} akan dijana untuk semua ahli aktif di ruangan Rekod Kutipan (Collection).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Catatan</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                />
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
                  Simpan Rekod Kematian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
