import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Calendar,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatShortDate } from '../lib/format';
import type { AssetClass, InvestmentPocket } from '../types/models';
import { Btn, Chip, EmptyState, Field, Modal, Money, PageBanner, SectionTitle, inputCls } from './ui';

const ASSET_LABELS: Record<AssetClass, { label: string; color: string; light?: boolean }> = {
  reksadana: { label: 'Reksa Dana', color: '#1E9E5A' },
  saham: { label: 'Saham', color: '#2346D8' },
  emas: { label: 'Emas', color: '#FFC21A', light: true },
  deposito: { label: 'Deposito', color: '#7CC242', light: true },
  sbn: { label: 'SBN / Obligasi', color: '#E0301E' },
  kripto: { label: 'Kripto', color: '#16161D' },
  lainnya: { label: 'Lainnya', color: '#5B6170' },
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

  // Form aksi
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
      { key: 'cash', label: 'Dompet Likuid', value: totalCash, color: '#2346D8' },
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
      <PageBanner
        tone="green"
        pose="plant"
        title="Kebun Investasi Manual"
        desc="Catat di mana saja uangmu ditanam — Bibit, Deposito, Emas, Saham, sampai Kripto. Tinggal update nilai sesekali tanpa pusing grafik bursa."
        actions={
          <Btn
            variant="yellow"
            onClick={() => setShowAddModal(true)}
            icon={<Plus className="h-4 w-4" />}
          >
            Tambah kantong investasi
          </Btn>
        }
      />

      {/* 3 Kartu Rekap Portofolio */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="kk-card bg-kuning p-5 text-ink">
          <p className="text-xs font-extrabold uppercase">Nilai Portofolio Saat Ini</p>
          <p className="mt-2 font-display text-4xl font-900 leading-none">
            <Money value={summary.totalCurrent} masked={privacyMode} />
          </p>
          <p className="mt-2 text-xs font-bold text-ink/80">
            Tersebar di {investmentPockets.length} kantong aktif
          </p>
        </div>

        <div className="kk-flat bg-white p-5">
          <p className="text-xs font-extrabold uppercase text-abu">Total Modal Ditaruh</p>
          <p className="mt-2 font-display text-4xl font-900 leading-none text-ink">
            <Money value={summary.totalPrincipal} masked={privacyMode} />
          </p>
          <p className="mt-2 text-xs font-bold text-abu">Akumulasi setoran bersih</p>
        </div>

        <div className="kk-flat flex items-start justify-between bg-white p-5">
          <div>
            <p className="text-xs font-extrabold uppercase text-abu">Selisih Untung / Rugi</p>
            <p
              className={`mt-2 font-display text-4xl font-900 leading-none ${
                summary.gain >= 0 ? 'text-hijau' : 'text-merah'
              }`}
            >
              <Money value={summary.gain} masked={privacyMode} sign />
            </p>
            <p className="mt-2 text-xs font-bold text-abu">Dibandingkan modal awal</p>
          </div>
          <span className={`kk-stamp ${summary.gain >= 0 ? 'text-hijau' : 'text-merah'}`}>
            <TrendingUp className="mr-1 inline h-4 w-4" />
            {summary.gain >= 0 ? '+' : ''}
            {summary.gainPct.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Pita Sebaran Harta */}
      <div className="kk-card bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-900 uppercase">
            Peta Sebaran Harta (Dompet + Investasi)
          </h2>
          <Chip tone="ink">
            Total: <Money value={summary.grandTotal} masked={privacyMode} />
          </Chip>
        </div>

        <div className="mt-3 flex h-5 w-full overflow-hidden rounded-xl border-2 border-ink bg-wall">
          {summary.slices.map((s) => {
            const pct = summary.grandTotal > 0 ? (s.value / summary.grandTotal) * 100 : 0;
            if (pct <= 0) return null;
            return (
              <div
                key={s.key}
                className="border-r border-ink last:border-r-0"
                style={{ width: `${pct}%`, backgroundColor: s.color }}
                title={`${s.label}: ${pct.toFixed(1)}%`}
              />
            );
          })}
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {summary.slices.map((s) => {
            const pct = summary.grandTotal > 0 ? (s.value / summary.grandTotal) * 100 : 0;
            return (
              <span key={s.key} className="kk-chip bg-wall text-ink">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-ink"
                  style={{ backgroundColor: s.color }}
                />
                {s.label} ({pct.toFixed(1)}%)
              </span>
            );
          })}
        </div>
      </div>

      {/* Kartu Kantong Investasi */}
      <section>
        <SectionTitle title="Daftar Kantong Investasi" />
        {investmentPockets.length === 0 ? (
          <EmptyState
            pose="plant"
            title="Kebun investasimu masih kosong"
            desc="Catat di mana kamu menaruh tabungan atau aset (Bibit, Deposito, Emas, Saham) supaya tidak pernah lupa."
            action={
              <Btn variant="green" onClick={() => setShowAddModal(true)}>
                Tanam kantong pertama
              </Btn>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {investmentPockets.map((pocket) => {
              const diff = pocket.current_value - pocket.principal_amount;
              const diffPct =
                pocket.principal_amount > 0 ? (diff / pocket.principal_amount) * 100 : 0;
              const meta = ASSET_LABELS[pocket.asset_class];

              return (
                <div
                  key={pocket.id}
                  className="kk-card flex flex-col justify-between overflow-hidden bg-white"
                >
                  <div>
                    {/* Pita Kepala Instrumen */}
                    <div
                      className="flex items-center justify-between border-b-2 border-ink px-4 py-2.5"
                      style={{
                        backgroundColor: meta.color,
                        color: meta.light ? '#16161D' : '#FFFFFF',
                      }}
                    >
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase">
                        <span>{meta.label}</span>
                        <span>•</span>
                        <span>{pocket.platform}</span>
                      </div>
                      <button
                        onClick={() => deleteInvestmentPocket(pocket.id)}
                        className="rounded-lg border-[1.5px] border-ink bg-white p-1 text-ink hover:bg-merah hover:text-white"
                        title="Hapus kantong investasi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="p-5">
                      <h3 className="font-display text-2xl font-900 leading-tight text-ink">
                        {pocket.name}
                      </h3>

                      <div className="mt-3.5 grid grid-cols-2 gap-3 rounded-xl border-2 border-ink bg-wall p-3.5">
                        <div>
                          <p className="text-[11px] font-extrabold uppercase text-abu">
                            Nilai Sekarang
                          </p>
                          <p className="mt-1 font-display text-2xl font-900 leading-none text-ink">
                            <Money value={pocket.current_value} masked={privacyMode} />
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-extrabold uppercase text-abu">
                            Modal Ditaruh
                          </p>
                          <p className="mt-1 font-display text-2xl font-800 leading-none text-ink/80">
                            <Money value={pocket.principal_amount} masked={privacyMode} />
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                        <Chip tone={diff >= 0 ? 'green' : 'red'}>
                          <Money value={diff} masked={privacyMode} sign /> (
                          {diff >= 0 ? '+' : ''}
                          {diffPct.toFixed(1)}%)
                        </Chip>
                        <span className="text-abu">
                          Cek terakhir {formatShortDate(pocket.last_valued_at)}
                        </span>
                      </div>

                      {pocket.maturity_date && (
                        <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border-2 border-ink bg-kuning/45 px-3 py-1 text-xs font-extrabold text-ink">
                          <Calendar className="h-3.5 w-3.5" />
                          Jatuh tempo: {formatShortDate(pocket.maturity_date)}
                        </div>
                      )}

                      {pocket.notes && (
                        <p className="mt-2.5 text-xs font-semibold text-abu">{pocket.notes}</p>
                      )}
                    </div>
                  </div>

                  {/* Baris Tombol Aksi */}
                  <div className="grid grid-cols-3 gap-2 border-t-2 border-ink bg-wall p-3.5">
                    <Btn
                      size="sm"
                      variant="green"
                      onClick={() => openAction(pocket, 'deposit')}
                      icon={<ArrowDownToLine className="h-3.5 w-3.5" />}
                    >
                      Setor
                    </Btn>
                    <Btn
                      size="sm"
                      variant="yellow"
                      onClick={() => openAction(pocket, 'valuation_update')}
                      icon={<RefreshCw className="h-3.5 w-3.5" />}
                    >
                      Update
                    </Btn>
                    <Btn
                      size="sm"
                      variant="paper"
                      onClick={() => openAction(pocket, 'withdraw')}
                      icon={<ArrowUpFromLine className="h-3.5 w-3.5" />}
                    >
                      Tarik
                    </Btn>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Tambah Kantong Investasi */}
      {showAddModal && (
        <Modal
          title="Tanam Kantong Investasi"
          subtitle="Catat tempat kamu menaruh tabungan & aset"
          pose="plant"
          onClose={() => setShowAddModal(false)}
        >
          <form onSubmit={handleAddPocket} className="space-y-3.5">
            <Field label="Nama instrumen / aset">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Reksa Dana Pasar Uang / Emas 5g / BBCA"
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Taruh di platform mana?">
                <input
                  type="text"
                  required
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  placeholder="Bibit, Stockbit, Pegadaian..."
                  className={inputCls}
                />
              </Field>
              <Field label="Jenis aset">
                <select
                  value={assetClass}
                  onChange={(e) => setAssetClass(e.target.value as AssetClass)}
                  className={inputCls}
                >
                  {Object.entries(ASSET_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Nominal ditaruh saat ini (Rp)">
              <input
                type="number"
                required
                min="0"
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
                placeholder="Contoh: 5000000"
                className={`${inputCls} tabular-nums text-base`}
              />
            </Field>

            <div className="rounded-xl border-2 border-ink bg-wall p-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-ink">
                <input
                  type="checkbox"
                  checked={deductFromWallet}
                  onChange={(e) => setDeductFromWallet(e.target.checked)}
                  className="h-4 w-4"
                />
                Potong saldo dari dompet sekarang (untuk setoran baru)
              </label>
              {deductFromWallet && (
                <select
                  value={sourceWalletId}
                  onChange={(e) => setSourceWalletId(e.target.value)}
                  className={`${inputCls} mt-2.5 text-xs`}
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      Potong dari {w.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <Field label="Tanggal jatuh tempo (opsional, Deposito/SBN)">
              <input
                type="date"
                value={maturityDate}
                onChange={(e) => setMaturityDate(e.target.value)}
                className={inputCls}
              />
            </Field>

            <Field label="Catatan">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Dana darurat / tabungan rumah"
                className={inputCls}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setShowAddModal(false)}>
                Batal
              </Btn>
              <Btn type="submit" variant="green">
                Simpan investasi
              </Btn>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Aksi Investasi */}
      {actionModal && (
        <Modal
          title={
            actionModal.action === 'deposit'
              ? 'Setor / Top-up'
              : actionModal.action === 'withdraw'
                ? 'Tarik Dana'
                : 'Update Nilai Terkini'
          }
          subtitle={`${actionModal.pocket.name} • ${actionModal.pocket.platform}`}
          pose="plant"
          width="sm"
          onClose={() => setActionModal(null)}
        >
          <form onSubmit={handleSubmitAction} className="space-y-3.5">
            <Field
              label={
                actionModal.action === 'valuation_update'
                  ? 'Saldo terbaru di aplikasi investasimu (Rp)'
                  : 'Nominal (Rp)'
              }
            >
              <input
                type="number"
                required
                min="0"
                value={actAmount}
                onChange={(e) => setActAmount(e.target.value)}
                className={`${inputCls} tabular-nums text-base`}
              />
            </Field>

            {actionModal.action !== 'valuation_update' && (
              <div className="rounded-xl border-2 border-ink bg-wall p-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-ink">
                  <input
                    type="checkbox"
                    checked={actLinkWallet}
                    onChange={(e) => setActLinkWallet(e.target.checked)}
                    className="h-4 w-4"
                  />
                  {actionModal.action === 'deposit'
                    ? 'Potong dari dompet'
                    : 'Masukkan dana ke dompet'}
                </label>
                {actLinkWallet && (
                  <select
                    value={actWalletId}
                    onChange={(e) => setActWalletId(e.target.value)}
                    className={`${inputCls} mt-2 text-xs`}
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

            <Field label="Catatan (opsional)">
              <input
                type="text"
                value={actNote}
                onChange={(e) => setActNote(e.target.value)}
                placeholder="Contoh: DCA bulan ini / cek saldo akhir bulan"
                className={inputCls}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setActionModal(null)}>
                Batal
              </Btn>
              <Btn type="submit" variant="green">
                Simpan
              </Btn>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
