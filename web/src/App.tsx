import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CalendarDays,
  Eye,
  EyeOff,
  Home,
  PiggyBank,
  Settings,
  Shield,
  Wallet,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AlarmPopupModal } from './components/AlarmPopupModal';
import { AuthGate } from './components/AuthGate';
import { CalendarTasksView } from './components/CalendarTasksView';
import { FinanceView } from './components/FinanceView';
import { InvestmentView } from './components/InvestmentView';
import { SettingsView } from './components/SettingsView';
import { TodayView } from './components/TodayView';
import { useStore } from './context/StoreContext';
import type { NavTab } from './types/models';

const BASE_NAV_ITEMS: Array<{ id: NavTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'today', label: 'Hari Ini', shortLabel: 'Hari Ini', icon: Home },
  { id: 'calendar', label: 'Kalender & Tugas', shortLabel: 'Kalender', icon: CalendarDays },
  { id: 'finance', label: 'Keuangan & Dompet', shortLabel: 'Dompet', icon: Wallet },
  { id: 'invest', label: 'Investasi', shortLabel: 'Investasi', icon: PiggyBank },
  { id: 'settings', label: 'Pengaturan & APK', shortLabel: 'Menu', icon: Settings },
];

export const App: React.FC = () => {
  const { mode, needsAuth, profile, loading, privacyMode, togglePrivacyMode, signOut } = useStore();
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (window.location.pathname === '/download') return 'settings';
    return 'today';
  });

  const navItems = useMemo(() => {
    if (profile?.role !== 'admin') return BASE_NAV_ITEMS;
    return [
      ...BASE_NAV_ITEMS.slice(0, 4),
      { id: 'admin' as NavTab, label: 'Admin Pengguna', shortLabel: 'Admin', icon: Shield },
      BASE_NAV_ITEMS[4],
    ];
  }, [profile?.role]);

  useEffect(() => {
    if (window.location.pathname === '/download') {
      setActiveTab('settings');
    }
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA]">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <img src="/icon.svg" alt="KalaKas" className="h-8 w-8 animate-pulse rounded-lg" />
          Memuat KalaKas...
        </div>
      </div>
    );
  }

  // Jika Supabase aktif dan belum login (kecuali pengguna memilih Mode Lokal)
  if (needsAuth) {
    return <AuthGate />;
  }

  // Blokir akses jika akun dinonaktifkan oleh Admin
  if (profile?.is_suspended) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] p-4">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Ban className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900">Akun dinonaktifkan</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Akses akunmu saat ini sedang dibekukan oleh Admin KalaKas. Hubungi admin untuk mengaktifkan kembali.
          </p>
          <button
            onClick={signOut}
            className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827]">
      {/* Sidebar Desktop (>= 1024px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-[#E4E7EC] bg-white lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <img src="/icon.svg" alt="KalaKas" className="h-9 w-9 rounded-xl" />
          <div>
            <p className="text-base font-extrabold tracking-tight text-slate-900">KalaKas</p>
            <p className="text-[11px] font-medium text-slate-500">
              {mode === 'supabase' ? 'Cloud Sync Aktif' : 'Mode Lokal (Demo)'}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-[#E7F3EE] text-[#143D32]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#143D32]' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E4E7EC] p-4">
          <button
            onClick={togglePrivacyMode}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F7F8FA] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-2">
              {privacyMode ? <EyeOff className="h-4 w-4 text-[#143D32]" /> : <Eye className="h-4 w-4" />}
              Sembunyikan saldo
            </span>
            <span className={privacyMode ? 'text-[#143D32]' : 'text-slate-400'}>
              {privacyMode ? 'Ya' : 'Tidak'}
            </span>
          </button>
        </div>
      </aside>

      {/* Header Mobile (< 1024px) */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E4E7EC] bg-white/95 px-4 py-3 backdrop-blur-xs lg:hidden">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="KalaKas" className="h-8 w-8 rounded-lg" />
          <div>
            <p className="text-sm font-extrabold leading-none text-slate-900">KalaKas</p>
            <p className="mt-0.5 text-[10px] font-medium text-slate-500">
              {mode === 'supabase' ? 'Cloud Sync' : 'Mode Lokal'}
            </p>
          </div>
        </div>
        <button
          onClick={togglePrivacyMode}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          aria-label="Toggle mode privasi saldo"
        >
          {privacyMode ? <EyeOff className="h-4 w-4 text-[#143D32]" /> : <Eye className="h-4 w-4" />}
          {privacyMode ? 'Disamarkan' : 'Saldo'}
        </button>
      </header>

      {/* Area Konten Utama */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:pl-68 lg:pr-8 lg:pb-10 lg:pt-8">
        {activeTab === 'today' && <TodayView onNavigate={setActiveTab} />}
        {activeTab === 'calendar' && <CalendarTasksView />}
        {activeTab === 'finance' && <FinanceView />}
        {activeTab === 'invest' && <InvestmentView />}
        {activeTab === 'admin' && profile?.role === 'admin' && <AdminView />}
        {activeTab === 'settings' && <SettingsView />}
      </main>

      {/* Bottom Tab Bar Mobile & Android */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E4E7EC] bg-white/95 backdrop-blur-xs lg:hidden">
        <div className={`grid px-1 pt-1.5 ${navItems.length === 6 ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? 'text-[#143D32]' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal Pop-up Alarm Anti-Lupa Global */}
      <AlarmPopupModal />
    </div>
  );
};
export default App;
