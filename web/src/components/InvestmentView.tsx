import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Calendar,
  PiggyBank,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, formatShortDate } from '../lib/format';
import type { AssetClass, InvestmentPocket } from '../types/models';

const ASSET_LABELS: Record<AssetClass, { label: string; color: string }> = {
  reksadana: { label: 'Reksa Dana', color: '#143D32' },
  saham: { label: 'Saham', color: '#2563EB' },
  emas: { label: 'Emas', color: '#CA8A04' },
  deposito: { label: 'Deposito', color: '#0891B2' },
  sbn: { label: 'SBN / Obligasi', color: '#7C3AED' },
  kripto: { label: 'Kripto', color: '#EA580C' },
  lainnya: { label: 'Lainnya', color: '#64748B' },
};

export const InvestmentView: React.FC = () => {
  const {
    wallets,
    investmentPockets,
    privacyMode,
    addInvestmentPocket,
    recordInvestmentAction,
    deleteInvestmentPocket,
  } = useStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [actionModal, setActionModal] = useState<{
    pocket: InvestmentPocket;
    action: 'deposit' | 'withdraw' | 'valuation_update' | 'yield';
  } | null>(null);

  // Form kantong baru
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState('');
  const [assetClass, setAssetClass] = useState<AssetClass>('reksadana');
  const [initialAmount, setInitialAmount] = useState('');
  const [deductFromWallet, setDeductFromWallet] = useState(false);
  const [sourceWalletId, setSourceWalletId] = useState(wallets[0]?.id || '');
  const [maturityDate, setMaturityDate] = useState('');
  const [notes, setNotes] = useState('');

  // Form aksi (Setor / Tarik / Update Nilai / Bagi Hasil)
  const [actAmount, setActAmount] = useState('');
  const [actWalletId, setActWalletId] = useState(wallets[0]?.id || '');
  const [actLinkWallet, setActLinkWallet] = useState(true);
  const [actNote, setActNote] = useState('');

  const summary = useMemo(() => {
    const totalPrincipal = investmentPockets.reduce((s, p) => s + p.principal_amount, 0);
    const totalCurrent = investmentPockets.reduce((s, p) => s + p.current_value, 0);
    const gain = totalCurrent - totalPrincipal;
    const gainPct = totalPrincipal > 0 ? (gain / totalPrincipal) * 100 : 0;

    const totalCash = wallets.reduce((s, w) => s + w.balance, 0);
    const grandTotal = totalCash + totalCurrent;

    const slices: Array<{ key: string; label: string; value: number; color: string }> = [
      { key: 'cash', label: 'Dompet Likuid', value: totalCash, color: '#0F172A' },
    ];
    const byClass = new Map<AssetClass, number>();
    investmentPockets.forEach((p) => {
      byClass.set(p.asset_class, (byClass.get(p.asset_class) || 0) + p.current_value);
    });
    byClass.forEach((val, cls) => {
      slices.push({
        key: cls,
        label: ASSET_LABELS[cls].label,
        value: val,
        color: ASSET_LABELS[cls].color,
      });
    });

    return { totalPrincipal, totalCurrent, gain, gainPct, grandTotal, slices };
  }, [investmentPockets, wallets]);

  const handleAddPocket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !platform.trim()) return;
    await addInvestmentPocket({
      name: name.trim(),
      platform: platform.trim(),
      asset_class: assetClass,
      initial_amount: Number(initialAmount) || 0,
      source_wallet_id: deductFromWallet ? sourceWalletId : null,
      maturity_date: maturityDate || null,
      notes: notes.trim(),
    });
    setName('');
    setPlatform('');
    setInitialAmount('');
    setMaturityDate('');
    setNotes('');
    setShowAddModal(false);
  };

  const openAction = (
    pocket: InvestmentPocket,
    action: 'deposit' | 'withdraw' | 'valuation_update' | 'yield'
  ) => {
    setActionModal({ pocket, action });
    setActAmount(action === 'valuation_update' ? String(pocket.current_value) : '');
    setActWalletId(wallets[0]?.id || '');
    setActLinkWallet(action !== 'valuation_update');
    setActNote('');
  };

  const handleSubmitAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    const val = Number(actAmount);
    if (Number.isNaN(val) || val < 0) return;

    await recordInvestmentAction({
      pocket_id: actionModal.pocket.id,
      action: actionModal.action,
      amount: val,
      wallet_id:
        actionModal.action !== 'valuation_update' && actLinkWallet ? actWalletId || null : null,
      note: actNote.trim(),
    });
    setActionModal(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Portofolio Investasi</h1>
          <p className="text-sm text-slate-500">
            Catat sederhana di mana saja kamu menaruh uang: Bibit, Deposito, Emas, Saham, hingga Kripto.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#143D32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f2f26]"
        >
          <Plus className="h-4 w-4" />
          Tambah kantong investasi
        </button>
      </div>

      {/* Ringkasan Portofolio */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl bg-[#143D32] p-5 text-white">
          <p className="text-xs text-emerald-100/80">Total nilai investasi saat ini</p>
          <p className="tabular-nums mt-2 text-2xl font-bold">
            {formatRupiah(summary.totalCurrent, privacyMode)}
          </p>
          <p className="mt-1 text-xs text-emerald-200/90">
            Tersebar di {investmentPockets.length} kantong / platform
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <p className="text-xs text-slate-500">Total modal ditaruh</p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {formatRupiah(summary.totalPrincipal, privacyMode)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Akumulasi setoran bersih</p>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Estimasi untung / rugi</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p
            className={`tabular-nums mt-2 text-2xl font-bold ${
              summary.gain >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {summary.gain >= 0 ? '+' : ''}
            {formatRupiah(summary.gain, privacyMode)}
          </p>
          <p className="tabular-nums mt-1 text-xs font-semibold text-slate-600">
            {summary.gain >= 0 ? '+' : ''}
            {summary.gainPct.toFixed(2)}% dari total modal
          </p>
        </div>
      </div>

      {/* Bar Alokasi Aset Keseluruhan */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">Alokasi total kekayaan (Dompet + Investasi)</h2>
          <span className="tabular-nums text-xs font-semibold text-slate-600">
            Total: {formatRupiah(summary.grandTotal, privacyMode)}
          </span>
        </div>

        <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
          {summary.slices.map((s) => {
            const pct = summary.grandTotal > 0 ? (s.value / summary.grandTotal) * 100 : 0;
            if (pct <= 0) return null;
            return (
              <div
                key={s.key}
                style={{ width: `${pct}%`, backgroundColor: s.color }}
                title={`${s.label}: ${pct.toFixed(1)}%`}
              />
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
          {summary.slices.map((s) => {
            const pct = summary.grandTotal > 0 ? (s.value / summary.grandTotal) * 100 : 0;
            return (
              <div key={s.key} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="font-medium text-slate-700">{s.label}</span>
                <span className="tabular-nums text-slate-500">({pct.toFixed(1)}%)</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Kartu Kantong Investasi */}
      {investmentPockets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <PiggyBank className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700">Belum ada kantong investasi.</p>
          <p className="mt-1 text-xs text-slate-500">
            Catat di mana kamu menaruh dana (Bibit, Deposito, Emas, Saham, dll) agar selalu terpantau.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {investmentPockets.map((pocket) => {
            const diff = pocket.current_value - pocket.principal_amount;
            const diffPct = pocket.principal_amount > 0 ? (diff / pocket.principal_amount) * 100 : 0;
            const meta = ASSET_LABELS[pocket.asset_class];

            return (
              <div
                key={pocket.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          {meta.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">{pocket.platform}</span>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-slate-900">{pocket.name}</h3>
                    </div>
                    <button
                      onClick={() => deleteInvestmentPocket(pocket.id)}
                      className="rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-600"
                      title="Hapus kantong investasi"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F7F8FA] p-3.5">
                    <div>
                      <p className="text-[11px] text-slate-500">Nilai saat ini</p>
                      <p className="tabular-nums mt-0.5 text-base font-bold text-slate-900">
                        {formatRupiah(pocket.current_value, privacyMode)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Modal ditaruh</p>
                      <p className="tabular-nums mt-0.5 text-base font-semibold text-slate-700">
                        {formatRupiah(pocket.principal_amount, privacyMode)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={`tabular-nums font-semibold ${
                        diff >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {diff >= 0 ? '+' : ''}
                      {formatRupiah(diff, privacyMode)} ({diff >= 0 ? '+' : ''}
                      {diffPct.toFixed(1)}%)
                    </span>
                    <span className="text-slate-400">
                      Diperbarui {formatShortDate(pocket.last_valued_at)}
                    </span>
                  </div>

                  {pocket.maturity_date && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
                      <Calendar className="h-3.5 w-3.5" />
                      Jatuh tempo: {formatShortDate(pocket.maturity_date)}
                    </p>
                  )}

                  {pocket.notes && (
                    <p className="mt-2 text-xs text-slate-500">{pocket.notes}</p>
                  )}
                </div>

                {/* Tombol Aksi Cepat */}
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3.5">
                  <button
                    onClick={() => openAction(pocket, 'deposit')}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#E7F3EE] px-2.5 py-2 text-xs font-semibold text-[#143D32] hover:bg-emerald-100"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    Setor
                  </button>
                  <button
                    onClick={() => openAction(pocket, 'valuation_update')}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Update nilai
                  </button>
                  <button
                    onClick={() => openAction(pocket, 'withdraw')}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowUpFromLine className="h-3.5 w-3.5" />
                    Tarik
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah Kantong Investasi */}
      {showAddModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Tambah kantong investasi</h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddPocket} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama instrumen / aset
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Reksa Dana Pasar Uang / Emas 5g / Saham BBCA"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Taruh di platform mana?
                  </label>
                  <input
                    type="text"
                    required
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    placeholder="Bibit, Stockbit, Pegadaian..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis aset</label>
                  <select
                    value={assetClass}
                    onChange={(e) => setAssetClass(e.target.value as AssetClass)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  >
                    {Object.entries(ASSET_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nominal ditaruh saat ini (Rp)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={initialAmount}
                  onChange={(e) => setInitialAmount(e.target.value)}
                  placeholder="Contoh: 5000000"
                  className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-bold"
                />
              </div>

              <div className="rounded-xl bg-[#F7F8FA] p-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={deductFromWallet}
                    onChange={(e) => setDeductFromWallet(e.target.checked)}
                    className="h-4 w-4 accent-[#143D32]"
                  />
                  Potong saldo dari dompet sekarang (untuk setoran baru)
                </label>
                {deductFromWallet && (
                  <select
                    value={sourceWalletId}
                    onChange={(e) => setSourceWalletId(e.target.value)}
                    className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        Potong dari {w.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal jatuh tempo (opsional, untuk Deposito/SBN)
                </label>
                <input
                  type="date"
                  value={maturityDate}
                  onChange={(e) => setMaturityDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Catatan</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Untuk dana darurat / tujuan DP rumah"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#143D32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f2f26]"
                >
                  Simpan investasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Aksi Investasi (Setor / Tarik / Update Nilai) */}
      {actionModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              {actionModal.action === 'deposit'
                ? 'Setor / Top-up'
                : actionModal.action === 'withdraw'
                  ? 'Tarik dana'
                  : 'Update nilai terkini'}{' '}
              • {actionModal.pocket.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500">{actionModal.pocket.platform}</p>

            <form onSubmit={handleSubmitAction} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {actionModal.action === 'valuation_update'
                    ? 'Nilai saldo terbaru di aplikasi (Rp)'
                    : 'Nominal (Rp)'}
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={actAmount}
                  onChange={(e) => setActAmount(e.target.value)}
                  className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-bold"
                />
              </div>

              {actionModal.action !== 'valuation_update' && (
                <div className="rounded-xl bg-[#F7F8FA] p-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={actLinkWallet}
                      onChange={(e) => setActLinkWallet(e.target.checked)}
                      className="h-4 w-4 accent-[#143D32]"
                    />
                    {actionModal.action === 'deposit'
                      ? 'Potong dari dompet'
                      : 'Masukkan dana ke dompet'}
                  </label>
                  {actLinkWallet && (
                    <select
                      value={actWalletId}
                      onChange={(e) => setActWalletId(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Catatan (opsional)</label>
                <input
                  type="text"
                  value={actNote}
                  onChange={(e) => setActNote(e.target.value)}
                  placeholder="Contoh: DCA bulan ini / cek nilai akhir bulan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActionModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#143D32] px-5 py-2 text-sm font-semibold text-white"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
