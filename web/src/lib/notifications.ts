import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { API_URL, VAPID_PUBLIC_KEY } from './supabase';

export const isNativeAndroid = Capacitor.isNativePlatform();

const PINNED_BAR_NOTIF_ID = 900001;
let quickBarActionsRegistered = false;

/**
 * Nada alarm halus via Web Audio API saat pop-up Anti-Lupa berbunyi di browser/desktop
 */
export function playAlarmSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Abaikan jika browser memblokir autoplay sebelum interaksi user
  }
}

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (isNativeAndroid) {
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
  if (!isNativeAndroid || quickBarActionsRegistered) return;
  try {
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

    quickBarActionsRegistered = true;
  } catch {
    // Abaikan jika plugin belum siap
  }
}

/**
 * Tampilkan / perbarui Bar Notifikasi Harian Tempel di laci notifikasi Android
 * (Menampilkan pengeluaran hari ini + status olahraga + sisa agenda + 3 tombol cepat!)
 */
export async function syncPinnedDailyNotificationBar(opts: {
  enabled: boolean;
  todayExpenseFormatted: string;
  workoutSummary: string;
  pendingAgendaCount: number;
  forcePreviewBrowser?: boolean;
}): Promise<void> {
  const title = `Pengeluaran hari ini: ${opts.todayExpenseFormatted}`;
  const body = `Olahraga: ${opts.workoutSummary} • Agenda aktif: ${opts.pendingAgendaCount}`;

  if (isNativeAndroid) {
    try {
      if (!opts.enabled) {
        await LocalNotifications.cancel({ notifications: [{ id: PINNED_BAR_NOTIF_ID }] });
        return;
      }
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return;

      await initAndroidQuickBarListeners();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: PINNED_BAR_NOTIF_ID,
            title,
            body,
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
    } catch {
      // Abaikan kegagalan jadwal ringan
    }
    return;
  }

  if (opts.forcePreviewBrowser) {
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      showBrowserPopupNotification(`KalaKas • ${title}`, body);
    }
  }
}

/**
 * Jadwalkan pengingat harian berulang untuk Daily Habit / Olahraga di Android
 */
export async function scheduleDailyHabitNotification(opts: {
  habitId: string;
  title: string;
  targetLabel: string;
  reminderTime: string; // 'HH:MM'
  enabled: boolean;
}): Promise<void> {
  // Buat numeric ID deterministik dari string habitId (range 700000..799999)
  let hash = 0;
  for (let i = 0; i < opts.habitId.length; i++) {
    hash = (hash * 31 + opts.habitId.charCodeAt(i)) % 99999;
  }
  const notifId = 700000 + Math.abs(hash);

  if (!isNativeAndroid) return;

  try {
    await LocalNotifications.cancel({ notifications: [{ id: notifId }] });
    if (!opts.enabled) return;

    const [hStr, mStr] = opts.reminderTime.split(':');
    const hour = Number(hStr);
    const minute = Number(mStr);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return;

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title: `Cika ingetin: ${opts.title}`,
          body: `Target hari ini ${opts.targetLabel} — yuk gerak sebentar biar streak tetap nyala!`,
          schedule: {
            on: { hour, minute },
            allowWhileIdle: true,
          },
          smallIcon: 'ic_stat_cika',
          iconColor: '#1E9E5A',
          sound: 'default',
          extra: { tab: 'workout' },
        },
      ],
    });
  } catch {
    // Abaikan
  }
}

export async function scheduleDeviceReminder(opts: {
  idNum: number;
  title: string;
  body: string;
  triggerAt: Date;
}): Promise<void> {
  if (isNativeAndroid) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: opts.idNum,
            title: opts.title,
            body: opts.body,
            schedule: { at: opts.triggerAt, allowWhileIdle: true },
            smallIcon: 'ic_stat_cika',
            iconColor: '#E0301E',
            sound: 'default',
          },
        ],
      });
    } catch {
      // Abaikan jika izin belum diberikan
    }
    return;
  }

  if (
    'Notification' in window &&
    Notification.permission === 'granted' &&
    opts.triggerAt.getTime() <= Date.now() + 2000
  ) {
    new Notification(opts.title, {
      body: opts.body,
      icon: '/mascot/cika-head.png',
      requireInteraction: true,
    });
  }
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
    const p = await requestNotificationPermission();
    if (p === 'granted') await initAndroidQuickBarListeners();
    return {
      ok: p === 'granted',
      message:
        p === 'granted'
          ? 'Notifikasi, Alarm & Bar Harian Android aktif!'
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
      await fetch(`${API_URL}/api/push/subscribe`, {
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
      return { ok: true, message: 'Pop-up Desktop + Web Push 24/7 aktif!' };
    }
    return { ok: true, message: 'Notifikasi pop-up Desktop aktif!' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal mendaftarkan notifikasi.',
    };
  }
}
