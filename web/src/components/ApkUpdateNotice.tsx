import { useEffect, useState } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Download } from 'lucide-react';
import { isNativeAndroid } from '../lib/notifications';
import { API_URL } from '../lib/supabase';
import { Btn } from './ui';

const apkUrl = 'https://github.com/Joo-Geovanie/kalakas/releases/download/latest-apk/KalaKas.apk';

const updater = registerPlugin<{
  download(options: { build: number; sha256: string }): Promise<void>;
  install(options: { build: number }): Promise<void>;
}>('ApkUpdater');

export function ApkUpdateNotice() {
  const [update, setUpdate] = useState<{ installed: number; latest: number; sha256?: string } | null>(null);
  const [dismissed, setDismissed] = useState<number>();

  const [ready, setReady] = useState<number>();
  const [phase, setPhase] = useState<'idle' | 'download' | 'install'>('idle');
  const [error, setError] = useState('');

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
        const { build, sha256 } = await response.json();
        if (!controller.signal.aborted && Number.isSafeInteger(build)) {
          setUpdate(build > installed ? { installed, latest: build, sha256 } : null);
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
  const nativeInstall = Capacitor.isPluginAvailable('ApkUpdater');
  const startUpdate = async () => {
    if (phase !== 'idle') return;
    setError('');
    try {
      if (ready !== update.latest) {
        if (!update.sha256) throw new Error('Informasi pembaruan belum tersedia. Coba lagi.');
        setPhase('download');
        await updater.download({ build: update.latest, sha256: update.sha256 });
        setReady(update.latest);
      }
      if (!document.hidden) {
        setPhase('install');
        await updater.install({ build: update.latest });
      }
    } catch (err) {
      if ((err as { code?: string })?.code === 'DOWNLOAD_REQUIRED') setReady(undefined);
      setError(err instanceof Error ? err.message : 'Pembaruan gagal. Coba lagi.');
    } finally {
      setPhase('idle');
    }
  };
  return (
    <aside aria-label="Pembaruan KalaKas" className="kk-card fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm bg-white p-3">
      <p className="font-bold">KalaKas build {update.latest} tersedia</p>
      {update.installed < 6 && <p className="mt-1 text-sm">Cadangkan data lokal sebelum beralih dari APK lama.</p>}
      {error && <p role="alert" className="mt-1 text-sm">{error}</p>}
      <div className="mt-2 flex gap-2">
        {nativeInstall ? (
          <Btn variant="ink" onClick={startUpdate} disabled={phase !== 'idle'} icon={<Download className="h-4 w-4" />}>
            {phase === 'download' ? 'Mengunduh…' : phase === 'install' ? 'Menunggu Android…' : ready === update.latest ? 'Pasang pembaruan' : 'Perbarui'}
          </Btn>
        ) : (
          <a className="kk-btn kk-btn-ink" href={apkUrl}><Download className="h-4 w-4" /> Perbarui</a>
        )}
        <Btn variant="paper" disabled={phase !== 'idle'} onClick={() => setDismissed(update.latest)}>Nanti</Btn>
      </div>
    </aside>
  );
}
