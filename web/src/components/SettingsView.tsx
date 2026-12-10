import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  LogOut,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, isSameDay } from '../lib/format';
import { isNativeAndroid, registerWebPush } from '../lib/notifications';
import { API_URL, APK_DOWNLOAD_URL, isSupabaseEnabled } from '../lib/supabase';
import { Btn, Chip, Mascot, PageBanner } from './ui';

export const SettingsView: React.FC = () => {
  const {
    mode,
    user,
    session,
    transactions,
    workoutLogs,
    tasks,
    privacyMode,
    togglePrivacyMode,
    pinnedNotifEnabled,
    togglePinnedNotif,
    previewPinnedNotif,
    signOut,
    triggerTestAlarm,
    exportAllJson,
    exportTransactionsCsv,
    resetDemoData,
  } = useStore();

  const now = new Date();
  const todayExp = transactions
    .filter((tx) => tx.type === 'expense' && isSameDay(new Date(tx.transacted_at), now))
    .reduce((s, tx) => s + tx.amount + tx.admin_fee, 0);
  const todayMin = workoutLogs
    .filter((w) => isSameDay(new Date(w.logged_at), now))
    .reduce((s, w) => s + w.duration_min, 0);
  const pendingTasks = tasks.filter((t) => t.status === 'todo').length;

  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [tgCommand, setTgCommand] = useState<string | null>(null);
  const [tgToken, setTgToken] = useState<string | null>(null);
  const [tgError, setTgError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleEnablePush = async () => {
    const res = await registerWebPush(session?.access_token);
    setNotifStatus(res.message);
  };

  const handleGenerateTelegramLink = async () => {
    setTgError(null);
    if (mode !== 'supabase' || !session?.access_token) {
      setTgError('Masuk ke akun Cloud KalaKas terlebih dahulu untuk menghubungkan Bot Telegram.');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/telegram/link-token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const json = (await res.json()) as { token?: string; command?: string; error?: string };
      if (!res.ok || !json.command) {
        setTgError(json.error || 'Gagal membuat kode tautan Telegram.');
        return;
      }
      setTgToken(json.token || null);
      setTgCommand(json.command);
    } catch {
      setTgError('Tidak dapat terhubung ke server Railway. Pastikan koneksi internet aktif.');
    }
  };

  const handleCopyTg = () => {
    if (!tgCommand) return;
    navigator.clipboard.writeText(tgCommand);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageBanner
        tone="red"
        pose="chill"
        title="Setelan, Bot & APK Android"
        desc="Aktifkan pop-up alarm di laptop dan HP, sambungkan @Kalakas_Bot di Telegram, atau unduh file APK untuk dibagi ke teman."
        actions={
          <>
            <Btn
              variant="yellow"
              onClick={() => triggerTestAlarm()}
              icon={<BellRing className="h-4 w-4" />}
            >
              Uji Pop-up Alarm
            </Btn>
            <Btn
              variant="paper"
              onClick={togglePrivacyMode}
              icon={privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            >
              {privacyMode ? 'Nominal Disamarkan' : 'Samarkan Nominal'}
            </Btn>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Kartu Akun & Privasi */}
        <section className="kk-card bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-ink bg-cicak text-ink">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2 className="font-display text-2xl font-900 uppercase">Kartu Akun & Privasi</h2>
            </div>
            <Chip tone={mode === 'supabase' ? 'green' : 'yellow'}>
              {mode === 'supabase' ? 'Cloud Sync' : 'Demo Lokal'}
            </Chip>
          </div>

          <div className="mt-4 rounded-xl border-2 border-ink bg-wall p-3.5 text-sm">
            {mode === 'supabase' && user ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-extrabold text-ink">{user.email}</p>
                  <p className="text-xs font-bold text-hijau">
                    Tersinkronisasi otomatis antara Web & HP Android
                  </p>
                </div>
                <Btn
                  size="sm"
                  variant="paper"
                  onClick={signOut}
                  icon={<LogOut className="h-3.5 w-3.5" />}
                >
                  Keluar
                </Btn>
              </div>
            ) : (
              <div>
                <p className="font-extrabold text-ink">Mode Demo Lokal</p>
                <p className="mt-1 text-xs font-semibold text-abu">
                  {isSupabaseEnabled
                    ? 'Data saat ini disimpan di perangkat ini saja.'
                    : 'Isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY untuk mengaktifkan sinkronisasi Cloud.'}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t-2 border-dashed border-ink/20 pt-4">
            <div>
              <p className="text-sm font-extrabold text-ink">Sensor Angka Rupiah</p>
              <p className="text-xs font-semibold text-abu">
                Tutup semua saldo dengan tanda titik saat buka di tempat ramai.
              </p>
            </div>
            <Btn
              size="sm"
              variant={privacyMode ? 'ink' : 'yellow'}
              onClick={togglePrivacyMode}
              icon={privacyMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            >
              {privacyMode ? 'Aktif' : 'Matikan'}
            </Btn>
          </div>
        </section>

        {/* 2. Stasiun Pop-up Alarm */}
        <section className="kk-card bg-white p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-ink bg-kuning text-ink">
              <Bell className="h-5 w-5" />
            </span>
            <h2 className="font-display text-2xl font-900 uppercase">
              Pop-up Laptop & Alarm HP
            </h2>
          </div>

          <p className="mt-3 text-xs font-semibold leading-relaxed text-abu">
            {isNativeAndroid
              ? 'Kamu memakai aplikasi Android KalaKas. Izinkan notifikasi supaya alarm tetap berbunyi walau layar HP terkunci.'
              : 'Izinkan notifikasi browser supaya pengingat Cika tetap nongol di pojok layar Windows/Mac meskipun tab ditutup.'}
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <Btn variant="blue" onClick={handleEnablePush}>
              Izinkan Notifikasi Pop-up
            </Btn>
            <Btn
              variant="red"
              onClick={() => triggerTestAlarm()}
              icon={<BellRing className="h-4 w-4" />}
            >
              Coba Bunyikan Alarm
            </Btn>
          </div>

          {notifStatus && (
            <p className="mt-3 rounded-xl border-2 border-ink bg-kuning/40 px-3.5 py-2 text-xs font-extrabold text-ink">
              {notifStatus}
            </p>
          )}

          {/* Bar Notifikasi Tempel Android (Ala Mucuans!) */}
          <div className="mt-4 border-t-2 border-dashed border-ink/20 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-ink">
                  Bar Notifikasi Harian Tempel (Android)
                </p>
                <p className="text-xs font-semibold text-abu">
                  Nongol terus di laci atas HP lengkap dengan tombol aksi cepat.
                </p>
              </div>
              <Btn
                size="sm"
                variant={pinnedNotifEnabled ? 'green' : 'paper'}
                onClick={togglePinnedNotif}
              >
                {pinnedNotifEnabled ? 'Aktif' : 'Mati'}
              </Btn>
            </div>

            {/* Pratinjau Visual Kartu Notifikasi Android */}
            <div className="mt-3 rounded-2xl border-2 border-ink bg-ink p-3.5 text-white">
              <div className="flex items-center gap-3">
                <Mascot pose="head" className="h-11 w-11 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-white/65">KalaKas • Sekarang</p>
                  <p className="truncate text-sm font-extrabold text-kuning">
                    Pengeluaran hari ini: {formatRupiah(todayExp, privacyMode)}
                  </p>
                  <p className="truncate text-xs text-white/85">
                    Olahraga: {todayMin > 0 ? `Sudah ${todayMin} mnt` : 'Belum gerak'} • Agenda aktif:{' '}
                    {pendingTasks}
                  </p>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-3 divide-x divide-white/20 border-t border-white/15 pt-2 text-center text-xs font-extrabold text-kuning">
                <span>+ Catat Kas</span>
                <span>Olahraga</span>
                <span>+ Agenda</span>
              </div>
            </div>

            <Btn
              size="sm"
              variant="paper"
              onClick={previewPinnedNotif}
              className="mt-2.5 w-full"
            >
              Tes Munculkan Notifikasi Bar Sekarang
            </Btn>
          </div>
        </section>

        {/* 3. Pos Bot Telegram */}
        <section className="kk-card bg-white p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-ink bg-biru text-white">
              <Send className="h-5 w-5" />
            </span>
            <h2 className="font-display text-2xl font-900 uppercase">
              Bot Telegram @Kalakas_Bot
            </h2>
          </div>

          <p className="mt-3 text-xs font-semibold leading-relaxed text-abu">
            Sambungkan akunmu ke bot 24/7 di Railway untuk terima alarm di Telegram sekaligus catat cepat cukup kirim chat seperti{' '}
            <code className="rounded border border-ink bg-kuning/40 px-1.5 py-0.5 font-extrabold text-ink">
              kopi 25rb gopay
            </code>
            .
          </p>

          <Btn
            variant="blue"
            onClick={handleGenerateTelegramLink}
            icon={<Send className="h-4 w-4" />}
            className="mt-4"
          >
            Buat kode sambung Telegram
          </Btn>

          {tgCommand && (
            <div className="mt-3 space-y-2.5 rounded-xl border-2 border-ink bg-wall p-3.5">
              {tgToken && (
                <a
                  href={`https://t.me/Kalakas_Bot?start=${tgToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="kk-btn kk-btn-green w-full"
                >
                  <Send className="h-4 w-4" />
                  Buka @Kalakas_Bot & Sambungkan (1-Klik)
                </a>
              )}
              <div className="flex items-center justify-between gap-2">
                <code className="truncate text-xs font-extrabold text-ink">{tgCommand}</code>
                <Btn
                  size="sm"
                  variant="paper"
                  onClick={handleCopyTg}
                  icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                >
                  {copied ? 'Disalin' : 'Salin'}
                </Btn>
              </div>
            </div>
          )}

          {tgError && (
            <p className="mt-3 rounded-xl border-2 border-ink bg-merah px-3.5 py-2 text-xs font-extrabold text-white">
              {tgError}
            </p>
          )}
        </section>

        {/* 4. Kupon Tiket Unduh APK Android */}
        <section className="kk-ticket bg-kuning/35 p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-ink bg-hijau text-white">
                <Smartphone className="h-5 w-5" />
              </span>
              <h2 className="font-display text-2xl font-900 uppercase">
                Tiket Pasang APK Android
              </h2>
            </div>
            <Chip tone="ink">Auto-Update</Chip>
          </div>

          <p className="mt-3 text-xs font-bold leading-relaxed text-ink/85">
            Tanpa Play Store & cukup install sekali saja! Setiap ada pembaruan fitur, aplikasi di HP otomatis ikut terbarui.
          </p>

          <ol className="mt-3 list-decimal space-y-1 pl-4 text-xs font-bold text-ink">
            <li>Unduh file KalaKas.apk dari tombol di bawah atau dari tab Actions GitHub.</li>
            <li>Buka file di HP Android lalu izinkan pemasangan dari sumber ini.</li>
            <li>Masuk ke akun masing-masing — jadwal & dompet langsung tersambung!</li>
          </ol>

          <div className="mt-4">
            <a href={APK_DOWNLOAD_URL} download className="kk-btn kk-btn-ink">
              <Download className="h-4 w-4 text-kuning" />
              Unduh KalaKas (.apk)
            </a>
          </div>
        </section>
      </div>

      {/* Brankas Cadangan & Ekspor */}
      <section className="kk-flat bg-white p-5">
        <h2 className="font-display text-2xl font-900 uppercase">Brankas Ekspor & Cadangan</h2>
        <p className="mt-1 text-xs font-semibold text-abu">
          Unduh seluruh catatan transaksimu ke Excel/CSV atau simpan salinan JSON kapan saja.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Btn
            variant="yellow"
            onClick={exportTransactionsCsv}
            icon={<Download className="h-4 w-4" />}
          >
            Unduh Buku Kas (CSV / Excel)
          </Btn>
          <Btn
            variant="paper"
            onClick={exportAllJson}
            icon={<Download className="h-4 w-4" />}
          >
            Cadangan Penuh (JSON)
          </Btn>
          {mode === 'local' && (
            <Btn
              variant="red"
              onClick={resetDemoData}
              icon={<RotateCcw className="h-4 w-4" />}
            >
              Reset Data Demo
            </Btn>
          )}
        </div>
      </section>
    </div>
  );
};
