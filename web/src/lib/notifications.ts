import { Capacitor, ExceptionCode, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { API_URL, VAPID_PUBLIC_KEY } from './supabase';

export const isNativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const hasNativeNotifications = isNativeAndroid && Capacitor.isPluginAvailable('LocalNotifications');
const settings = registerPlugin<{ open(): Promise<void>; prepareBarChannel(): Promise<{ id: string }>; showDailyBar(options: { channelId: string; spending: string; workout: string; agenda: number }): Promise<void> }>('NotificationSettings');
export const openNotificationSettings = () => settings.open();
export const openExactAlarmSettings = () => LocalNotifications.changeExactNotificationSetting();
export async function androidStatus() {
  if (!hasNativeNotifications) return { message: 'Plugin notifikasi tidak tersedia. Perbarui APK.', granted: false, denied: false, exact: false };
  const [permission, precision] = await Promise.all([
    LocalNotifications.checkPermissions(), LocalNotifications.checkExactNotificationSetting(),
  ]);
  const denied = permission.display === 'denied';
  const exact = precision.exact_alarm !== 'granted';
  const message = denied ? 'Izin notifikasi ditolak.' : permission.display !== 'granted'
    ? 'Notifikasi belum diizinkan.' : exact ? 'Alarm presisi belum diizinkan.' : 'Notifikasi dan alarm presisi aktif.';
  return { message, granted: permission.display === 'granted', denied, exact };
}

let channels: Promise<void> | undefined;
export function prepareChannels() {
  if (!hasNativeNotifications) return Promise.resolve();
  return channels ??= LocalNotifications.createChannel({ id: 'kalakas_alarm', name: 'Alarm Pengingat',
      importance: 5, visibility: 1, sound: 'kalakas_alarm.wav', vibration: true, lights: true }).catch(error => {
    if (error.code === ExceptionCode.Unavailable) return; // Android < 8 has no channels.
    channels = undefined;
    throw error;
  });
}

let audio: AudioContext | undefined;
let chime: Promise<AudioBuffer> | undefined;
function loadChime(ctx: AudioContext) {
  return chime ??= fetch('/sounds/kalakas_alarm.wav').then(async response => {
    if (!response.ok) throw new Error('Suara pengingat belum tersedia.');
    return ctx.decodeAudioData(await response.arrayBuffer());
  }).catch(error => { chime = undefined; throw error; });
}
function unlockAudio() {
  const Context = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return;
  audio ??= new Context();
  void loadChime(audio).catch(() => {});
  void audio.resume().catch(() => {});
}
window.addEventListener('click', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

const PINNED_BAR_NOTIF_ID = 900001;
let quickBarInit: Promise<void> | undefined;

/**
 * Nada alarm halus via Web Audio API saat pop-up Anti-Lupa berbunyi di browser/desktop
 */
export function playAlarmSound(): void {
  const ctx = audio;
  if (!ctx || ctx.state !== 'running') return;
  void loadChime(ctx).then(buffer => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = () => source.disconnect();
    source.start();
  }).catch(() => {});
}

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (isNativeAndroid) {
    if (!hasNativeNotifications) return 'unsupported';
    await prepareChannels();
    const perm = await LocalNotifications.requestPermissions();
    return perm.display === 'granted' ? 'granted' : 'denied';
  }
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  const res = await Notification.requestPermission();
  return res === 'granted' ? 'granted' : 'denied';
}

/**
 * Daftarkan tombol aksi cepat pada bar notifikasi tempel Android (ala Mucuans!)
 * Tombol: "+ Catat Kas" | "Olahraga" | "+ Agenda"
 */
export async function initAndroidQuickBarListeners(): Promise<void> {
  if (!hasNativeNotifications) return;
  return quickBarInit ??= (async () => {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: 'KALAKAS_QUICK_BAR',
          actions: [
            { id: 'quick_tx', title: '+ Catat Kas', foreground: true },
            { id: 'quick_workout', title: 'Olahraga', foreground: true },
            { id: 'quick_task', title: '+ Agenda', foreground: true },
          ],
        },
      ],
    });

    await LocalNotifications.addListener('localNotificationActionPerformed', (ev) => {
      const actionId = ev.actionId;
      let targetTab: 'finance' | 'workout' | 'calendar' | 'today' = 'today';
      if (actionId === 'quick_tx') targetTab = 'finance';
      else if (actionId === 'quick_workout') targetTab = 'workout';
      else if (actionId === 'quick_task') targetTab = 'calendar';
      else if (ev.notification?.extra?.tab) targetTab = ev.notification.extra.tab;

      window.dispatchEvent(new CustomEvent('kalakas:quick-action', { detail: targetTab }));
    });
  })().catch(error => {
    quickBarInit = undefined;
    throw error;
  });
}

/**
 * Tampilkan / perbarui Bar Notifikasi Harian Tempel di laci notifikasi Android
 * (Menampilkan pengeluaran hari ini + status olahraga + sisa agenda + 3 tombol cepat!)
 */
let barQueue = Promise.resolve();

async function getBarChannel() {
  try {
    return (await settings.prepareBarChannel()).id;
  } catch (error) {
    if ((error as { code?: string }).code !== ExceptionCode.Unimplemented) throw error;
    // Previously installed APKs still use the original channel.
    await LocalNotifications.createChannel({ id: 'kalakas_bar', name: 'Bar Harian', importance: 2, vibration: false })
      .catch(e => { if (e.code !== ExceptionCode.Unavailable) throw e; });
    return 'kalakas_bar';
  }
}

