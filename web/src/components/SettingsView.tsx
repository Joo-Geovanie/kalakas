import React, { useState } from 'react';
import {
  Bell,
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
import { isNativeAndroid, registerWebPush } from '../lib/notifications';
import { API_URL, APK_DOWNLOAD_URL, isSupabaseEnabled } from '../lib/supabase';

export const SettingsView: React.FC = () => {
  const {
    mode,
    user,
    session,
    privacyMode,
    togglePrivacyMode,
    signOut,
    triggerTestAlarm,
    exportAllJson,
    exportTransactionsCsv,
    resetDemoData,
  } = useStore();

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
      setTgError('Login ke akun Supabase terlebih dahulu untuk menautkan Bot Telegram.');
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
      setTgError('Tidak dapat terhubung ke server backend Railway. Pastikan VITE_API_URL aktif.');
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pengaturan & Unduh APK</h1>
        <p className="text-sm text-slate-500">
          Kelola notifikasi pop-up, Bot Telegram, privasi saldo, dan file install Android.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Status Akun & Mode Sinkronisasi */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#143D32]" />
            <h2 className="text-base font-bold text-slate-900">Status akun & sinkronisasi</h2>
          </div>

          <div className="mt-4 rounded-xl bg-[#F7F8FA] p-3.5 text-sm">
            {mode === 'supabase' && user ? (
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{user.email}</p>
                  <p className="text-xs text-emerald-700">
                    Terhubung Supabase Cloud • Sync Realtime Web ↔ Android aktif
                  </p>
                </div>
                <button
                  onClick={signOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            ) : (
              <div>
                <p className="font-semibold text-slate-900">Mode Lokal (Demo / Offline)</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {isSupabaseEnabled
                    ? 'Data tersimpan di browser ini. Masuk lewat menu akun untuk menyinkronkan ke HP Android.'
                    : 'Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di web/.env untuk mengaktifkan login multi-user & sinkronisasi cloud Supabase Free Tier.'}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Mode Privasi (Sembunyikan Nominal)</p>
              <p className="text-xs text-slate-500">
                Samarkan semua angka Rupiah saat membuka aplikasi di tempat umum.
              </p>
            </div>
            <button
              onClick={togglePrivacyMode}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                privacyMode
                  ? 'bg-[#143D32] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {privacyMode ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>
        </section>

        {/* Pengaturan Pop-up Desktop & Alarm Android */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">Pop-up Desktop & Alarm Android</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {isNativeAndroid
              ? 'Kamu sedang menjalankan aplikasi Android KalaKas. Aktifkan izin notifikasi agar alarm tetap berbunyi meski layar mati.'
              : 'Aktifkan izin notifikasi browser agar pop-up pengingat tetap muncul di pojok layar Windows/Mac meskipun tab KalaKas ditutup.'}
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              onClick={handleEnablePush}
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Aktifkan notifikasi pop-up
            </button>
            <button
              onClick={() => triggerTestAlarm()}
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Uji Pop-up Alarm sekarang
            </button>
          </div>

          {notifStatus && (
            <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
              {notifStatus}
            </p>
          )}
        </section>

        {/* Hubungkan Bot Telegram (Multi-User) */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center gap-2.5">
            <Send className="h-5 w-5 text-sky-600" />
            <h2 className="text-base font-bold text-slate-900">Bot Telegram (Pengingat & Catat Cepat)</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Hubungkan akun Telegram pribadimu ke server Railway Pro 24/7 untuk menerima pengingat agenda lengkap dengan tombol <b>Selesai / Tunda</b>, serta catat pengeluaran cukup dengan chat seperti{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">kopi 25rb gopay</code>.
          </p>

          <button
            onClick={handleGenerateTelegramLink}
            className="mt-4 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Buat kode tautan Telegram
          </button>

          {tgCommand && (
            <div className="mt-3 space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3.5">
              {tgToken && (
                <a
                  href={`https://t.me/Kalakas_Bot?start=${tgToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <Send className="h-3.5 w-3.5" />
                  Buka @Kalakas_Bot & Hubungkan (1-Klik)
                </a>
              )}
              <div className="flex items-center justify-between gap-2">
                <code className="truncate text-xs font-bold text-sky-950">{tgCommand}</code>
                <button
                  onClick={handleCopyTg}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-sky-800 shadow-2xs"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            </div>
          )}

          {tgError && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{tgError}</p>
          )}
        </section>

        {/* Halaman Unduh Android APK (Tanpa Play Store) */}
        <section className="rounded-2xl border border-[#143D32]/20 bg-[#E7F3EE]/45 p-5">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-[#143D32]" />
            <h2 className="text-base font-bold text-slate-900">Install di Android (File .APK)</h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-700">
            Tidak perlu Play Store. Bagikan tautan halaman ini ke teman-temanmu agar mereka bisa langsung mengunduh dan memasang KalaKas di HP Android.
          </p>

          <ol className="mt-3 list-decimal space-y-1 pl-4 text-xs text-slate-700">
            <li>Tekan tombol <b>Unduh KalaKas (.apk)</b> di bawah ini dari HP Android.</li>
            <li>Buka file yang selesai diunduh lalu izinkan <i>Install dari sumber ini</i>.</li>
            <li>Login dengan akun masing-masing — semua agenda & dompet langsung tersinkronisasi.</li>
          </ol>

          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={APK_DOWNLOAD_URL}
              download
              className="inline-flex items-center gap-2 rounded-xl bg-[#143D32] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0f2f26]"
            >
              <Download className="h-4 w-4" />
              Unduh KalaKas (.apk)
            </a>
          </div>
        </section>
      </div>

      {/* Backup & Ekspor Data */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Ekspor & Cadangan Data</h2>
        <p className="mt-1 text-xs text-slate-500">
          Datamu sepenuhnya milikmu. Unduh salinan transaksi atau cadangan penuh kapan saja.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            onClick={exportTransactionsCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor Transaksi (CSV / Excel)
          </button>
          <button
            onClick={exportAllJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Cadangan Penuh (JSON)
          </button>
          {mode === 'local' && (
            <button
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset data demo lokal
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
