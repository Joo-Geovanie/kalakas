import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Landmark,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatShortDate, formatTime } from '../lib/format';
import type { TransactionType, Wallet, WalletType } from '../types/models';
import { Btn, Chip, EmptyState, Field, Modal, Money, PageBanner, SectionTitle, inputCls } from './ui';

const WALLET_COLORS = ['#2346D8', '#1E9E5A', '#E0301E', '#FFC21A', '#7CC242', '#16161D'];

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
  const adjustment = useRef<{ balance: number; id: string } | null>(null);
  const [savingBalance, setSavingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState('');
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
  const [wColor, setWColor] = useState(WALLET_COLORS[0]);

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
        color: catMap.get(catId)?.color || '#2346D8',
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
    const firstCat = categories.find(
      (c) => c.type === (defaultType === 'income' ? 'income' : 'expense')
    );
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

    void addTransaction({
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
    void addWallet({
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
    if (!reconcileWallet || savingBalance) return;
    const input = reconcileValue.trim();
    const balance = Number(input.replaceAll('.', ''));
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(input) || !Number.isSafeInteger(balance)) {
      setBalanceError('Masukkan rupiah, misalnya 150.000.');
      return;
    }
    setSavingBalance(true);
    setBalanceError('');
    try {
      if (adjustment.current?.balance !== balance) {
        adjustment.current = { balance, id: crypto.randomUUID() };
      }
      if (await adjustWalletBalance(reconcileWallet.id, balance, undefined, adjustment.current.id)) setReconcileWallet(null);
      else setBalanceError('Saldo belum terkonfirmasi. Periksa saldo dan coba lagi.');
    } finally {
      setSavingBalance(false);
    }
  };

  const totalLiquid = wallets.reduce((s, w) => s + w.balance, 0);

  return (
    <div className="space-y-6">
      <PageBanner
        tone="yellow"
        pose="coins"
        title="Buku Kas & Multi-Dompet"
        desc="Pantau saldo dan transfer antar-dompet."
        actions={
          <>
            <Btn
              variant="ink"
              onClick={() => handleOpenTx('expense')}
              icon={<Plus className="h-4 w-4 text-kuning" />}
            >
              Catat transaksi
            </Btn>
            <Btn
              variant="blue"
              onClick={() => handleOpenTx('transfer')}
              icon={<ArrowLeftRight className="h-4 w-4" />}
            >
              Transfer dompet
            </Btn>
            <Btn
              variant="paper"
              onClick={() => setShowWalletModal(true)}
              icon={<Plus className="h-4 w-4" />}
            >
              Dompet baru
            </Btn>
          </>
        }
      />

      {/* Tiket Dompet */}
      <section>
        <SectionTitle
          title="Tiket Dompet Aktif"
          action={
            <Chip tone="ink">
              Total Likuid: <Money value={totalLiquid} masked={privacyMode} />
            </Chip>
          }
        />

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {wallets.map((w) => {
            const isSelected = selectedWalletFilter === w.id;
            const lightSwatch = w.color === '#FFC21A' || w.color === '#7CC242';
            return (
              <div
                key={w.id}
                onClick={() => setSelectedWalletFilter(isSelected ? 'all' : w.id)}
                className={`kk-ticket cursor-pointer overflow-hidden transition ${
                  isSelected
                    ? '-translate-y-0.5 bg-kuning/30 shadow-[4px_4px_0_#16161D]'
                    : 'bg-white hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#16161D]'
                }`}
              >
                <div
                  className="flex items-center justify-between border-b-2 border-ink px-4 py-2"
                  style={{
                    backgroundColor: w.color,
                    color: lightSwatch ? '#16161D' : '#FFFFFF',
                  }}
                >
                  <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase">
                    <Landmark className="h-3.5 w-3.5" />
                    {w.type === 'ewallet'
                      ? 'E-Wallet'
                      : w.type === 'cash'
                        ? 'Tunai'
                        : w.type === 'credit_card'
                          ? 'Kartu Kredit'
                          : 'Bank'}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      adjustment.current = null;
                      setBalanceError('');
                      setReconcileWallet(w);
                      setReconcileValue(String(w.balance));
                    }}
                    className="rounded-md border-[1.5px] border-ink bg-white p-1 text-ink hover:bg-kuning"
                    title="Sesuaikan saldo asli (rekonsiliasi)"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                  </button>
                </div>

                <div className="px-4 py-3.5">
                  <p className="text-sm font-extrabold text-ink">{w.name}</p>
                  <p className="mt-1 font-display text-3xl font-900 leading-none text-ink">
                    <Money value={w.balance} masked={privacyMode} />
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ringkasan Bulan Ini + Struk Buku Kas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ringkasan Arus Kas & Pita Anggaran */}
        <div className="space-y-4 lg:col-span-5">
          <div className="kk-card bg-white p-5">
            <h3 className="font-display text-2xl font-900 uppercase">Rekap Bulan Ini</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl border-2 border-ink bg-hijau p-3 text-white">
                <p className="text-[11px] font-extrabold uppercase">Uang Masuk</p>
                <p className="mt-1 font-display text-2xl font-900 leading-none">
                  <Money value={monthlyStats.income} masked={privacyMode} />
                </p>
              </div>
              <div className="rounded-xl border-2 border-ink bg-merah p-3 text-white">
                <p className="text-[11px] font-extrabold uppercase">Uang Keluar</p>
                <p className="mt-1 font-display text-2xl font-900 leading-none">
                  <Money value={monthlyStats.expense} masked={privacyMode} />
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl border-2 border-ink bg-wall px-3.5 py-2.5">
              <span className="text-xs font-extrabold">Selisih Bersih</span>
              <Money
                value={monthlyStats.net}
                masked={privacyMode}
                sign
                className={`font-display text-2xl font-900 ${
                  monthlyStats.net >= 0 ? 'text-hijau' : 'text-merah'
                }`}
              />
            </div>
          </div>

          <div className="kk-flat bg-white p-5">
            <h3 className="mb-3 font-display text-2xl font-900 uppercase">Pos Pengeluaran</h3>
            {monthlyStats.categoryRows.length === 0 ? (
              <p className="text-xs font-bold text-abu">Belum ada pengeluaran bulan ini.</p>
            ) : (
              <div className="space-y-3.5">
                {monthlyStats.categoryRows.map((row) => {
                  const pct = row.budget
                    ? Math.min(100, Math.round((row.total / row.budget) * 100))
                    : monthlyStats.expense > 0
                      ? Math.round((row.total / monthlyStats.expense) * 100)
                      : 0;
                  const overBudget = Boolean(row.budget && row.total > row.budget);

                  return (
                    <div key={row.id}>
                      <div className="flex items-center justify-between text-xs font-extrabold">
                        <span>{row.name}</span>
                        <span className={overBudget ? 'text-merah' : 'text-ink'}>
                          <Money value={row.total} masked={privacyMode} />
                          {row.budget ? (
                            <span className="text-abu">
                              {' '}
                              / <Money value={row.budget} masked={privacyMode} />
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <div className="kk-progress mt-1.5">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: overBudget ? '#E0301E' : row.color,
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

        {/* Lembar Buku Kas Bergaris + Tepi Struk */}
        <div className="pb-4 lg:col-span-7">
          <div className="kk-receipt p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-3">
              <div>
                <h3 className="font-display text-2xl font-900 uppercase">
                  Lembar Mutasi Buku Kas
                  {selectedWalletFilter !== 'all'
                    ? ` • ${walletMap.get(selectedWalletFilter)?.name || ''}`
                    : ''}
                </h3>
                <p className="text-xs font-bold text-abu">
                  Pilih dompet untuk menyaring transaksi.
                </p>
              </div>
              {selectedWalletFilter !== 'all' && (
                <Btn size="sm" variant="paper" onClick={() => setSelectedWalletFilter('all')}>
                  Semua dompet
                </Btn>
              )}
            </div>

            {visibleTx.length === 0 ? (
              <EmptyState
                pose="chill"
                title="Buku kas masih bersih"
                desc="Tambahkan transaksi pertama."
              />
            ) : (
              <div className="kk-ledger divide-y divide-dashed divide-ink/20">
                {visibleTx.map((tx) => {
                  const fromW = walletMap.get(tx.wallet_id);
                  const toW = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id) : null;
                  const cat = tx.category_id ? catMap.get(tx.category_id) : null;

                  return (
                    <div key={tx.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink ${
                            tx.type === 'income'
                              ? 'bg-hijau text-white'
                              : tx.type === 'transfer'
                                ? 'bg-biru text-white'
                                : 'bg-kuning text-ink'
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
                          <p className="truncate text-sm font-extrabold text-ink">{tx.note}</p>
                          <p className="truncate text-xs font-bold text-abu">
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
                            className={`font-display text-2xl font-900 leading-none ${
                              tx.type === 'income'
                                ? 'text-hijau'
                                : tx.type === 'transfer'
                                  ? 'text-biru'
                                  : 'text-ink'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                            <Money value={tx.amount} masked={privacyMode} />
                          </p>
                          {tx.admin_fee > 0 && (
                            <p className="mt-0.5 text-[11px] font-bold text-merah">
                              Admin <Money value={tx.admin_fee} masked={privacyMode} />
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => deleteTransaction(tx.id)}
                          className="rounded-lg border-[1.5px] border-ink bg-white p-1.5 text-ink hover:bg-merah hover:text-white"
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
      </div>

      {/* Modal Catat Transaksi */}
      {showTxModal && (
        <Modal
          title="Tulis Buku Kas"
          subtitle="Catat pengeluaran, pemasukan, atau pindah saldo"
          pose="write"
          onClose={() => setShowTxModal(false)}
        >
          <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl border-2 border-ink bg-wall p-1">
            {(
              [
                ['expense', 'Keluar'],
                ['income', 'Masuk'],
                ['transfer', 'Transfer'],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTxType(t);
                  const firstCat = categories.find(
                    (c) => c.type === (t === 'income' ? 'income' : 'expense')
                  );
                  setCategoryId(firstCat?.id || '');
                }}
                className={`rounded-lg py-2 text-xs font-extrabold transition ${
                  txType === t
                    ? 'border-2 border-ink bg-kuning text-ink shadow-[2px_2px_0_#16161D]'
                    : 'text-abu hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSaveTx} className="space-y-3.5">
            <Field label="Nominal (Rp)">
              <input
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 50000"
                className={`${inputCls} tabular-nums text-base`}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={txType === 'transfer' ? 'Dari dompet' : 'Dompet'}>
                <select
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  className={inputCls}
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </Field>

              {txType === 'transfer' ? (
                <Field label="Ke dompet">
                  <select
                    value={toWalletId}
                    onChange={(e) => setToWalletId(e.target.value)}
                    className={inputCls}
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <Field label="Kategori">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className={inputCls}
                  >
                    {availableCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>

            {txType === 'transfer' && (
              <Field label="Biaya admin transfer (opsional, Rp)">
                <input
                  type="number"
                  min="0"
                  value={adminFee}
                  onChange={(e) => setAdminFee(e.target.value)}
                  placeholder="Contoh: 1000 atau 2500"
                  className={inputCls}
                />
              </Field>
            )}

            <Field label="Keterangan">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Makan siang"
                className={inputCls}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setShowTxModal(false)}>
                Batal
              </Btn>
              <Btn type="submit" variant="ink">
                Simpan transaksi
              </Btn>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Tambah Dompet */}
      {showWalletModal && (
        <Modal
          title="Buka Dompet Baru"
          subtitle="Bank, E-Wallet, Tunai, atau Kartu Kredit"
          pose="coins"
          onClose={() => setShowWalletModal(false)}
        >
          <form onSubmit={handleSaveWallet} className="space-y-4">
            <Field label="Nama dompet">
              <input
                type="text"
                required
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="Contoh: Mandiri, OVO, DANA, Seabank"
                className={inputCls}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jenis dompet">
                <select
                  value={wType}
                  onChange={(e) => setWType(e.target.value as WalletType)}
                  className={inputCls}
                >
                  <option value="bank">Rekening Bank</option>
                  <option value="ewallet">E-Wallet</option>
                  <option value="cash">Tunai (Cash)</option>
                  <option value="credit_card">Kartu Kredit</option>
                </select>
              </Field>
              <Field label="Saldo awal (Rp)">
                <input
                  type="number"
                  value={wBalance}
                  onChange={(e) => setWBalance(e.target.value)}
                  placeholder="0"
                  className={inputCls}
                />
              </Field>
            </div>
            <Field label="Warna tiket dompet">
              <div className="flex gap-2.5 pt-1">
                {WALLET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setWColor(c)}
                    className={`h-8 w-8 rounded-xl border-2 border-ink transition ${
                      wColor === c ? '-translate-y-1 shadow-[2px_2px_0_#16161D]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setShowWalletModal(false)}>
                Batal
              </Btn>
              <Btn type="submit" variant="blue">
                Simpan dompet
              </Btn>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Rekonsiliasi Saldo */}
      {reconcileWallet && (
        <Modal
          title={`Samakan Saldo ${reconcileWallet.name}`}
          subtitle="Masukkan angka asli di m-banking atau dompet fisikmu"
          width="sm"
          onClose={() => { if (!savingBalance) setReconcileWallet(null); }}
        >
          <form onSubmit={handleReconcile} className="space-y-4">
            <Field label="Saldo sebenarnya saat ini (Rp)">
              <input
                type="text"
                inputMode="numeric"
                disabled={savingBalance}
                required
                value={reconcileValue}
                onChange={(e) => setReconcileValue(e.target.value)}
                className={`${inputCls} tabular-nums text-base`}
              />
            </Field>
            {balanceError && <p role="alert" className="text-sm font-bold text-merah">{balanceError}</p>}
            <div className="flex justify-end gap-2">
              <Btn variant="paper" disabled={savingBalance} onClick={() => setReconcileWallet(null)}>
                Batal
              </Btn>
              <Btn type="submit" variant="green" disabled={savingBalance}>
                {savingBalance ? 'Menyimpan…' : 'Perbarui saldo'}
              </Btn>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
