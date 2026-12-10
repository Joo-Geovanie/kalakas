import React, { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  Check,
  CheckSquare,
  CreditCard,
  Dumbbell,
  Landmark,
  PiggyBank,
  Square,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatShortDate, formatTime, isSameDay, toDateKey } from '../lib/format';
import type { NavTab } from '../types/models';
import { QuickCaptureBar } from './QuickCaptureBar';
import { Btn, Chip, EmptyState, Mascot, Money, SectionTitle } from './ui';

interface TodayViewProps {
  onNavigate: (tab: NavTab) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ onNavigate }) => {
  const {
    wallets,
    tasks,
    transactions,
    investmentPockets,
    workoutLogs,
    dailyHabits,
    privacyMode,
    toggleTaskStatus,
    toggleHabitDate,
    payLinkedTask,
    triggerTestAlarm,
  } = useStore();

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const todayWorkout = useMemo(() => {
    const logs = workoutLogs.filter((w) => isSameDay(new Date(w.logged_at), today));
    return {
      mins: logs.reduce((s, w) => s + w.duration_min, 0),
      km: logs.reduce((s, w) => s + (w.distance_km || 0), 0),
    };
  }, [workoutLogs, today]);

  const stats = useMemo(() => {
    const totalWallets = wallets.reduce((sum, w) => sum + w.balance, 0);
    const totalInvest = investmentPockets.reduce((sum, p) => sum + p.current_value, 0);
    const totalInvestPrincipal = investmentPockets.reduce((sum, p) => sum + p.principal_amount, 0);
    const todayExpense = transactions
      .filter((tx) => tx.type === 'expense' && isSameDay(new Date(tx.transacted_at), today))
      .reduce((sum, tx) => sum + tx.amount + tx.admin_fee, 0);

    return {
      totalWallets,
      totalInvest,
      netWorth: totalWallets + totalInvest,
      investGain: totalInvest - totalInvestPrincipal,
      todayExpense,
    };
  }, [wallets, investmentPockets, transactions, today]);

  const upcomingTasks = useMemo(() => {
    return tasks
      .filter((t) => t.status === 'todo')
      .sort((a, b) => {
        if (!a.start_at) return 1;
        if (!b.start_at) return -1;
        return new Date(a.start_at).getTime() - new Date(b.start_at).getTime();
      });
  }, [tasks]);

  const completedTodayCount = useMemo(
    () => tasks.filter((t) => t.status === 'done').length,
    [tasks]
  );

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  const dayName = today.toLocaleDateString('id-ID', { weekday: 'long' });
  const monthYear = today.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const dateNum = String(today.getDate()).padStart(2, '0');
  const isSunday = today.getDay() === 0;

  return (
    <div className="space-y-6">
      {/* HERO UTAMA: Kalender Sobek Harian + Papan Kekayaan */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Kiri: Lembar Kalender Sobek Raksasa */}
        <div className="kk-card relative bg-white pt-2 lg:col-span-4">
          <div className="kk-rings">
            <span />
            <span />
            <span />
          </div>
          <div className="mt-2 border-y-2 border-ink bg-merah px-4 py-2 text-center text-white">
            <p className="font-display text-xl font-900 uppercase tracking-wider">{monthYear}</p>
          </div>
          <div className="relative flex items-center justify-between px-5 py-4">
            <div>
              <p
                className={`font-display text-7xl font-900 leading-none sm:text-8xl ${
                  isSunday ? 'text-merah' : 'text-ink'
                }`}
              >
                {dateNum}
              </p>
              <p className="mt-1 font-display text-2xl font-800 uppercase text-ink">{dayName}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Chip tone="yellow">{upcomingTasks.length} menunggu</Chip>
                {completedTodayCount > 0 && <Chip tone="lime">{completedTodayCount} beres</Chip>}
              </div>
            </div>
            <Mascot pose="hello" className="-mr-2 h-32 w-32 shrink-0 sm:h-36 sm:w-36" />
          </div>
          <div className="flex items-center justify-between border-t-2 border-dashed border-ink/25 bg-wall/70 px-4 py-2.5">
            <span className="text-xs font-extrabold text-abu">Uji bunyi pengingat</span>
            <Btn
              size="sm"
              variant="red"
              onClick={() => triggerTestAlarm()}
              icon={<BellRing className="h-3.5 w-3.5" />}
            >
              Tes Pop-up Alarm
            </Btn>
          </div>
        </div>

        {/* Kanan: Papan Kekayaan & Bento Kas */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 lg:col-span-8">
          {/* Kartu Besar Net Worth */}
          <div className="kk-card kk-dots-light relative overflow-hidden bg-biru p-5 text-white sm:col-span-3">
            <span className="kk-tape -top-2.5 right-10 hidden sm:block" />
            <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="pr-24 sm:pr-36">
                <Chip tone="yellow">
                  <TrendingUp className="h-3 w-3" />
                  TOTAL HARTA BERSIH
                </Chip>
                <p className="mt-2 font-display text-4xl font-900 leading-none sm:text-5xl">
                  <Money value={stats.netWorth} masked={privacyMode} />
                </p>
                <p className="mt-2 text-xs font-semibold text-white/85">
                  Gabungan {wallets.length} dompet aktif + {investmentPockets.length} kantong investasi manual
                </p>
              </div>
              <Mascot
                pose="coins"
                className="absolute -bottom-6 right-1 h-28 w-28 sm:-bottom-7 sm:right-3 sm:h-36 sm:w-36"
              />
            </div>
          </div>

          {/* 3 Kotak Kas Warna Solid */}
          <button
            onClick={() => onNavigate('finance')}
            className="kk-flat group bg-kuning p-4 text-left transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#16161D]"
          >
            <div className="flex items-center justify-between text-xs font-extrabold text-ink">
              <span>SALDO DOMPET</span>
              <WalletIcon className="h-4 w-4" />
            </div>
            <p className="mt-2 font-display text-2xl font-900 leading-none text-ink sm:text-3xl">
              <Money value={stats.totalWallets} masked={privacyMode} />
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-ink/80 group-hover:underline">
              {wallets.length} dompet siap pakai <ArrowRight className="h-3 w-3" />
            </p>
          </button>

          <button
            onClick={() => onNavigate('invest')}
            className="kk-flat group bg-hijau p-4 text-left text-white transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#16161D]"
          >
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>PORTOFOLIO</span>
              <PiggyBank className="h-4 w-4 text-kuning" />
            </div>
            <p className="mt-2 font-display text-2xl font-900 leading-none sm:text-3xl">
              <Money value={stats.totalInvest} masked={privacyMode} />
            </p>
            <p className="mt-1.5 text-xs font-bold text-white/90">
              <Money value={stats.investGain} masked={privacyMode} sign /> dari modal
            </p>
          </button>

          <button
            onClick={() => onNavigate('finance')}
            className="kk-flat group bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#16161D]"
          >
            <div className="flex items-center justify-between text-xs font-extrabold text-merah">
              <span>KELUAR HARI INI</span>
              <CreditCard className="h-4 w-4" />
            </div>
            <p className="mt-2 font-display text-2xl font-900 leading-none text-ink sm:text-3xl">
              <Money value={stats.todayExpense} masked={privacyMode} />
            </p>
            <p className="mt-1.5 text-xs font-bold text-abu group-hover:text-ink">
              Ketuk untuk buka buku kas
            </p>
          </button>
        </div>
      </div>

      {/* Pita Catat Kilat */}
      <QuickCaptureBar />

      {/* Strip Gerak & Daily Habit Hari Ini */}
      <div className="kk-card flex flex-col justify-between gap-4 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <Mascot pose="sport" className="h-16 w-16 shrink-0" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-2xl font-900 uppercase">
                Udah Olahraga Hari Ini?
              </span>
              <Chip tone={todayWorkout.mins > 0 ? 'green' : 'yellow'}>
                <Dumbbell className="h-3 w-3" />
                {todayWorkout.mins > 0
                  ? `Sudah ${todayWorkout.mins} mnt${todayWorkout.km > 0 ? ` • ${todayWorkout.km.toFixed(1)} km` : ''}`
                  : 'Belum gerak'}
              </Chip>
            </div>

            {dailyHabits.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {dailyHabits.map((h) => {
                  const done = h.completed_dates.includes(todayKey);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => toggleHabitDate(h.id, todayKey)}
                      className={`inline-flex items-center gap-1 rounded-lg border-2 border-ink px-2.5 py-1 text-xs font-extrabold transition ${
                        done
                          ? 'bg-hijau text-white shadow-[2px_2px_0_#16161D]'
                          : 'bg-wall text-ink hover:bg-kuning/40'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      {h.title}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <Btn
          variant="green"
          onClick={() => onNavigate('workout')}
          icon={<ArrowRight className="h-4 w-4" />}
          className="self-start sm:self-auto"
        >
          Catat gerak / gym
        </Btn>
      </div>

      {/* AREA KERJA 2 KOLOM: Papan Agenda vs Tiket Dompet & Struk */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri (7/12): Agenda & Kupon Tagihan */}
        <section className="lg:col-span-7">
          <SectionTitle
            title="Papan Agenda & Tagihan"
            action={
              <Btn
                size="sm"
                variant="blue"
                onClick={() => onNavigate('calendar')}
                icon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Kalender penuh
              </Btn>
            }
          />

          {upcomingTasks.length === 0 ? (
            <EmptyState
              pose="sleep"
              title="Tidak ada agenda tersisa!"
              desc="Cika lagi rebahan. Ketik jadwal atau pengeluaran baru di kotak Catat Kilat di atas."
              action={
                <Btn variant="yellow" onClick={() => onNavigate('calendar')}>
                  Tambah jadwal baru
                </Btn>
              }
            />
          ) : (
            <div className="space-y-3">
              {upcomingTasks.slice(0, 6).map((task) => {
                const isBill = task.task_type === 'bill';
                const isInvest = task.task_type === 'invest_plan';
                const spineColor =
                  isBill || task.priority === 'critical'
                    ? 'bg-merah'
                    : isInvest
                      ? 'bg-hijau'
                      : 'bg-biru';

                return (
                  <div
                    key={task.id}
                    className="kk-flat relative flex overflow-hidden bg-white transition hover:shadow-[3px_3px_0_#16161D]"
                  >
                    <div className={`w-2.5 shrink-0 border-r-2 border-ink ${spineColor}`} />
                    <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggleTaskStatus(task.id)}
                          className="mt-0.5 text-ink hover:text-hijau"
                          aria-label={`Tandai selesai ${task.title}`}
                        >
                          {task.status === 'done' ? (
                            <CheckSquare className="h-5 w-5 text-hijau" />
                          ) : (
                            <Square className="h-5 w-5" />
                          )}
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-ink">{task.title}</span>
                            {task.priority === 'critical' && <Chip tone="red">Kritis</Chip>}
                            {isBill && <Chip tone="yellow">Tagihan</Chip>}
                            {isInvest && <Chip tone="green">Rencana Nabung</Chip>}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-xs font-bold text-abu">
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock className="h-3.5 w-3.5 text-biru" />
                              {formatShortDate(task.start_at)}
                              {task.start_at ? ` • ${formatTime(task.start_at)}` : ''}
                            </span>
                            {task.linked_amount ? (
                              <span className="rounded-md border-[1.5px] border-ink bg-kuning/40 px-2 py-0.5 text-ink">
                                <Money value={task.linked_amount} masked={privacyMode} />
                                {task.linked_wallet_id
                                  ? ` • ${walletMap.get(task.linked_wallet_id) || ''}`
                                  : ''}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
                        {isBill && task.linked_amount && task.linked_amount > 0 && (
                          <Btn
                            size="sm"
                            variant="green"
                            onClick={() => payLinkedTask(task)}
                          >
                            Bayar 1-klik
                          </Btn>
                        )}
                        <Btn
                          size="sm"
                          variant="paper"
                          onClick={() => triggerTestAlarm(task)}
                          icon={<BellRing className="h-3.5 w-3.5 text-merah" />}
                          title="Munculkan pop-up alarm"
                        >
                          Pop-up
                        </Btn>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Kolom Kanan (5/12): Tiket Dompet & Struk Belanja Terakhir */}
        <aside className="space-y-6 lg:col-span-5">
          {/* Tiket Dompet */}
          <div>
            <SectionTitle
              title="Dompet Siap Pakai"
              action={
                <Btn size="sm" variant="yellow" onClick={() => onNavigate('finance')}>
                  Kelola
                </Btn>
              }
            />
            <div className="space-y-2.5">
              {wallets.map((w) => (
                <div
                  key={w.id}
                  onClick={() => onNavigate('finance')}
                  className="kk-ticket flex cursor-pointer items-center justify-between px-5 py-3 transition hover:bg-kuning/15"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-ink text-white"
                      style={{ backgroundColor: w.color }}
                    >
                      <Landmark className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-ink">{w.name}</p>
                      <p className="text-[11px] font-bold uppercase text-abu">
                        {w.type === 'ewallet' ? 'E-Wallet' : w.type === 'cash' ? 'Tunai' : w.type}
                      </p>
                    </div>
                  </div>
                  <Money
                    value={w.balance}
                    masked={privacyMode}
                    className="font-display text-2xl font-900 text-ink"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Struk Transaksi Terakhir (Zig-Zag Receipt) */}
          <div className="pb-3">
            <div className="kk-receipt p-4">
              <div className="flex items-center justify-between border-b-2 border-dashed border-ink/30 pb-2.5">
                <div>
                  <p className="font-display text-xl font-900 uppercase">STRUK CATATAN TERAKHIR</p>
                  <p className="text-[11px] font-bold text-abu">4 mutasi terbaru di buku kas</p>
                </div>
                <button
                  onClick={() => onNavigate('finance')}
                  className="text-xs font-extrabold text-biru underline"
                >
                  Lihat semua
                </button>
              </div>

              {transactions.length === 0 ? (
                <p className="py-6 text-center text-xs font-bold text-abu">
                  Belum ada catatan transaksi.
                </p>
              ) : (
                <div className="mt-2 divide-y divide-dashed divide-ink/20">
                  {transactions.slice(0, 4).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-ink ${
                            tx.type === 'income'
                              ? 'bg-hijau text-white'
                              : tx.type === 'transfer'
                                ? 'bg-biru text-white'
                                : 'bg-kuning text-ink'
                          }`}
                        >
                          {tx.type === 'income' ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          ) : tx.type === 'transfer' ? (
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-extrabold text-ink">{tx.note || tx.type}</p>
                          <p className="text-[11px] font-semibold text-abu">
                            {walletMap.get(tx.wallet_id) || 'Dompet'} • {formatShortDate(tx.transacted_at)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`tabular-nums shrink-0 font-extrabold ${
                          tx.type === 'income'
                            ? 'text-hijau'
                            : tx.type === 'transfer'
                              ? 'text-biru'
                              : 'text-ink'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        <Money value={tx.amount} masked={privacyMode} />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
