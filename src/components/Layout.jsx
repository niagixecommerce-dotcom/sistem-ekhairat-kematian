import React, { useState } from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  Users,
  HeartCrack,
  Receipt,
  Printer,
  Settings,
  LogOut,
  Plus,
  Menu,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'quick-check', label: 'Rekod Kutipan & Resit', icon: CheckSquare },
  { id: 'members', label: 'Ahli & Waris', icon: Users },
  { id: 'deaths', label: 'Rekod Kematian', icon: HeartCrack },
  { id: 'transactions', label: 'Kewangan & Lejar', icon: Receipt },
  { id: 'reports', label: 'Laporan & Cetak A4', icon: Printer },
  { id: 'settings', label: 'Tetapan & Pengendali', icon: Settings },
];

export default function Layout({
  user,
  org,
  activePage,
  onNavigate,
  onLogout,
  onQuickAddMember,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Org Header */}
      <div className="p-5 border-b border-[#d4af57]/20">
        <div className="flex items-center gap-3">
          {org?.logo_data ? (
            <img
              src={org.logo_data}
              alt="Logo"
              className="w-11 h-11 rounded-xl object-cover border border-[#d4af57]/40 bg-white"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-[#d4af57]/15 border border-[#d4af57]/40 flex items-center justify-center shrink-0">
              <span className="text-lg font-extrabold gold-gradient-text">
                {(org?.name || 'K')[0].toUpperCase()}
              </span>
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#fae7b2] truncate">{org?.name}</h2>
            <p className="text-[11px] text-[#b2ccc9] truncate">{org?.type}</p>
          </div>
        </div>

        {['Admin', 'Bendahari', 'AJK Kutipan'].includes(user?.role) && (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onQuickAddMember();
            }}
            className="mt-4 w-full py-2.5 px-3 rounded-xl gold-btn text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Daftar Ahli Baharu</span>
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#d4af57]/20 text-[#fae7b2] border border-[#d4af57]/45 shadow-sm'
                  : 'text-[#b2ccc9] hover:text-[#f5f1e6] hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#dfba64]' : 'text-[#789a98]'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="p-4 border-t border-[#d4af57]/20 bg-[#041c1e]/60">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#f5f1e6] truncate">{user?.full_name}</p>
            <p className="text-[11px] text-[#dfba64] font-semibold">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Log Keluar"
            className="p-2 rounded-lg gold-pill-btn cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Mobile Top Bar */}
      <header className="no-print lg:hidden flex items-center justify-between px-4 py-3 bg-[#062628]/95 border-b border-[#d4af57]/25 sticky top-0 z-30 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg gold-pill-btn"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm text-[#fae7b2] truncate">{org?.name}</span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('quick-check')}
          className="px-3 py-1.5 rounded-lg gold-btn text-xs"
        >
          Semak Bayaran
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#062628] border-r border-[#d4af57]/30 h-full z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-[#b2ccc9] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 bg-[#062628]/90 border-r border-[#d4af57]/25 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
