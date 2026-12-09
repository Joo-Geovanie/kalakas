import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarPlus, Sparkles, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, formatTime, parseQuickCapture } from '../lib/format';

export const QuickCaptureBar: React.FC = () => {
  const { wallets, categories, addTask, addTransaction } = useStore();
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const preview = useMemo(() => parseQuickCapture(input), [input]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) return;

    if (preview.kind === 'transaction' && preview.amount) {
      const matchedWallet =
        (preview.walletHint
          ? wallets.find((w) => w.name.toLowerCase().includes(preview.walletHint!))
          : null) ?? wallets[0];

      if (!matchedWallet) return;

      const defaultCat = categories.find((c) => c.type === preview.txType);

      await addTransaction({
        type: preview.txType || 'expense',
        wallet_id: matchedWallet.id,
        category_id: defaultCat?.id ?? null,
        amount: preview.amount,
        note: preview.title,
      });
      setFeedback(
        `${preview.txType === 'income' ? 'Pemasukan' : 'Pengeluaran'} ${formatRupiah(preview.amount)} tercatat di ${matchedWallet.name}.`
      );
    } else {
      await addTask({
        title: preview.title,
        task_type: 'agenda',
        priority: preview.priority || 'medium',
        start_at: preview.dueAt || new Date().toISOString(),
        enableReminder: true,
        isPersistent: preview.priority === 'high' || preview.priority === 'critical',
      });
      setFeedback(`Agenda "${preview.title}" disimpan dengan pengingat.`);
    }

    setInput('');
    window.setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-3.5 shadow-2xs">
      <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E7F3EE] text-[#143D32]">
          <Sparkles className="h-4 w-4" />
        </div>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Catat cepat: "Kopi 28rb gopay" atau "Bayar listrik besok 19:00 !kritis"'
          className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!preview}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#143D32] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0f2f26] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Simpan
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* Pratinjau cerdas hasil parse sebelum di-Enter */}
      {preview && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
          {preview.kind === 'transaction' ? (
            <>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F3EE] px-2.5 py-0.5 font-semibold text-[#143D32]">
                <Wallet className="h-3 w-3" />
                {preview.txType === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </span>
              <span className="tabular-nums font-bold text-slate-900">
                {formatRupiah(preview.amount || 0)}
              </span>
              <span>• {preview.title}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                Dompet: {preview.walletHint ? preview.walletHint.toUpperCase() : wallets[0]?.name || 'Utama'}
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                <CalendarPlus className="h-3 w-3" />
                Agenda + Pengingat
              </span>
              <span className="font-semibold text-slate-900">{preview.title}</span>
              {preview.dueAt && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                  Pukul {formatTime(preview.dueAt)}
                </span>
              )}
              {(preview.priority === 'high' || preview.priority === 'critical') && (
                <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">
                  Mode Anti-Lupa aktif
                </span>
              )}
            </>
          )}
        </div>
      )}

      {feedback && !preview && (
        <p className="mt-2 text-xs font-medium text-[#143D32]">{feedback}</p>
      )}
    </div>
  );
};
