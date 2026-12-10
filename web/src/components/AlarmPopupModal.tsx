import React from 'react';
import { BellRing, CheckCircle2, Clock, CreditCard, Volume2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatTime } from '../lib/format';
import { Btn, Chip, Mascot, Money } from './ui';

export const AlarmPopupModal: React.FC = () => {
  const { activeAlarm, acknowledgeAlarm, snoozeAlarm, payLinkedTask, wallets, privacyMode } = useStore();

  if (!activeAlarm) return null;

  const { reminder, task } = activeAlarm;
  const linkedWallet = wallets.find((w) => w.id === task.linked_wallet_id);

  return (
    <div
      className="kk-overlay z-50"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarm-title"
    >
      <div className="kk-card kk-pop relative w-full max-w-md overflow-hidden">
        {/* Pita peringatan kuning-hitam di bibir atas */}
        <div
          className="h-3 w-full border-b-2 border-ink"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, #FFC21A 0 12px, #16161D 12px 24px)',
          }}
        />

        {/* Header Merah Kalender + Maskot Cika Alarm */}
        <div className="kk-dots-light relative flex items-center justify-between gap-3 border-b-2 border-ink bg-merah px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <Mascot pose="alarm" className="kk-wiggle -my-3 h-20 w-20 shrink-0" />
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-kuning px-2.5 py-0.5 text-[11px] font-extrabold text-ink">
                <Volume2 className="h-3.5 w-3.5" />
                ALARM ANTI-LUPA
              </div>
              <p className="mt-1 font-display text-2xl font-900 leading-none">
                Waktunya cek agenda!
              </p>
              <p className="mt-1 text-xs font-semibold text-white/90">
                {task.start_at ? `Jadwal pukul ${formatTime(task.start_at)}` : 'Pengingat aktif'}
                {reminder.is_persistent ? ` • Bunyi ulang tiap ${reminder.snooze_interval_min} mnt` : ''}
              </p>
            </div>
          </div>

          <button
            onClick={() => acknowledgeAlarm(reminder.id, false)}
            className="self-start rounded-lg border-2 border-ink bg-white p-1.5 text-ink hover:bg-kuning"
            aria-label="Tutup pengingat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Isi Agenda */}
        <div className="bg-white px-5 py-5">
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
            <Chip
              tone={
                task.priority === 'critical'
                  ? 'red'
                  : task.priority === 'high'
                    ? 'yellow'
                    : 'blue'
              }
            >
              <BellRing className="h-3 w-3" />
              Prioritas{' '}
              {task.priority === 'critical'
                ? 'Kritis'
                : task.priority === 'high'
                  ? 'Tinggi'
                  : 'Normal'}
            </Chip>
            <Chip tone="paper">{task.category_tag}</Chip>
            {reminder.nag_count > 0 && (
              <Chip tone="ink">Panggilan ke-{reminder.nag_count + 1}</Chip>
            )}
          </div>

          <h2 id="alarm-title" className="font-display text-3xl font-900 leading-tight text-ink">
            {task.title}
          </h2>

          {task.notes && (
            <p className="mt-2 rounded-xl border-2 border-dashed border-ink/25 bg-wall px-3.5 py-2.5 text-sm font-medium text-ink/80">
              {task.notes}
            </p>
          )}

          {/* Kupon Tiket Tagihan Terhubung */}
          {task.task_type === 'bill' && task.linked_amount && task.linked_amount > 0 && (
            <div className="kk-ticket mt-4 bg-kuning/30 px-5 py-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-ink/75">
                <span>Kupon bayar cepat</span>
                {linkedWallet && <span>Dompet: {linkedWallet.name}</span>}
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-xs font-bold">Nominal tagihan</span>
                <Money
                  value={task.linked_amount}
                  masked={privacyMode}
                  className="font-display text-3xl font-900 text-ink"
                />
              </div>
              <Btn
                variant="green"
                onClick={() => payLinkedTask(task)}
                icon={<CreditCard className="h-4 w-4" />}
                className="mt-3 w-full"
              >
                Bayar tagihan
              </Btn>
            </div>
          )}

          {/* Tombol Aksi Utama */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <Btn
              variant="ink"
              onClick={() => acknowledgeAlarm(reminder.id, true)}
              icon={<CheckCircle2 className="h-4 w-4" />}
              className="col-span-2 py-3 text-sm"
            >
              Tandai selesai
            </Btn>
            {!reminder.id.startsWith('test-rem-') && <><Btn
              variant="yellow"
              onClick={() => snoozeAlarm(reminder.id, 10)}
              icon={<Clock className="h-4 w-4" />}
            >
              Tunda 10 mnt
            </Btn>
            <Btn
              variant="paper"
              onClick={() => snoozeAlarm(reminder.id, 60)}
              icon={<Clock className="h-4 w-4 text-biru" />}
            >
              Tunda 1 jam
            </Btn></>}
          </div>
        </div>
      </div>
    </div>
  );
};
