import { useEffect, useState } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Download } from 'lucide-react';
import { isNativeAndroid } from '../lib/notifications';
import { API_URL } from '../lib/supabase';
import { Btn } from './ui';

const apkUrl = 'https://github.com/Joo-Geovanie/kalakas/releases/download/latest-apk/KalaKas.apk';

export function ApkUpdateNotice() {
  const [update, setUpdate] = useState<{ installed: number; latest: number } | null>(null);
  const [dismissed, setDismissed] = useState<number>();

  useEffect(() => {
    if (!isNativeAndroid) return;
    const controller = new AbortController();
    let checking = false;
    const check = async () => {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const info = await NativeApp.getInfo();
        const installed = Number(info.build);
        if (info.id !== 'id.kalakas.app' || !Number.isSafeInteger(installed) || installed < 1) return;
        const response = await fetch(`${API_URL}/api/android/latest`, { signal: controller.signal });
        if (!response.ok) return;
        const { build } = await response.json();
        if (!controller.signal.aborted && Number.isSafeInteger(build)) {
          setUpdate(build > installed ? { installed, latest: build } : null);
        }
      } catch {
        // Offline or an older bridge: keep the rest of the app usable.
      } finally {
        checking = false;
      }
    };
    void check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, []);

  if (!update || dismissed === update.latest) return null;
  return (
    <aside aria-label="Pembaruan KalaKas" className="kk-card fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm bg-white p-3">
      <p className="font-bold">KalaKas build {update.latest} tersedia</p>
      {update.installed < 6 && <p className="mt-1 text-sm">Cadangkan data lokal sebelum beralih dari APK lama.</p>}
      <div className="mt-2 flex gap-2">
        <a className="kk-btn kk-btn-ink" href={apkUrl}>
          <Download className="h-4 w-4" /> Perbarui
        </a>
        <Btn variant="paper" onClick={() => setDismissed(update.latest)}>Nanti</Btn>
      </div>
    </aside>
  );
}
