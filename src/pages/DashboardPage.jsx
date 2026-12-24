import React, { useEffect, useState } from 'react';
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Users,
  AlertTriangle,
  HeartCrack,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { formatRM, formatDate } from '../lib/format.js';

export default function DashboardPage({ org, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/dashboard')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-[#b2ccc9]">Memuatkan papan pemuka...</div>;
  }

  const maxBar = Math.max(
    100,
    ...(data?.monthly || []).map((m) => Math.max(m.masuk, m.keluar))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {org?.logo_data && (
            <img
              src={org.logo_data}
              alt="Logo Badan"
              className="w-14 h-14 rounded-2xl object-contain bg-white p-1.5 border border-[#d4af57]/50 shadow-md shrink-0"
            />
          )}
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold gold-gradient-text">
              Papan Pemuka Khairat
            </h1>
            <p className="text-xs sm:text-sm text-[#b2ccc9] mt-0.5">
              Ringkasan dana semasa, kutipan RM{org?.death_fee_amount ?? 10}/kematian &amp; status ahli {org?.name}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('quick-check')}
            className="px-4 py-2 rounded-xl gold-pill-btn text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Semak Bayaran Ahli</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('deaths')}
            className="px-4 py-2 rounded-xl gold-btn text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <HeartCrack className="w-4 h-4" />
            <span>Rekod Kematian</span>
          </button>
        </div>
      </div>

      {/* 4 Semantic KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="kpi-amber rounded-2xl p-5 shadow-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-amber-100/80 uppercase tracking-wider">
                Baki Dana Khairat
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
                {formatRM(data?.totalBalance)}
              </p>
              <p className="text-xs text-amber-100/80 mt-2">
                Deposit Ahli: {formatRM(data?.memberStats?.total_deposits)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/15">
              <Wallet className="w-5 h-5 text-amber-100" />
            </div>
          </div>
        </div>

        <div className="kpi-emerald rounded-2xl p-5 shadow-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-emerald-100/80 uppercase tracking-wider">
                Jumlah Kutipan Masuk
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
                {formatRM(data?.totalMasuk)}
              </p>
              <p className="text-xs text-emerald-100/80 mt-2">
                {data?.masukCount || 0} transaksi direkodkan
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/15">
              <ArrowDownCircle className="w-5 h-5 text-emerald-200" />
            </div>
          </div>
        </div>

        <div className="kpi-ruby rounded-2xl p-5 shadow-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-rose-100/80 uppercase tracking-wider">
                Manfaat &amp; Keluar
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
                {formatRM(data?.totalKeluar)}
              </p>
              <p className="text-xs text-rose-100/80 mt-2">
                {data?.deathStats?.total_deaths || 0} kes kematian direkod
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/15">
              <ArrowUpCircle className="w-5 h-5 text-rose-200" />
            </div>
          </div>
        </div>

        <div className="kpi-teal rounded-2xl p-5 shadow-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-teal-100/80 uppercase tracking-wider">
                Ahli Aktif &amp; Tunggakan
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
                {data?.memberStats?.active_count || 0} Ahli
              </p>
              <p className="text-xs text-teal-100/90 mt-2">
                Tunggakan: {data?.unpaidStats?.unpaid_members || 0} ahli ({formatRM(data?.unpaidStats?.unpaid_amount)})
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/15">
              <Users className="w-5 h-5 text-teal-200" />
            </div>
          </div>
        </div>
      </div>

      {/* Unpaid Alert Banner */}
      {(data?.unpaidStats?.unpaid_count || 0) > 0 && (
        <div className="gold-card rounded-2xl p-4 border-amber-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400/40 shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#fae7b2]">
                Terdapat {data.unpaidStats.unpaid_count} bil kutipan kematian belum dibayar ({formatRM(data.unpaidStats.unpaid_amount)})
              </p>
              <p className="text-xs text-[#b2ccc9]">
                Klik Semakan Pantas untuk melihat senarai ahli yang belum bayar dan tandakan bayaran dalam 1 klik.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('quick-check')}
            className="px-4 py-2 rounded-xl gold-btn text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>Buka Semakan Pantas</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Charts & Recent Deaths */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Bar Chart */}
        <div className="lg:col-span-7 gold-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#fae7b2]">
                Aliran Masuk &amp; Keluar Bulanan
              </h3>
              <p className="text-xs text-[#b2ccc9]">Perbandingan kutipan dan bayaran manfaat</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-emerald-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> Masuk
              </span>
              <span className="flex items-center gap-1.5 text-[#dfba64]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#dfba64]" /> Keluar
              </span>
            </div>
          </div>

          {(!data?.monthly || data.monthly.length === 0) ? (
            <div className="h-52 flex items-center justify-center text-xs text-[#789a98]">
              Belum ada rekod transaksi bulanan. Daftar ahli atau rekod kematian untuk mula melihat graf.
            </div>
          ) : (
            <div className="h-56 flex items-end gap-3 pt-6 overflow-x-auto pb-2">
              {data.monthly.map((m) => {
                const hMasuk = Math.max(4, Math.round((m.masuk / maxBar) * 160));
                const hKeluar = Math.max(4, Math.round((m.keluar / maxBar) * 160));
                return (
                  <div key={m.month} className="flex-1 min-w-[52px] flex flex-col items-center gap-2">
                    <div className="flex items-end gap-1.5 h-44">
                      <div
                        title={`Masuk: ${formatRM(m.masuk)}`}
                        style={{ height: `${hMasuk}px` }}
                        className="w-4 sm:w-5 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all"
                      />
                      <div
                        title={`Keluar: ${formatRM(m.keluar)}`}
                        style={{ height: `${hKeluar}px` }}
                        className="w-4 sm:w-5 rounded-t-md bg-gradient-to-t from-[#9e7424] to-[#fae7b2] transition-all"
                      />
                    </div>
                    <span className="text-[11px] text-[#b2ccc9] font-medium">{m.month}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Death Cases */}
        <div className="lg:col-span-5 gold-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#fae7b2]">Kes Kematian Terkini</h3>
            <button
              type="button"
              onClick={() => onNavigate('deaths')}
              className="text-xs text-[#dfba64] hover:underline font-semibold cursor-pointer"
            >
              Lihat Semua →
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {(!data?.recentDeaths || data.recentDeaths.length === 0) ? (
              <div className="h-44 flex items-center justify-center text-xs text-[#789a98] text-center">
                Tiada rekod kematian setakat ini.
              </div>
            ) : (
              data.recentDeaths.map((d) => {
                const pct = d.total_billed > 0 ? Math.round((d.paid_count / d.total_billed) * 100) : 0;
                return (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-[#041c1e]/70 border border-[#d4af57]/20 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#f5f1e6] truncate">
                          {d.deceased_name}
                        </p>
                        <p className="text-[11px] text-[#b2ccc9]">
                          {d.case_no} • {formatDate(d.death_date)}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          d.benefit_paid
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                        }`}
                      >
                        {d.benefit_paid ? `Manfaat ${formatRM(d.benefit_amount)}` : 'Manfaat Belum Dibayar'}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-[#b2ccc9] mb-1">
                        <span>Kutipan Ahli ({d.paid_count}/{d.total_billed})</span>
                        <span className="font-bold text-[#fae7b2]">{formatRM(d.collected_amount)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#b98e35] to-emerald-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
