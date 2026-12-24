import React, { useState } from 'react';
import {
  ShieldCheck,
  Users,
  Zap,
  HeartHandshake,
  Building2,
  LogIn,
  UserPlus,
  Smartphone,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch, setToken, isStaticEnvironment } from '../lib/api.js';
import { getCloudSyncUrl, setCloudSyncUrl, pullFromCloud } from '../lib/localStore.js';

export default function AuthPage({ onAuthSuccess }) {
  const [tab, setTab] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showCloudBox, setShowCloudBox] = useState(false);
  const [cloudUrl, setCloudUrl] = useState(getCloudSyncUrl());

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [regForm, setRegForm] = useState({
    org_name: '',
    org_type: 'Badan Khairat Kematian',
    reg_no: '',
    org_phone: '',
    org_address: '',
    deposit_amount: 50,
    death_fee_amount: 10,
    benefit_amount: 1500,
    logo_data: '',
    full_name: '',
    email: '',
    user_phone: '',
    password: '',
  });

  function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setRegForm((prev) => ({ ...prev, logo_data: reader.result }));
    reader.readAsDataURL(file);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
      setToken(data.token);
      onAuthSuccess(data.user, data.org);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/register-org', {
        method: 'POST',
        body: JSON.stringify(regForm),
      });
      setToken(data.token);
      onAuthSuccess(data.user, data.org);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Column: Branding & Concept */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full gold-pill-btn text-xs font-semibold tracking-wider uppercase">
            <HeartHandshake className="w-4 h-4 text-[#fae7b2]" />
            <span>Amanah • Telus • Tersusun • Berkat</span>
          </div>

          <div className="flex flex-col lg:flex-row items-center gap-4">
            <div className="w-16 h-16 rounded-2xl gold-card flex items-center justify-center shrink-0">
              <svg viewBox="0 0 64 64" className="w-10 h-10" fill="none">
                <path
                  d="M32 8C24 14 14 20 14 30V52H50V30C50 20 40 14 32 8Z"
                  stroke="#dfba64"
                  strokeWidth="2.5"
                  fill="rgba(212,175,87,0.12)"
                />
                <path
                  d="M35 16C30 17 27 21 28 26C29 30 33 33 37 32C33 34 27 32 25 27C23 21 27 15 35 16Z"
                  fill="#fae7b2"
                />
                <path d="M26 52V38C26 35 28.5 33 32 33C35.5 33 38 35 38 38V52" stroke="#fae7b2" strokeWidth="2.2" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold gold-gradient-text tracking-tight">
                e-Khairat Kematian
              </h1>
              <p className="text-sm sm:text-base text-[#b2ccc9] mt-1">
                Sistem Pengurusan Ahli, Waris, Kutipan Kematian &amp; Manfaat Waris Berpusat
              </p>
            </div>
          </div>

          {/* Diamond Divider */}
          <div className="flex items-center gap-3 justify-center lg:justify-start">
            <div className="h-px w-20 bg-gradient-to-r from-transparent to-[#d4af57]/60" />
            <div className="w-2.5 h-2.5 rotate-45 bg-[#dfba64]" />
            <div className="h-px w-20 bg-gradient-to-l from-transparent to-[#d4af57]/60" />
          </div>

          {/* 3 Feature Callouts */}
          <div className="space-y-4 text-left">
            <div className="gold-card rounded-2xl p-4 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#d4af57]/15 border border-[#d4af57]/40 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-[#fae7b2]" />
              </div>
              <div>
                <h3 className="font-bold text-[#fae7b2] text-sm sm:text-base">
                  Semakan Pantas Status Bayaran Ahli
                </h3>
                <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
                  Lihat serta-merta senarai ahli yang sudah bayar atau belum bayar RM10 setiap kematian, dan tandai bayaran dengan 1 klik.
                </p>
              </div>
            </div>

            <div className="gold-card rounded-2xl p-4 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <h3 className="font-bold text-[#fae7b2] text-sm sm:text-base">
                  Rekod Deposit RM50, Ahli &amp; Waris Lengkap
                </h3>
                <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
                  Simpan No. IC, No. Telefon ahli &amp; waris/tanggungan, baki deposit RM50, serta rekod bayaran manfaat kematian RM1,500 kepada waris.
                </p>
              </div>
            </div>

            <div className="gold-card rounded-2xl p-4 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-400/35 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-teal-300" />
              </div>
              <div>
                <h3 className="font-bold text-[#fae7b2] text-sm sm:text-base">
                  Akses Semua Peranti &amp; Berbilang Pengendali
                </h3>
                <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
                  Daftar akaun badan khairat anda, tambah AJK pengendali sistem (Bendahari, Setiausaha, AJK Kutipan) dan akses data yang sama dari telefon atau komputer.
                </p>
              </div>
            </div>
          </div>

          {/* 4-column feature strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {[
              { icon: Building2, label: 'Multi-Badan' },
              { icon: ShieldCheck, label: 'Peranan AJK' },
              { icon: CheckCircle2, label: 'Audit Telus' },
              { icon: Printer, label: 'Cetakan A4' },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#041c1e]/70 border border-[#d4af57]/25 text-xs text-[#e9e3d3] font-medium"
              >
                <item.icon className="w-3.5 h-3.5 text-[#dfba64]" />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Auth Card */}
        <div className="lg:col-span-6">
          <div className="gold-card rounded-3xl p-6 sm:p-8">
            {/* Segmented Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#041c1e]/85 border border-[#d4af57]/25 mb-6">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-bold transition ${
                  tab === 'login'
                    ? 'gold-btn'
                    : 'text-[#b2ccc9] hover:text-[#fae7b2]'
                }`}
              >
                <LogIn className="w-4 h-4" />
                <span>Log Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-bold transition ${
                  tab === 'register'
                    ? 'gold-btn'
                    : 'text-[#b2ccc9] hover:text-[#fae7b2]'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>Daftar Badan Khairat</span>
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-950/70 border border-red-400/40 text-red-200 text-xs sm:text-sm">
                {error}
              </div>
            )}

            {tab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-[#fae7b2]">Selamat Kembali</h2>
                  <p className="text-xs text-[#b2ccc9] mt-0.5">
                    Log masuk menggunakan akaun Pentadbir atau AJK pengendali badan khairat anda.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#e9e3d3] mb-1.5">
                    Alamat Emel
                  </label>
                  <input
                    type="email"
                    required
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    placeholder="cth: bendahari@khairat.org"
                    className="w-full px-4 py-2.5 rounded-xl gold-input text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#e9e3d3] mb-1.5">
                    Kata Laluan
                  </label>
                  <input
                    type="password"
                    required
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    placeholder="••••••••"
                    className="w-full px-4 py-2.5 rounded-xl gold-input text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl gold-btn text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? 'Sedang Log Masuk...' : 'Log Masuk ke Sistem'}</span>
                </button>

                <p className="text-center text-xs text-[#b2ccc9] pt-2">
                  Belum ada akaun badan khairat?{' '}
                  <button
                    type="button"
                    onClick={() => setTab('register')}
                    className="text-[#fae7b2] font-semibold underline cursor-pointer"
                  >
                    Daftar Badan Khairat Baharu
                  </button>
                </p>

                {isStaticEnvironment() && (
                  <div className="pt-2 border-t border-[#d4af57]/20">
                    <button
                      type="button"
                      onClick={() => setShowCloudBox((v) => !v)}
                      className="w-full text-center text-[11px] text-[#dfba64] hover:underline cursor-pointer"
                    >
                      {cloudUrl
                        ? '✓ Pangkalan Data Awan Disambung (Klik untuk ubah)'
                        : 'Sambung Pangkalan Data Awan (Untuk Akses Semua Peranti)'}
                    </button>
                    {showCloudBox && (
                      <div className="mt-2 p-3 rounded-xl bg-[#041c1e]/80 border border-[#d4af57]/25 space-y-2">
                        <input
                          type="url"
                          value={cloudUrl}
                          onChange={(e) => setCloudUrl(e.target.value)}
                          placeholder="https://projek-anda-default-rtdb.asia-southeast1.firebasedatabase.app"
                          className="w-full px-3 py-1.5 rounded-lg gold-input text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              setCloudSyncUrl(cloudUrl);
                              if (cloudUrl) await pullFromCloud();
                              setShowCloudBox(false);
                            } catch (err) {
                              setError(err.message);
                            }
                          }}
                          className="w-full py-1.5 rounded-lg gold-pill-btn text-xs font-bold cursor-pointer"
                        >
                          Simpan &amp; Segerak Data Awan
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4 max-h-[72vh] overflow-y-auto pr-1">
                <div>
                  <h2 className="text-xl font-bold text-[#fae7b2]">Daftar Akaun Badan Khairat</h2>
                  <p className="text-xs text-[#b2ccc9] mt-0.5">
                    Selepas mendaftar, anda boleh menambah AJK/ahli lain untuk mengendalikan sistem.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#041c1e]/60 border border-[#d4af57]/20 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#dfba64]">
                    1. Maklumat Badan Khairat
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold mb-1">Nama Badan Khairat / Surau / Masjid *</label>
                      <input
                        type="text"
                        required
                        value={regForm.org_name}
                        onChange={(e) => setRegForm({ ...regForm, org_name: e.target.value })}
                        placeholder="cth: Badan Khairat Kematian Taman Harmoni"
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Jenis Badan</label>
                      <select
                        value={regForm.org_type}
                        onChange={(e) => setRegForm({ ...regForm, org_type: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      >
                        <option value="Badan Khairat Kematian">Badan Khairat Kematian</option>
                        <option value="Khairat Masjid">Khairat Masjid</option>
                        <option value="Khairat Surau">Khairat Surau</option>
                        <option value="Persatuan Penduduk">Persatuan Penduduk</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">No. Telefon Badan</label>
                      <input
                        type="text"
                        value={regForm.org_phone}
                        onChange={(e) => setRegForm({ ...regForm, org_phone: e.target.value })}
                        placeholder="012-3456789"
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold mb-1">Alamat</label>
                      <input
                        type="text"
                        value={regForm.org_address}
                        onChange={(e) => setRegForm({ ...regForm, org_address: e.target.value })}
                        placeholder="Alamat penuh surau / masjid / pejabat"
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-3">
                      {regForm.logo_data && (
                        <img
                          src={regForm.logo_data}
                          alt="Pratonton Logo"
                          className="w-11 h-11 rounded-xl object-contain bg-white p-1 border border-[#d4af57]/50 shrink-0"
                        />
                      )}
                      <div className="flex-1">
                        <label className="block text-xs font-semibold mb-1">
                          Logo Badan Khairat (Pilihan — untuk Dashboard &amp; Resit)
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="text-xs text-[#b2ccc9] w-full"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">Deposit Daftar (RM)</label>
                      <input
                        type="number"
                        min="0"
                        value={regForm.deposit_amount}
                        onChange={(e) => setRegForm({ ...regForm, deposit_amount: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg gold-input text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">Yuran/Kematian (RM)</label>
                      <input
                        type="number"
                        min="0"
                        value={regForm.death_fee_amount}
                        onChange={(e) => setRegForm({ ...regForm, death_fee_amount: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg gold-input text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#b2ccc9] mb-1">Manfaat Waris (RM)</label>
                      <input
                        type="number"
                        min="0"
                        value={regForm.benefit_amount}
                        onChange={(e) => setRegForm({ ...regForm, benefit_amount: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg gold-input text-sm font-bold"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#041c1e]/60 border border-[#d4af57]/20 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#dfba64]">
                    2. Akaun Pentadbir Pertama (Admin)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Nama Penuh *</label>
                      <input
                        type="text"
                        required
                        value={regForm.full_name}
                        onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                        placeholder="Nama Pengerusi / Admin"
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">No. Telefon</label>
                      <input
                        type="text"
                        value={regForm.user_phone}
                        onChange={(e) => setRegForm({ ...regForm, user_phone: e.target.value })}
                        placeholder="013-9876543"
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Emel Log Masuk *</label>
                      <input
                        type="email"
                        required
                        value={regForm.email}
                        onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                        placeholder="admin@khairat.org"
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Kata Laluan (min. 6) *</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={regForm.password}
                        onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 rounded-xl gold-input text-sm"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl gold-btn text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{loading ? 'Mendaftarkan Badan...' : 'Daftar Badan Khairat & Masuk'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
