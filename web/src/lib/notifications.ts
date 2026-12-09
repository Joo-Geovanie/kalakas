import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { API_URL, VAPID_PUBLIC_KEY } from './supabase';

export const isNativeAndroid = Capacitor.isNativePlatform();

/**
 * Nada alarm halus via Web Audio API saat pop-up Anti-Lupa berbunyi di browser/desktop
 */
export function playAlarmSound(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 1046.5]; // D5 -> G5 -> C6 (chime jernih, tidak bikin kaget)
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
            sound: 'default',
          },
        ],
      });
    } catch {
      // Abaikan jika izin belum diberikan
    }
    return;
  }

  // Untuk Web/Desktop, notifikasi langsung dipicu oleh timer in-app + Service Worker Web Push
  if ('Notification' in window && Notification.permission === 'granted' && opts.triggerAt.getTime() <= Date.now() + 2000) {
    new Notification(opts.title, {
      body: opts.body,
      icon: '/icon.svg',
      requireInteraction: true,
    });
  }
}

export function showBrowserPopupNotification(title: string, body: string): void {
  if (!isNativeAndroid && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/icon.svg',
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

export async function registerWebPush(accessToken?: string): Promise<{ ok: boolean; message: string }> {
  if (isNativeAndroid) {
    const p = await requestNotificationPermission();
    return {
      ok: p === 'granted',
      message: p === 'granted' ? 'Notifikasi & Alarm lokal Android aktif!' : 'Izin notifikasi Android ditolak.',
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
