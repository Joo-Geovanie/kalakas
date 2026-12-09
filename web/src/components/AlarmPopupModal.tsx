import React from 'react';
import { BellRing, CheckCircle2, Clock, CreditCard, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, formatTime } from '../lib/format';

export const AlarmPopupModal: React.FC = () => {
  const { activeAlarm, acknowledgeAlarm, snoozeAlarm, payLinkedTask, wallets, privacyMode } = useStore();

  if (!activeAlarm) return null;

  const { reminder, task } = activeAlarm;
  const linkedWallet = wallets.find((w) => w.id === task.linked_wallet_id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarm-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-2xl">
        {/* Header Alarm */}
        <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
              <BellRing className="h-5 w-5 animate-bounce" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950">Pengingat Anti-Lupa</p>
              <p className="text-xs text-amber-800">
                {task.start_at ? `Jadwal pukul ${formatTime(task.start_at)}` : 'Pengingat aktif'}
                {reminder.is_persistent ? ` • Ulang tiap ${reminder.snooze_interval_min} mnt` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={() => acknowledgeAlarm(reminder.id, false)}
            className="rounded-lg p-1.5 text-amber-800 hover:bg-amber-200/60"
            aria-label="Tutup pengingat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Isi Agenda */}
        <div className="px-5 py-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                task.priority === 'critical'
                  ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                  : task.priority === 'high'
                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                    : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
              }`}
            >
              Prioritas {task.priority === 'critical' ? 'Kritis' : task.priority === 'high' ? 'Tinggi' : 'Normal'}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {task.category_tag}
            </span>
          </div>

          <h2 id="alarm-title" className="text-lg font-bold leading-snug text-slate-900">
            {task.title}
          </h2>

          {task.notes && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{task.notes}</p>
          )}

          {/* Aksi Khusus Tagihan / Investasi Terhubung */}
          {task.task_type === 'bill' && task.linked_amount && task.linked_amount > 0 && (
            <div className="mt-4 rounded-xl border border-[#143D32]/15 bg-[#E7F3EE]/60 p-3.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Nominal tagihan</span>
                <span className="tabular-nums font-bold text-[#143D32]">
                  {formatRupiah(task.linked_amount, privacyMode)}
                </span>
              </div>
              {linkedWallet && (
                <p className="mt-1 text-xs text-slate-600">
                  Potong otomatis dari dompet <span className="font-semibold">{linkedWallet.name}</span>
                </p>
              )}
              <button
                onClick={() => payLinkedTask(task)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#143D32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f2f26]"
              >
                <CreditCard className="h-4 w-4" />
                Bayar sekarang & catat pengeluaran
              </button>
            </div>
          )}

          {/* Tombol Aksi Utama */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              onClick={() => acknowledgeAlarm(reminder.id, true)}
              className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              Tandai selesai
            </button>
            <button
              onClick={() => snoozeAlarm(reminder.id, 10)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Clock className="h-4 w-4 text-amber-600" />
              Tunda 10 mnt
            </button>
            <button
              onClick={() => snoozeAlarm(reminder.id, 60)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Clock className="h-4 w-4 text-blue-600" />
              Tunda 1 jam
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
