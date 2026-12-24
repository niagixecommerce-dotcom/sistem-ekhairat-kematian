import React, { useEffect, useState } from 'react';
import { Building2, Users, Download, Upload, Cloud, UserPlus, Trash2, Check } from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import {
  getCloudSyncUrl,
  setCloudSyncUrl,
  pullFromCloud,
  pushToCloud,
  importJsonBackup,
} from '../lib/localStore.js';

export default function SettingsPage({ user, org, onOrgUpdated }) {
  const [tab, setTab] = useState('profile');
  const [msg, setMsg] = useState('');
  const [profile, setProfile] = useState({
    name: org?.name || '',
    type: org?.type || 'Badan Khairat Kematian',
    reg_no: org?.reg_no || '',
    phone: org?.phone || '',
    address: org?.address || '',
    deposit_amount: org?.deposit_amount ?? 50,
    death_fee_amount: org?.death_fee_amount ?? 10,
    benefit_amount: org?.benefit_amount ?? 1500,
    chairman_name: org?.chairman_name || '',
    treasurer_name: org?.treasurer_name || '',
    auditor_name: org?.auditor_name || '',
    logo_data: org?.logo_data || '',
  });

  const [staff, setStaff] = useState([]);
  const [cloudUrl, setCloudUrl] = useState(getCloudSyncUrl());
  const [newStaff, setNewStaff] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    role: 'Bendahari',
  });

  const isAdmin = user?.role === 'Admin';

  async function loadStaff() {
    try {
      const list = await apiFetch('/org/users');
      setStaff(list);
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    loadStaff();
  }, []);

  function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setProfile((p) => ({ ...p, logo_data: reader.result }));
    reader.readAsDataURL(file);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setMsg('');
    try {
      const updated = await apiFetch('/org/settings', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });
      onOrgUpdated(updated);
      setMsg('Tetapan badan khairat berjaya disimpan.');
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/org/users', {
        method: 'POST',
        body: JSON.stringify(newStaff),
      });
      setNewStaff({ full_name: '', email: '', phone: '', password: '', role: 'Bendahari' });
      setMsg('Pengendali sistem baharu berjaya didaftarkan.');
      await loadStaff();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleToggleActive(u) {
    try {
      await apiFetch(`/org/users/${u.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      await loadStaff();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleDeleteStaff(u) {
    if (!confirm(`Padam akaun pengendali ${u.full_name}?`)) return;
    try {
      await apiFetch(`/org/users/${u.id}`, { method: 'DELETE' });
      await loadStaff();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleExportJson() {
    try {
      const data = await apiFetch('/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-khairat-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold gold-gradient-text">
          Tetapan Badan &amp; Pengendali Sistem
        </h1>
        <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
          Urus profil badan khairat, kadar lalai (RM50/RM10/RM1,500), serta pendaftaran ahli/AJK yang mengendalikan sistem.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'profile', label: 'Profil & Kadar Bayaran', icon: Building2 },
          { id: 'staff', label: 'Pengendali Sistem (AJK)', icon: Users },
          { id: 'backup', label: 'Sandaran Data', icon: Download },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setMsg('');
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer ${
                tab === t.id ? 'gold-btn' : 'gold-pill-btn'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-400/40 text-emerald-200 text-xs flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{msg}</span>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="gold-card rounded-2xl p-6 space-y-5 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Nama Badan Khairat *</label>
              <input
                type="text"
                required
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">No. Pendaftaran</label>
              <input
                type="text"
                value={profile.reg_no}
                onChange={(e) => setProfile({ ...profile, reg_no: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">No. Telefon Rasmi</label>
              <input
                type="text"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Alamat</label>
              <input
                type="text"
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#041c1e]/70 border border-[#d4af57]/20 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#dfba64] mb-1">Deposit Daftar (RM)</label>
              <input
                type="number"
                value={profile.deposit_amount}
                onChange={(e) => setProfile({ ...profile, deposit_amount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#dfba64] mb-1">Yuran Kematian (RM)</label>
              <input
                type="number"
                value={profile.death_fee_amount}
                onChange={(e) => setProfile({ ...profile, death_fee_amount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#dfba64] mb-1">Manfaat Kematian (RM)</label>
              <input
                type="number"
                value={profile.benefit_amount}
                onChange={(e) => setProfile({ ...profile, benefit_amount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Nama Pengerusi</label>
              <input
                type="text"
                value={profile.chairman_name}
                onChange={(e) => setProfile({ ...profile, chairman_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Nama Bendahari</label>
              <input
                type="text"
                value={profile.treasurer_name}
                onChange={(e) => setProfile({ ...profile, treasurer_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Nama Pemeriksa Kira-kira</label>
              <input
                type="text"
                value={profile.auditor_name}
                onChange={(e) => setProfile({ ...profile, auditor_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl gold-input text-sm"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#041c1e]/70 border border-[#d4af57]/20 flex flex-col sm:flex-row sm:items-center gap-4">
            {profile.logo_data ? (
              <img
                src={profile.logo_data}
                alt="Logo Badan"
                className="w-16 h-16 rounded-xl object-contain bg-white p-1.5 border border-[#d4af57]/50 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-[#d4af57]/15 border border-[#d4af57]/40 flex items-center justify-center shrink-0 text-xl font-extrabold gold-gradient-text">
                {(profile.name || 'K')[0].toUpperCase()}
              </div>
            )}
            <div className="flex-1 space-y-1.5">
              <label className="block text-xs font-semibold text-[#fae7b2]">
                Logo Badan Khairat (Pilihan — Dipaparkan di Dashboard, Resit &amp; Laporan A4)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="text-xs text-[#b2ccc9]" />
                {profile.logo_data && (
                  <button
                    type="button"
                    onClick={() => setProfile((p) => ({ ...p, logo_data: '' }))}
                    className="px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-400/30 text-rose-300 text-xs cursor-pointer"
                  >
                    Buang Logo
                  </button>
                )}
              </div>
            </div>
          </div>

          {['Admin', 'Bendahari'].includes(user?.role) && (
            <button type="submit" className="px-5 py-2.5 rounded-xl gold-btn text-xs cursor-pointer">
              Simpan Tetapan
            </button>
          )}
        </form>
      )}

      {tab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Register New Operator */}
          {isAdmin && (
            <form onSubmit={handleAddStaff} className="lg:col-span-5 gold-card rounded-2xl p-5 space-y-3 h-fit">
              <h3 className="text-base font-bold text-[#fae7b2] flex items-center gap-2">
                <UserPlus className="w-4 h-4" />
                <span>Daftar Pengendali Sistem Baharu</span>
              </h3>
              <p className="text-xs text-[#b2ccc9]">
                Tambah ahli AJK yang dibenarkan log masuk untuk mengurus ahli, kutipan atau laporan.
              </p>
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Penuh *</label>
                <input
                  type="text"
                  required
                  value={newStaff.full_name}
                  onChange={(e) => setNewStaff({ ...newStaff, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Emel Log Masuk *</label>
                <input
                  type="email"
                  required
                  value={newStaff.email}
                  onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">No. Telefon</label>
                <input
                  type="text"
                  value={newStaff.phone}
                  onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Peranan Sistem *</label>
                <select
                  value={newStaff.role}
                  onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                >
                  <option value="Admin">Admin (Akses Penuh)</option>
                  <option value="Bendahari">Bendahari (Ahli, Kematian &amp; Kewangan)</option>
                  <option value="AJK Kutipan">AJK Kutipan (Daftar Ahli &amp; Semakan Bayaran)</option>
                  <option value="Pemeriksa">Pemeriksa (Lihat &amp; Cetak Laporan Sahaja)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Kata Laluan (min. 6) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newStaff.password}
                  onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl gold-btn text-xs cursor-pointer">
                Daftar Pengendali
              </button>
            </form>
          )}

          {/* Staff List */}
          <div className={`${isAdmin ? 'lg:col-span-7' : 'lg:col-span-12'} gold-card rounded-2xl p-5 space-y-3`}>
            <h3 className="text-base font-bold text-[#fae7b2]">Senarai Pengendali Berdaftar ({staff.length})</h3>
            <div className="space-y-2.5">
              {staff.map((u) => (
                <div
                  key={u.id}
                  className="p-3.5 rounded-xl bg-[#041c1e]/70 border border-[#d4af57]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-[#f5f1e6]">{u.full_name}</p>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#d4af57]/20 text-[#fae7b2] font-bold">
                        {u.role}
                      </span>
                      {!u.is_active && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
                          Nyahaktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#b2ccc9]">{u.email} {u.phone ? `• ${u.phone}` : ''}</p>
                  </div>
                  {isAdmin && u.id !== user.id && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className="px-2.5 py-1 rounded-lg gold-pill-btn text-xs cursor-pointer"
                      >
                        {u.is_active ? 'Nyahaktif' : 'Aktifkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteStaff(u)}
                        className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="gold-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#fae7b2] flex items-center gap-2">
              <Cloud className="w-4 h-4" />
              <span>Segerak Awan / Akses Semua Peranti (Pilihan)</span>
            </h3>
            <p className="text-xs text-[#b2ccc9]">
              Jika anda membuka fail <code>index.html</code> terus atau hos di GitHub Pages, masukkan URL{' '}
              <strong>Firebase Realtime Database</strong> percuma di sini supaya semua telefon &amp; komputer berkongsi data yang sama secara masa nyata.
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">URL Firebase Realtime Database</label>
              <input
                type="url"
                value={cloudUrl}
                onChange={(e) => setCloudUrl(e.target.value)}
                placeholder="https://nama-projek-default-rtdb.asia-southeast1.firebasedatabase.app"
                className="w-full px-3 py-2 rounded-xl gold-input text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  setCloudSyncUrl(cloudUrl);
                  setMsg('URL Segerak Awan disimpan.');
                }}
                className="px-4 py-2 rounded-xl gold-btn text-xs cursor-pointer"
              >
                Simpan URL
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    setCloudSyncUrl(cloudUrl);
                    await pushToCloud();
                    setMsg('Data berjaya dimuat naik ke awan.');
                  } catch (e) {
                    alert(e.message);
                  }
                }}
                className="px-4 py-2 rounded-xl gold-pill-btn text-xs cursor-pointer"
              >
                Muat Naik ke Awan
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    setCloudSyncUrl(cloudUrl);
                    await pullFromCloud();
                    setMsg('Data berjaya dimuat turun dari awan. Muat semula halaman jika perlu.');
                  } catch (e) {
                    alert(e.message);
                  }
                }}
                className="px-4 py-2 rounded-xl gold-pill-btn text-xs cursor-pointer"
              >
                Tarik Data dari Awan
              </button>
            </div>
          </div>

          <div className="gold-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#fae7b2]">Sandaran &amp; Pulihkan Data (JSON)</h3>
            <p className="text-xs text-[#b2ccc9]">
              Muat turun salinan lengkap semua data ahli, waris, rekod kematian, status bayaran, dan lejar kewangan dalam format JSON.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="px-5 py-2.5 rounded-xl gold-btn text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Muat Turun Sandaran JSON</span>
              </button>

              <label className="px-5 py-2.5 rounded-xl gold-pill-btn text-xs inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Import Sandaran JSON</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      try {
                        importJsonBackup(JSON.parse(reader.result));
                        setMsg('Sandaran JSON berjaya diimport! Sila muat semula halaman.');
                      } catch (err) {
                        alert(err.message);
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
