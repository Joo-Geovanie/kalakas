import webpush from 'web-push';

const vapidPublic = process.env.VAPID_PUBLIC_KEY;
const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:admin@kalakas.app';

export const isWebPushConfigured = Boolean(vapidPublic && vapidPrivate);

if (isWebPushConfigured && vapidPublic && vapidPrivate) {
  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
}

export interface PushPayload {
  title: string;
  body: string;
  taskId?: string;
  reminderId?: string;
  isPersistent?: boolean;
  url?: string;
}

export async function sendWebPush(
  subscription: webpush.PushSubscription,
  payload: PushPayload
): Promise<{ ok: boolean; expired?: boolean; error?: string }> {
  if (!isWebPushConfigured) {
    return { ok: false, error: 'VAPID keys belum dikonfigurasi' };
  }
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
    return { ok: true };
  } catch (err: unknown) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      return { ok: false, expired: true, error: 'Subscription expired' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengirim Web Push',
    };
  }
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        reply_markup: inlineKeyboard
          ? { inline_keyboard: inlineKeyboard }
          : undefined,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function answerTelegramCallback(
  callbackQueryId: string,
  text: string
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text,
      }),
    });
  } catch {
    // Abaikan kegagalan ringan
  }
}