export function syncPinnedDailyNotificationBar(opts: {
  enabled: boolean;
  todayExpenseFormatted: string;
  workoutSummary: string;
  pendingAgendaCount: number;
}): Promise<void> {
  const title = `Pengeluaran hari ini: ${opts.todayExpenseFormatted}`;
  const body = `Olahraga: ${opts.workoutSummary} • Agenda aktif: ${opts.pendingAgendaCount}`;

  if (!hasNativeNotifications) return Promise.resolve();
  barQueue = barQueue.catch(() => {}).then(async () => {
    if (!opts.enabled) {
      await LocalNotifications.removeDeliveredNotifications({ notifications: [{ id: PINNED_BAR_NOTIF_ID, title, body }] });
      return;
    }
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const promptKey = 'kalakas_bar_permission_asked';
      if (perm.display !== 'prompt' || localStorage.getItem(promptKey)) return;
      localStorage.setItem(promptKey, '1');
      const result = await LocalNotifications.requestPermissions();
      if (result.display !== 'granted') return;
      window.dispatchEvent(new Event('kalakas:permissions'));
    }
    const channelId = await getBarChannel();

    try {
      await settings.showDailyBar({ channelId, spending: opts.todayExpenseFormatted,
        workout: opts.workoutSummary, agenda: opts.pendingAgendaCount });
      return;
    } catch (error) {
      if ((error as { code?: string }).code !== ExceptionCode.Unimplemented) throw error;
    }
    const delivered = await LocalNotifications.getDeliveredNotifications();
    if (delivered.notifications.some(n => n.id === PINNED_BAR_NOTIF_ID && n.title === title && n.body === body)) return;
    await initAndroidQuickBarListeners();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: PINNED_BAR_NOTIF_ID,
          title,
          body,
          channelId,
          ongoing: true,
          autoCancel: false,
          actionTypeId: 'KALAKAS_QUICK_BAR',
          smallIcon: 'ic_stat_cika',
          largeIcon: 'ic_launcher',
          iconColor: '#E0301E',
          extra: { tab: 'today' },
        },
      ],
    });
  });
  return barQueue;
}

type AlarmPlan = { key: string; title: string; body: string; at?: string; time?: string };

function alarmId(key: string) {
  let hash = 2166136261;
  for (const ch of key) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return 1000000 + ((hash >>> 0) % 2146483647);
}

// Serialize native updates so older schedules cannot overwrite newer edits.
let alarmQueue = Promise.resolve();
export function syncDeviceAlarms(plans: AlarmPlan[]) {
  if (!hasNativeNotifications) return Promise.resolve();
  alarmQueue = alarmQueue.catch(() => {}).then(async () => {
    await prepareChannels();
    const { notifications } = await LocalNotifications.getPending();
    const desired = new Map(plans.filter(p => !p.at || Date.parse(p.at) > Date.now()).map(p => [alarmId(p.key), p]));
    const obsolete = notifications.filter(n => n.id !== PINNED_BAR_NOTIF_ID && !desired.has(n.id));
    if (obsolete.length) await LocalNotifications.cancel({ notifications: obsolete.map(({ id }) => ({ id })) });
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting();
    for (const [id, plan] of desired) {
      const signature = JSON.stringify([plan, exact_alarm]);
      if (notifications.some(n => n.id === id && n.extra?.signature === signature)) continue;
      const [hour, minute] = (plan.time || '').split(':').map(Number);
      await LocalNotifications.schedule({ notifications: [{
        id, title: plan.title, body: plan.body,
        schedule: plan.at ? { at: new Date(plan.at), allowWhileIdle: true }
          : { on: { hour, minute }, allowWhileIdle: true },
        channelId: 'kalakas_alarm', smallIcon: 'ic_stat_cika', sound: 'kalakas_alarm.wav',
        extra: { signature, tab: plan.time ? 'workout' : 'calendar' },
      }] });
    }
  });
  return alarmQueue;
}

export async function testNativeAlarm() {
  await prepareChannels();
  await LocalNotifications.schedule({ notifications: [{ id: 900002, title: 'Uji notifikasi',
    body: 'Pengingat KalaKas aktif.', channelId: 'kalakas_alarm', smallIcon: 'ic_stat_cika', sound: 'kalakas_alarm.wav' }] });
}

export function showBrowserPopupNotification(title: string, body: string): void {
  if (!isNativeAndroid && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/mascot/cika-head.png',
        requireInteraction: true,
      });
    } catch {
      // Fallback ke modal in-app
    }
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

export async function registerWebPush(
  accessToken?: string
): Promise<{ ok: boolean; message: string }> {
  if (isNativeAndroid) {
    if (!hasNativeNotifications) return { ok: false, message: (await androidStatus()).message };
    const p = await requestNotificationPermission();
    if (p === 'granted') await initAndroidQuickBarListeners();
    return {
      ok: p === 'granted',
      message:
        p === 'granted'
          ? (await androidStatus()).message
          : 'Izin notifikasi Android ditolak.',
    };
  }
  if (!('serviceWorker' in navigator) || !('Notification' in window)) {
    return { ok: false, message: 'Browser ini belum mendukung pop-up notifikasi.' };
  }

  const perm = await requestNotificationPermission();
  if (perm !== 'granted') {
    return { ok: false, message: 'Izin notifikasi browser belum diaktifkan.' };
  }

  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    if (VAPID_PUBLIC_KEY && accessToken) {
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      });
      const response = await fetch(`${API_URL}/api/push/subscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          deviceLabel: navigator.userAgent.slice(0, 60),
          subscription: sub.toJSON(),
        }),
      });
      if (!response.ok) throw new Error('Pendaftaran Web Push gagal.');
      return { ok: true, message: 'Web Push aktif.' };
    }
    return { ok: true, message: 'Notifikasi pop-up Desktop aktif!' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal mendaftarkan notifikasi.',
    };
  }
}
