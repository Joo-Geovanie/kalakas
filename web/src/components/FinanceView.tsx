import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Landmark,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, formatShortDate, formatTime } from '../lib/format';
import type { TransactionType, Wallet, WalletType } from '../types/models';

const WALLET_COLORS = ['#143D32', '#1D4ED8', '#0284C7', '#15803D', '#D97706', '#7C3AED', '#DC2626'];

export const FinanceView: React.FC = () => {
  const {
    wallets,
    categories,
    transactions,
    privacyMode,
    addWallet,
    adjustWalletBalance,
    addTransaction,
    deleteTransaction,
  } = useStore();

  const [selectedWalletFilter, setSelectedWalletFilter] = useState<string>('all');
  const [showTxModal, setShowTxModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [reconcileWallet, setReconcileWallet] = useState<Wallet | null>(null);
  const [reconcileValue, setReconcileValue] = useState('');

  // Form transaksi
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id || wallets[0]?.id || '');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [adminFee, setAdminFee] = useState('');
  const [note, setNote] = useState('');

  // Form dompet baru
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<WalletType>('bank');
  const [wBalance, setWBalance] = useState('');
  const [wColor, setWColor] = useState(WALLET_COLORS[1]);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const monthlyStats = useMemo(() => {
    const now = new Date();
    const thisMonth = transactions.filter((tx) => {
      const d = new Date(tx.transacted_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });

    const income = thisMonth
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = thisMonth
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount + t.admin_fee, 0);
    const transferFees = thisMonth
      .filter((t) => t.type === 'transfer')
      .reduce((sum, t) => sum + t.admin_fee, 0);

    const byCategory = new Map<string, number>();
    thisMonth
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        const key = t.category_id || 'other';
        byCategory.set(key, (byCategory.get(key) || 0) + t.amount + t.admin_fee);
      });

    const categoryRows = Array.from(byCategory.entries())
      .map(([catId, total]) => ({
        id: catId,
        name: catMap.get(catId)?.name || 'Lainnya',
        color: catMap.get(catId)?.color || '#64748B',
        budget: catMap.get(catId)?.monthly_budget || null,
        total,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      income,
      expense: expense + transferFees,
      net: income - (expense + transferFees),
      categoryRows,
    };
  }, [transactions, catMap]);

  const visibleTx = useMemo(() => {
    if (selectedWalletFilter === 'all') return transactions;
    return transactions.filter(
      (t) => t.wallet_id === selectedWalletFilter || t.to_wallet_id === selectedWalletFilter
    );
  }, [transactions, selectedWalletFilter]);

  const availableCategories = useMemo(
    () => categories.filter((c) => c.type === (txType === 'income' ? 'income' : 'expense')),
    [categories, txType]
  );

  const handleOpenTx = (defaultType: TransactionType) => {
    setTxType(defaultType);
    setWalletId(wallets[0]?.id || '');
    setToWalletId(wallets[1]?.id || wallets[0]?.id || '');
    const firstCat = categories.find((c) => c.type === (defaultType === 'income' ? 'income' : 'expense'));
    setCategoryId(firstCat?.id || '');
    setAmount('');
    setAdminFee('');
    setNote('');
    setShowTxModal(true);
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!walletId || !numAmount || numAmount <= 0) return;

    await addTransaction({
      type: txType,
      wallet_id: walletId,
      to_wallet_id: txType === 'transfer' ? toWalletId : null,
      category_id: txType === 'transfer' ? null : categoryId || null,
      amount: numAmount,
      admin_fee: Number(adminFee) || 0,
      note:
        note.trim() ||
        (txType === 'transfer'
          ? `Transfer ke ${walletMap.get(toWalletId)?.name || 'dompet'}`
          : catMap.get(categoryId)?.name || 'Transaksi'),
    });
    setShowTxModal(false);
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    await addWallet({
      name: wName.trim(),
      type: wType,
      balance: Number(wBalance) || 0,
      color: wColor,
    });
    setWName('');
    setWBalance('');
    setShowWalletModal(false);
  };

  const handleReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcileWallet) return;
    await adjustWalletBalance(reconcileWallet.id, Number(reconcileValue) || 0);
    setReconcileWallet(null);
  };

  const totalLiquid = wallets.reduce((s, w) => s + w.balance, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Keuangan & Dompet</h1>
          <p className="text-sm text-slate-500">
            Pantau saldo lintas rekening, e-wallet, dan arus kas bulanan tanpa ribet.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleOpenTx('transfer')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeftRight className="h-4 w-4 text-blue-600" />
            Transfer
          </button>
          <button
            onClick={() => handleOpenTx('expense')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#143D32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f2f26]"
          >
            <Plus className="h-4 w-4" />
            Catat transaksi
          </button>
        </div>
      </div>

      {/* Daftar Dompet */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Dompet aktif</h2>
            <p className="tabular-nums text-xs text-slate-500">
              Total saldo likuid: <span className="font-semibold text-slate-800">{formatRupiah(totalLiquid, privacyMode)}</span>
            </p>
          </div>
          <button
            onClick={() => setShowWalletModal(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah dompet
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {wallets.map((w) => {
            const isSelected = selectedWalletFilter === w.id;
            return (
              <div
                key={w.id}
                onClick={() => setSelectedWalletFilter(isSelected ? 'all' : w.id)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  isSelected
                    ? 'border-[#143D32] bg-[#E7F3EE]/50 ring-1 ring-[#143D32]'
                    : 'border-[#E4E7EC] bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: w.color }}
                    >
                      <Landmark className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{w.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {w.type === 'ewallet'
                          ? 'E-Wallet'
                          : w.type === 'cash'
                            ? 'Tunai'
                            : w.type === 'credit_card'
                              ? 'Kartu Kredit'
                              : 'Bank'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setReconcileWallet(w);
                      setReconcileValue(String(w.balance));
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    title="Sesuaikan saldo asli (rekonsiliasi)"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="tabular-nums mt-4 text-lg font-bold text-slate-900">
                  {formatRupiah(w.balance, privacyMode)}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ringkasan Bulan Ini + Riwayat Transaksi */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ringkasan Arus Kas & Anggaran */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <h3 className="text-sm font-bold text-slate-900">Arus kas bulan ini</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#E7F3EE]/60 p-3">
                <p className="text-xs text-slate-600">Pemasukan</p>
                <p className="tabular-nums mt-1 text-base font-bold text-[#143D32]">
                  {formatRupiah(monthlyStats.income, privacyMode)}
                </p>
              </div>
              <div className="rounded-xl bg-red-50/70 p-3">
                <p className="text-xs text-slate-600">Pengeluaran</p>
                <p className="tabular-nums mt-1 text-base font-bold text-red-700">
                  {formatRupiah(monthlyStats.expense, privacyMode)}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
              <span className="text-slate-600">Selisih bersih</span>
              <span
                className={`tabular-nums font-bold ${
                  monthlyStats.net >= 0 ? 'text-[#143D32]' : 'text-red-600'
                }`}
              >
                {monthlyStats.net >= 0 ? '+' : ''}
                {formatRupiah(monthlyStats.net, privacyMode)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Pengeluaran per kategori</h3>
            {monthlyStats.categoryRows.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada pengeluaran tercatat bulan ini.</p>
            ) : (
              <div className="space-y-3">
                {monthlyStats.categoryRows.map((row) => {
                  const pct = row.budget
                    ? Math.min(100, Math.round((row.total / row.budget) * 100))
                    : monthlyStats.expense > 0
                      ? Math.round((row.total / monthlyStats.expense) * 100)
                      : 0;
                  const overBudget = Boolean(row.budget && row.total > row.budget);

                  return (
                    <div key={row.id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{row.name}</span>
                        <span className="tabular-nums text-slate-600">
                          <span className={overBudget ? 'font-bold text-red-600' : 'font-semibold text-slate-900'}>
                            {formatRupiah(row.total, privacyMode)}
                          </span>
                          {row.budget ? ` / ${formatRupiah(row.budget, privacyMode)}` : ''}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: overBudget ? '#DC2626' : row.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Riwayat Transaksi */}
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Riwayat transaksi
              {selectedWalletFilter !== 'all'
                ? ` • ${walletMap.get(selectedWalletFilter)?.name || ''}`
                : ''}
            </h3>
            {selectedWalletFilter !== 'all' && (
              <button
                onClick={() => setSelectedWalletFilter('all')}
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Tampilkan semua dompet
              </button>
            )}
          </div>

          {visibleTx.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">Belum ada transaksi tercatat.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleTx.map((tx) => {
                const fromW = walletMap.get(tx.wallet_id);
                const toW = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id) : null;
                const cat = tx.category_id ? catMap.get(tx.category_id) : null;

                return (
                  <div key={tx.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          tx.type === 'income'
                            ? 'bg-[#E7F3EE] text-[#143D32]'
                            : tx.type === 'transfer'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {tx.type === 'income' ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : tx.type === 'transfer' ? (
                          <ArrowLeftRight className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{tx.note}</p>
                        <p className="truncate text-xs text-slate-500">
                          {fromW?.name || 'Dompet'}
                          {tx.type === 'transfer' && toW ? ` → ${toW.name}` : ''}
                          {cat ? ` • ${cat.name}` : ''} • {formatShortDate(tx.transacted_at)}{' '}
                          {formatTime(tx.transacted_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <p
                          className={`tabular-nums text-sm font-bold ${
                            tx.type === 'income'
                              ? 'text-emerald-700'
                              : tx.type === 'transfer'
                                ? 'text-blue-700'
                                : 'text-slate-900'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatRupiah(tx.amount, privacyMode)}
                        </p>
                        {tx.admin_fee > 0 && (
                          <p className="tabular-nums text-[11px] text-slate-500">
                            Admin {formatRupiah(tx.admin_fee, privacyMode)}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => deleteTransaction(tx.id)}
                        className="rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-600"
                        title="Hapus transaksi & kembalikan saldo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal Catat Transaksi */}
      {showTxModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Catat transaksi baru</h2>
              <button
                onClick={() => setShowTxModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              {(
                [
                  ['expense', 'Pengeluaran'],
                  ['income', 'Pemasukan'],
                  ['transfer', 'Transfer'],
                ] as const
              ).map(([t, label]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTxType(t);
                    const firstCat = categories.find((c) => c.type === (t === 'income' ? 'income' : 'expense'));
                    setCategoryId(firstCat?.id || '');
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    txType === t ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveTx} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nominal (Rp)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Contoh: 50000"
                  className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-bold focus:border-[#143D32] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {txType === 'transfer' ? 'Dari dompet' : 'Dompet'}
                  </label>
                  <select
                    value={walletId}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                {txType === 'transfer' ? (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Ke dompet</label>
                    <select
                      value={toWalletId}
                      onChange={(e) => setToWalletId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      {availableCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {txType === 'transfer' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Biaya admin transfer (opsional, Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={adminFee}
                    onChange={(e) => setAdminFee(e.target.value)}
                    placeholder="Contoh: 1000 atau 2500"
                    className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Catatan</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Makan siang / Top up GoPay / Gaji"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTxModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#143D32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f2f26]"
                >
                  Simpan transaksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Dompet */}
      {showWalletModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Tambah dompet baru</h2>
              <button
                onClick={() => setShowWalletModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama dompet</label>
                <input
                  type="text"
                  required
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="Contoh: Mandiri, OVO, DANA, Seabank, Cash"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Tipe</label>
                  <select
                    value={wType}
                    onChange={(e) => setWType(e.target.value as WalletType)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  >
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">E-Wallet</option>
                    <option value="cash">Tunai (Cash)</option>
                    <option value="credit_card">Kartu Kredit</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Saldo awal (Rp)</label>
                  <input
                    type="number"
                    value={wBalance}
                    onChange={(e) => setWBalance(e.target.value)}
                    placeholder="0"
                    className="tabular-nums w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Warna penanda</label>
                <div className="flex gap-2">
                  {WALLET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setWColor(c)}
                      className={`h-7 w-7 rounded-full transition ${
                        wColor === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWalletModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#143D32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f2f26]"
                >
                  Simpan dompet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Rekonsiliasi Saldo */}
      {reconcileWallet && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Sesuaikan saldo {reconcileWallet.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Masukkan saldo asli saat ini di m-banking atau dompet fisikmu.
            </p>
            <form onSubmit={handleReconcile} className="mt-4 space-y-3">
              <input
                type="number"
                required
                value={reconcileValue}
                onChange={(e) => setReconcileValue(e.target.value)}
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-bold"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReconcileWallet(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#143D32] px-4 py-2 text-sm font-semibold text-white"
                >
                  Perbarui saldo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
