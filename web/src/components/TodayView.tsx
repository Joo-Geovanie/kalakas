import React, { useMemo } from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Circle,
  CreditCard,
  Landmark,
  PiggyBank,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, formatShortDate, formatTime, isSameDay } from '../lib/format';
import type { NavTab } from '../types/models';
import { QuickCaptureBar } from './QuickCaptureBar';

interface TodayViewProps {
  onNavigate: (tab: NavTab) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ onNavigate }) => {
  const {
    wallets,
    tasks,
    transactions,
    investmentPockets,
    privacyMode,
    toggleTaskStatus,
    payLinkedTask,
    triggerTestAlarm,
  } = useStore();

  const today = useMemo(() => new Date(), []);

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

  const todayLabel = today.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  return (
    <div className="space-y-6">
      {/* Header Sambutan */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{todayLabel}</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Ringkasan hari ini
          </h1>
        </div>
        <button
          onClick={() => triggerTestAlarm()}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 sm:self-auto"
        >
          <BellRing className="h-4 w-4 text-amber-600" />
          Tes Pop-up Alarm
        </button>
      </div>

      {/* Quick Capture Bar */}
      <QuickCaptureBar />

      {/* Strip Ringkasan Kekayaan & Arus Kas */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#143D32] p-4 text-white">
          <div className="flex items-center justify-between text-xs text-emerald-100/80">
            <span>Total kekayaan bersih</span>
            <TrendingUp className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight">
            {formatRupiah(stats.netWorth, privacyMode)}
          </p>
          <p className="mt-1 text-xs text-emerald-200/90">
            Dompet + {investmentPockets.length} kantong investasi
          </p>
        </div>

        <button
          onClick={() => onNavigate('finance')}
          className="rounded-2xl border border-[#E4E7EC] bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Saldo likuid (dompet)</span>
            <WalletIcon className="h-4 w-4 text-blue-600" />
          </div>
          <p className="tabular-nums mt-2 text-xl font-bold text-slate-900">
            {formatRupiah(stats.totalWallets, privacyMode)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{wallets.length} dompet aktif</p>
        </button>

        <button
          onClick={() => onNavigate('invest')}
          className="rounded-2xl border border-[#E4E7EC] bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Portofolio investasi</span>
            <PiggyBank className="h-4 w-4 text-[#143D32]" />
          </div>
          <p className="tabular-nums mt-2 text-xl font-bold text-slate-900">
            {formatRupiah(stats.totalInvest, privacyMode)}
          </p>
          <p
            className={`tabular-nums mt-1 text-xs font-medium ${
              stats.investGain >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {stats.investGain >= 0 ? '+' : ''}
            {formatRupiah(stats.investGain, privacyMode)} dari modal
          </p>
        </button>

        <button
          onClick={() => onNavigate('finance')}
          className="rounded-2xl border border-[#E4E7EC] bg-white p-4 text-left transition hover:border-slate-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pengeluaran hari ini</span>
            <CreditCard className="h-4 w-4 text-orange-600" />
          </div>
          <p className="tabular-nums mt-2 text-xl font-bold text-slate-900">
            {formatRupiah(stats.todayExpense, privacyMode)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {upcomingTasks.length} agenda aktif menunggu
          </p>
        </button>
      </div>

      {/* Konten Utama 2 Kolom Asimetris */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Kolom Kiri (2/3): Agenda & Tagihan Aktif */}
        <section className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Agenda, tugas & tagihan mendatang</h2>
            <button
              onClick={() => onNavigate('calendar')}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Buka kalender lengkap
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-700">Semua agenda sudah selesai.</p>
              <p className="mt-1 text-xs text-slate-500">
                Ketik di kotak Catat Cepat di atas untuk menambah jadwal atau tagihan baru.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white">
              {upcomingTasks.slice(0, 6).map((task) => {
                const isBill = task.task_type === 'bill';
                const isInvest = task.task_type === 'invest_plan';
                return (
                  <div
                    key={task.id}
                    className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleTaskStatus(task.id)}
                        className="mt-0.5 text-slate-400 transition hover:text-[#143D32]"
                        aria-label={`Tandai selesai ${task.title}`}
                      >
                        {task.status === 'done' ? (
                          <CheckCircle2 className="h-5 w-5 text-[#143D32]" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-slate-900">{task.title}</span>
                          {task.priority === 'critical' && (
                            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                              Kritis
                            </span>
                          )}
                          {isBill && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              Tagihan
                            </span>
                          )}
                          {isInvest && (
                            <span className="rounded-full bg-[#E7F3EE] px-2 py-0.5 text-[11px] font-semibold text-[#143D32]">
                              Rencana investasi
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3.5 w-3.5" />
                            {formatShortDate(task.start_at)}
                            {task.start_at ? ` • ${formatTime(task.start_at)}` : ''}
                          </span>
                          {task.linked_amount ? (
                            <span className="tabular-nums font-semibold text-slate-700">
                              {formatRupiah(task.linked_amount, privacyMode)}
                              {task.linked_wallet_id ? ` (${walletMap.get(task.linked_wallet_id) || ''})` : ''}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      {isBill && task.linked_amount && task.linked_amount > 0 && (
                        <button
                          onClick={() => payLinkedTask(task)}
                          className="rounded-lg bg-[#143D32] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0f2f26]"
                        >
                          Bayar 1-klik
                        </button>
                      )}
                      <button
                        onClick={() => triggerTestAlarm(task)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        title="Munculkan pop-up pengingat untuk agenda ini"
                      >
                        Pop-up
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Kolom Kanan (1/3): Ringkasan Dompet & Transaksi Terakhir */}
        <aside className="space-y-5">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Dompet kamu</h3>
              <button
                onClick={() => onNavigate('finance')}
                className="text-xs font-semibold text-[#143D32] hover:underline"
              >
                Kelola
              </button>
            </div>
            <div className="space-y-2.5">
              {wallets.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl bg-[#F7F8FA] px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: w.color }}
                    >
                      <Landmark className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{w.name}</p>
                      <p className="text-[11px] capitalize text-slate-500">
                        {w.type === 'ewallet' ? 'E-Wallet' : w.type === 'cash' ? 'Tunai' : w.type}
                      </p>
                    </div>
                  </div>
                  <span className="tabular-nums text-sm font-bold text-slate-900">
                    {formatRupiah(w.balance, privacyMode)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Transaksi terakhir</h3>
              <button
                onClick={() => onNavigate('finance')}
                className="text-xs font-semibold text-[#143D32] hover:underline"
              >
                Semua
              </button>
            </div>
            <div className="space-y-2.5">
              {transactions.slice(0, 4).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between text-sm">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-slate-800">{tx.note || tx.type}</p>
                    <p className="text-xs text-slate-500">
                      {walletMap.get(tx.wallet_id) || 'Dompet'} • {formatShortDate(tx.transacted_at)}
                    </p>
                  </div>
                  <span
                    className={`tabular-nums shrink-0 font-semibold ${
                      tx.type === 'income'
                        ? 'text-emerald-700'
                        : tx.type === 'expense'
                          ? 'text-slate-900'
                          : 'text-blue-700'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatRupiah(tx.amount, privacyMode)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
