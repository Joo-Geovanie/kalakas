import cron from 'node-cron';
import type webpush from 'web-push';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { sendTelegramMessage, sendWebPush } from '../lib/push.js';

interface DueReminderRow {
  id: string;
  user_id: string;
  task_id: string;
  trigger_at: string;
  is_persistent: boolean;
  snooze_interval_min: number;
  nag_count: number;
  tasks: {
    title: string;
    notes: string;
    priority: string;
    task_type: string;
    status: string;
    linked_amount: number | null;
  } | null;
}

interface ChannelRow {
  id: string;
  channel_type: 'web_push' | 'fcm_android' | 'telegram';
  push_subscription: webpush.PushSubscription | null;
  telegram_chat_id: string | null;
}

/**
 * Worker 24/7 di Railway Pro:
 * 1. Mengecek antrean reminder jatuh tempo tiap menit.
 * 2. Mengirim Web Push (Desktop) & Telegram Bot (Multi-User) lengkap dengan tombol aksi.
 * 3. Otomatis menjadwal ulang nagging reminder jika belum diklik "Selesai".
 * 4. Secara alami menjaga Supabase Free Tier tetap aktif agar tidak terkena auto-pause 7 hari.
 */
export function startReminderCron(): void {
  cron.schedule('* * * * *', async () => {
    const sb = getSupabaseAdmin();
    if (!sb) return;

    const nowIso = new Date().toISOString();
    const { data, error } = await sb
      .from('reminders')
      .select(
        'id, user_id, task_id, trigger_at, is_persistent, snooze_interval_min, nag_count, tasks(title, notes, priority, task_type, status, linked_amount)'
      )
      .in('status', ['pending', 'snoozed'])
      .lte('trigger_at', nowIso)
      .limit(50);

    if (error) {
      console.error('[Cron] Gagal membaca reminders:', error.message);
      return;
    }

    const reminders = (data ?? []) as unknown as DueReminderRow[];
    if (reminders.length === 0) return;

    for (const rem of reminders) {
      if (!rem.tasks || rem.tasks.status === 'done' || rem.tasks.status === 'archived') {
        await sb.from('reminders').update({ status: 'cancelled' }).eq('id', rem.id);
        continue;
      }

      const { data: channels } = await sb
        .from('notification_channels')
        .select('id, channel_type, push_subscription, telegram_chat_id')
        .eq('user_id', rem.user_id)
        .eq('is_active', true);

      const activeChannels = (channels ?? []) as ChannelRow[];
      const nagLabel = rem.nag_count > 0 ? ` (Pengingat ke-${rem.nag_count + 1})` : '';
      const title = `Pengingat KalaKas${nagLabel}`;
      const body = rem.tasks.title;

      for (const ch of activeChannels) {
        if (ch.channel_type === 'web_push' && ch.push_subscription) {
          const result = await sendWebPush(ch.push_subscription, {
            title,
            body,
            taskId: rem.task_id,
            reminderId: rem.id,
            isPersistent: rem.is_persistent,
            url: '/?alarm=' + rem.task_id,
          });
          if (result.expired) {
            await sb
              .from('notification_channels')
              .update({ is_active: false })
              .eq('id', ch.id);
          }
        } else if (ch.channel_type === 'telegram' && ch.telegram_chat_id) {
          const tgText = [
            `<b>${title}</b>`,
            `📌 <b>${body}</b>`,
            rem.tasks.notes ? `📝 ${rem.tasks.notes}` : '',
            rem.is_persistent
              ? `⏰ <i>Mode Anti-Lupa aktif: akan mengingatkan ulang tiap ${rem.snooze_interval_min} menit sampai ditandai selesai.</i>`
              : '',
          ]
            .filter(Boolean)
            .join('\n');

          await sendTelegramMessage(ch.telegram_chat_id, tgText, [
            [
              { text: '✅ Tandai Selesai', callback_data: `done:${rem.task_id}:${rem.id}` },
              { text: '⏰ Tunda 10 mnt', callback_data: `snooze:${rem.id}:10` },
            ],
            [
              { text: '🕐 Tunda 1 jam', callback_data: `snooze:${rem.id}:60` },
              { text: '🔕 Matikan Pengingat', callback_data: `ack:${rem.id}` },
            ],
          ]);
        }
      }

      // Perbarui status reminder (Nagging vs Sekali kirim)
      if (rem.is_persistent && rem.nag_count < 12) {
        const nextTrigger = new Date(
          Date.now() + rem.snooze_interval_min * 60 * 1000
        ).toISOString();
        await sb
          .from('reminders')
          .update({
            status: 'snoozed',
            trigger_at: nextTrigger,
            nag_count: rem.nag_count + 1,
            last_sent_at: nowIso,
          })
          .eq('id', rem.id);
      } else {
        await sb
          .from('reminders')
          .update({
            status: 'sent',
            last_sent_at: nowIso,
          })
          .eq('id', rem.id);
      }
    }
  });

  console.log('[Cron] Reminder Anti-Lupa Worker aktif (interval tiap 1 menit).');
}
