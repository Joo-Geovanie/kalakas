import { App as NativeApp } from '@capacitor/app';
import { isNativeAndroid } from './lib/notifications';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CalendarDays,
  Dumbbell,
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
import { WorkoutHabitView } from './components/WorkoutHabitView';
import { Btn, Chip, Mascot } from './components/ui';
import { useStore } from './context/StoreContext';
import type { NavTab } from './types/models';

interface NavMeta {
  id: NavTab;
  label: string;
  shortLabel: string;
  dotColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const BASE_NAV_ITEMS: NavMeta[] = [
  { id: 'today', label: 'Meja Hari Ini', shortLabel: 'Hari Ini', dotColor: '#E0301E', icon: Home },
  { id: 'calendar', label: 'Kalender Sobek', shortLabel: 'Kalender', dotColor: '#2346D8', icon: CalendarDays },
  { id: 'finance', label: 'Buku Kas & Dompet', shortLabel: 'Dompet', dotColor: '#FFC21A', icon: Wallet },
  { id: 'invest', label: 'Kebun Investasi', shortLabel: 'Investasi', dotColor: '#1E9E5A', icon: PiggyBank },
  { id: 'workout', label: 'Gerak & Habit', shortLabel: 'Olahraga', dotColor: '#7CC242', icon: Dumbbell },
  { id: 'settings', label: 'Setelan & APK', shortLabel: 'Setelan', dotColor: '#16161D', icon: Settings },
];

export const App: React.FC = () => {
  const {
    mode,
    needsAuth,
    profile,
    tasks,
    loading,
    privacyMode,
    togglePrivacyMode,
    signOut,
  } = useStore();

  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (window.location.pathname === '/download') return 'settings';
    return 'today';
  });

  const navItems = useMemo<NavMeta[]>(() => {
    if (profile?.role !== 'admin') return BASE_NAV_ITEMS;
    return [
      ...BASE_NAV_ITEMS.slice(0, 5),
      {
        id: 'admin',
        label: 'Pos Admin',
        shortLabel: 'Admin',
        dotColor: '#2346D8',
        icon: Shield,
      },
      BASE_NAV_ITEMS[5],
    ];
  }, [profile?.role]);

  useEffect(() => {
    if (!isNativeAndroid) return;
    let active = true;
    const navigate = (url?: string) => {
      const tab = /^kalakas:\/\/quick\/(today|finance|workout|calendar)$/.exec(url ?? '')?.[1];
      if (active && tab) setActiveTab(tab as NavTab);
    };
    const listener = NativeApp.addListener('appUrlOpen', event => navigate(event.url));
    void NativeApp.getLaunchUrl().then(event => navigate(event?.url));
    return () => { active = false; void listener.then(handle => handle.remove()); };
  }, []);

  const pendingCount = useMemo(
    () => tasks.filter((t) => t.status === 'todo').length,
    [tasks]
  );

  useEffect(() => {
    if (window.location.pathname === '/download') {
      setActiveTab('settings');
    }
    const onQuickAction = (e: Event) => {
      const detail = (e as CustomEvent<NavTab>).detail;
      if (detail) setActiveTab(detail);
    };
    window.addEventListener('kalakas:quick-action', onQuickAction);
    return () => window.removeEventListener('kalakas:quick-action', onQuickAction);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-4">
        <Mascot pose="hello" className="h-28 w-28 animate-bounce" />
        <div className="kk-card px-5 py-2.5 font-display text-2xl font-900">
          Menyiapkan meja KalaKas...
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return <AuthGate />;
  }

  if (profile?.is_suspended) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="kk-card w-full max-w-md bg-white p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-ink bg-merah text-white">
            <Ban className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-900">Akun sedang dibekukan</h1>
          <p className="mt-2 text-sm font-medium text-abu">
            Hubungi admin untuk mengaktifkan kembali akunmu.
          </p>
          <Btn variant="ink" onClick={signOut} className="mt-5 w-full">
            Keluar dari akun
          </Btn>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-ink">
      {/* Sidebar Desktop: Papan Dinding & Buku Indeks */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r-2 border-ink bg-white lg:flex">
        {/* Kepala Brand */}
        <div className="border-b-2 border-ink bg-kuning px-4 py-4">
          <div className="flex items-center gap-3">
            <Mascot pose="head" className="h-12 w-12 shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-3xl font-900 leading-none tracking-wide">
                KALAKAS
              </p>
              <div className="mt-1">
                <Chip tone={mode === 'supabase' ? 'lime' : 'paper'}>
                  {mode === 'supabase' ? 'Sync Cloud Aktif' : 'Mode Demo Lokal'}
                </Chip>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Indeks */}
        <nav className="flex-1 space-y-2 overflow-y-auto px-3.5 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-extrabold transition ${
                  active
                    ? 'translate-x-0.5 border-ink bg-kuning text-ink shadow-[3px_3px_0_#16161D]'
                    : 'border-transparent text-ink/75 hover:border-ink/30 hover:bg-wall hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-ink text-white"
                    style={{ backgroundColor: item.dotColor }}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${item.dotColor === '#FFC21A' || item.dotColor === '#7CC242' ? 'text-ink' : 'text-white'}`}
                    />
                  </span>
                  <span>{item.label}</span>
                </span>
                {item.id === 'calendar' && pendingCount > 0 && (
                  <span className="rounded-full border-[1.5px] border-ink bg-merah px-2 py-0.5 text-[11px] font-extrabold text-white">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Pojok Cika + Sakelar Cepat */}
        <div className="border-t-2 border-ink bg-wall p-3.5">
          <div className="kk-flat relative flex items-center gap-2.5 bg-white p-2.5">
            <Mascot
              pose={pendingCount > 0 ? 'write' : 'chill'}
              className="h-14 w-14 shrink-0"
            />
            <p className="text-xs font-bold leading-snug text-ink">
              {pendingCount > 0
                ? `Cika catat masih ada ${pendingCount} agenda belum dicentang!`
                : 'Semua agenda beres, Cika santai ngopi dulu!'}
            </p>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <Btn
              size="sm"
              variant={privacyMode ? 'ink' : 'paper'}
              onClick={togglePrivacyMode}
              icon={privacyMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            >
              {privacyMode ? 'Tertutup' : 'Saldo'}
            </Btn>
          </div>
        </div>
      </aside>

      {/* Header Mobile & Android */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-ink bg-kuning px-3.5 py-2.5 lg:hidden">
        <div className="flex items-center gap-2">
          <Mascot pose="head" className="h-10 w-10" />
          <div>
            <p className="font-display text-2xl font-900 leading-none">KALAKAS</p>
            <p className="text-[10px] font-extrabold text-ink/75">
              {mode === 'supabase' ? 'Cloud Aktif' : 'Demo Lokal'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Btn
            size="sm"
            variant={privacyMode ? 'ink' : 'paper'}
            onClick={togglePrivacyMode}
            icon={privacyMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            aria-label="Sembunyikan atau tampilkan nominal"
          >
            {privacyMode ? 'Blur' : 'Rp'}
          </Btn>
        </div>
      </header>

      {/* Area Konten Utama */}
      <main className="mx-auto max-w-6xl px-3.5 pb-28 pt-5 sm:px-6 lg:pl-72 lg:pr-8 lg:pb-12 lg:pt-7">
        {activeTab === 'today' && <TodayView onNavigate={setActiveTab} />}
        {activeTab === 'calendar' && <CalendarTasksView />}
        {activeTab === 'finance' && <FinanceView />}
        {activeTab === 'invest' && <InvestmentView />}
        {activeTab === 'workout' && <WorkoutHabitView />}
        {activeTab === 'admin' && profile?.role === 'admin' && <AdminView />}
        {activeTab === 'settings' && <SettingsView />}
      </main>

      {/* Bottom Dock Mobile & Android */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-white lg:hidden">
        <div className="flex items-stretch justify-between gap-1 overflow-x-auto px-1.5 pt-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-w-[54px] flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-extrabold transition ${
                  active
                    ? '-translate-y-1 border-2 border-ink bg-kuning text-ink shadow-[2px_2px_0_#16161D]'
                    : 'text-abu hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.shortLabel}</span>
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
