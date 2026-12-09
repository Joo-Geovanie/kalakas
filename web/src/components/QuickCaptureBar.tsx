import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarPlus, Check, Wallet, Zap } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatTime, parseQuickCapture } from '../lib/format';
import { Btn, Chip, Money } from './ui';

const EXAMPLES = [
  'Kopi susu 28rb gopay',
  'Makan siang 35rb cash',
  'Bayar listrik besok 19:00 !kritis',
  'Gaji masuk 8.5jt bca',
];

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
        `${preview.txType === 'income' ? 'Pemasukan' : 'Pengeluaran'} tercatat ke dompet ${matchedWallet.name}!`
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
      setFeedback(`Agenda "${preview.title}" masuk kalender + alarm!`);
    }

    setInput('');
    window.setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className="kk-card relative overflow-hidden bg-white">
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg border-2 border-ink bg-kuning px-2.5 py-0.5 font-display text-base font-900">
              <Zap className="h-3.5 w-3.5" />
              CATAT KILAT 1-BARIS
            </span>
            <span className="text-xs font-bold text-abu">
              Ketik uang atau jadwal seperti chat biasa
            </span>
          </div>
          {feedback && !preview && (
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-cicak px-2.5 py-0.5 text-xs font-extrabold text-ink">
              <Check className="h-3.5 w-3.5" />
              {feedback}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Tulis di sini... misal "Nasi padang 32rb gopay" atau "Rapat tim besok 10:00 !penting"'
            className="w-full flex-1 px-4 py-3 text-sm"
          />
          <Btn
            type="submit"
            variant="blue"
            disabled={!preview}
            icon={<ArrowRight className="h-4 w-4" />}
            className="py-3 sm:px-5"
          >
            Catat sekarang
          </Btn>
        </form>

        {/* Contoh klik cepat supaya tidak kosong kaku */}
        {!preview && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-extrabold text-abu">Contoh klik:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setInput(ex)}
                className="rounded-full border-[1.5px] border-dashed border-ink/40 bg-wall px-2.5 py-0.5 text-[11px] font-bold text-ink transition hover:border-solid hover:border-ink hover:bg-kuning/40"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {/* Pratinjau cerdas hasil baca otomatis */}
        {preview && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-ink bg-kuning/25 px-3.5 py-2.5 text-xs font-bold">
            {preview.kind === 'transaction' ? (
              <>
                <Chip tone={preview.txType === 'income' ? 'green' : 'red'}>
                  <Wallet className="h-3 w-3" />
                  {preview.txType === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                </Chip>
                <Money
                  value={preview.amount || 0}
                  className="font-display text-xl font-900 text-ink"
                />
                <span>untuk &ldquo;{preview.title}&rdquo;</span>
                <Chip tone="paper">
                  Dompet: {preview.walletHint ? preview.walletHint.toUpperCase() : wallets[0]?.name || 'Utama'}
                </Chip>
              </>
            ) : (
              <>
                <Chip tone="blue">
                  <CalendarPlus className="h-3 w-3" />
                  Agenda + Alarm
                </Chip>
                <span className="text-sm font-extrabold text-ink">{preview.title}</span>
                {preview.dueAt && <Chip tone="paper">Pukul {formatTime(preview.dueAt)}</Chip>}
                {(preview.priority === 'high' || preview.priority === 'critical') && (
                  <Chip tone="red">Mode Anti-Lupa Aktif</Chip>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
