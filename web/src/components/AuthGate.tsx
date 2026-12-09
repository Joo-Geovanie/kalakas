import React, { useState } from 'react';
import { BellRing, CalendarDays, KeyRound, ShieldCheck, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Btn, Chip, Field, Mascot, inputCls } from './ui';

export const AuthGate: React.FC = () => {
  const { signIn, signUp, useLocalMode } = useStore();
  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);

    const res = isRegister
      ? await signUp(email, password, fullName)
      : await signIn(email, password);

    setBusy(false);
    if (res.error) {
      setError(res.error);
    } else if (isRegister) {
      setInfo('Akun berhasil dibuat! Cek email jika verifikasi aktif, atau langsung masuk.');
    }
  };

  const now = new Date();

  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="kk-card relative grid w-full max-w-4xl grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Sisi Kiri: Poster Kalender Dinding & Maskot Cika */}
        <div className="kk-dots-light relative flex flex-col justify-between border-b-2 border-ink bg-biru p-6 text-white lg:col-span-6 lg:border-b-0 lg:border-r-2 sm:p-8">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-kuning px-3 py-1.5 text-ink shadow-[3px_3px_0_#16161D]">
                <img src="/icon.svg" alt="KalaKas" className="h-6 w-6" />
                <span className="font-display text-2xl font-900 tracking-wide">KALAKAS</span>
              </div>
              <div className="rounded-xl border-2 border-ink bg-white px-3 py-1 text-center text-ink shadow-[2px_2px_0_#16161D]">
                <p className="text-[10px] font-extrabold uppercase text-merah">
                  {now.toLocaleDateString('id-ID', { month: 'short' })}
                </p>
                <p className="font-display text-2xl font-900 leading-none">{now.getDate()}</p>
              </div>
            </div>

            <h1 className="mt-6 font-display text-4xl font-900 leading-[0.95] sm:text-5xl">
              Kalender dinding & buku kas dalam satu saku.
            </h1>
            <p className="mt-3 text-sm font-medium text-white/90">
              Cika siap membangunkanmu sebelum lupa jadwal, mencatat uang lintas dompet, dan memantau kantong investasi.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              <Chip tone="yellow">
                <BellRing className="h-3 w-3" />
                Pop-up Anti-Lupa
              </Chip>
              <Chip tone="paper">
                <Wallet className="h-3 w-3 text-biru" />
                BCA, GoPay, Cash
              </Chip>
              <Chip tone="lime">
                <CalendarDays className="h-3 w-3" />
                Sync Web & Android
              </Chip>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between gap-3">
            <div className="rounded-xl border-2 border-ink bg-ink/90 px-3.5 py-2.5 text-xs font-semibold text-white">
              <ShieldCheck className="mb-1 h-4 w-4 text-kuning" />
              Data tiap akun terpisah rapat dengan proteksi Supabase RLS.
            </div>
            <Mascot pose="hello" className="-mb-4 -mr-2 h-36 w-36 shrink-0 sm:h-44 sm:w-44" />
          </div>
        </div>

        {/* Sisi Kanan: Formulir Buku Kas */}
        <div className="bg-white p-6 lg:col-span-6 sm:p-8">
          <div className="mb-5 flex gap-2 rounded-xl border-2 border-ink bg-wall p-1">
            <button
              type="button"
              onClick={() => {
                setIsRegister(false);
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-extrabold transition ${
                !isRegister
                  ? 'border-2 border-ink bg-kuning text-ink shadow-[2px_2px_0_#16161D]'
                  : 'text-abu hover:text-ink'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRegister(true);
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-extrabold transition ${
                isRegister
                  ? 'border-2 border-ink bg-kuning text-ink shadow-[2px_2px_0_#16161D]'
                  : 'text-abu hover:text-ink'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          <h2 className="font-display text-3xl font-900 leading-none text-ink">
            {isRegister ? 'Buka buku kas barumu' : 'Selamat datang kembali'}
          </h2>
          <p className="mt-1 text-xs font-semibold text-abu">
            {isRegister
              ? 'Dompet Cash, BCA, dan GoPay langsung disiapkan otomatis.'
              : 'Masuk untuk menyinkronkan jadwal dan saldo di semua perangkatmu.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {isRegister && (
              <Field label="Nama panggilan">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Yosep"
                  className={inputCls}
                />
              </Field>
            )}

            <Field label="Alamat email">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className={inputCls}
              />
            </Field>

            <Field label="Kata sandi">
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className={inputCls}
              />
            </Field>

            {error && (
              <div className="rounded-xl border-2 border-ink bg-merah px-3.5 py-2.5 text-xs font-bold text-white">
                {error}
              </div>
            )}
            {info && (
              <div className="rounded-xl border-2 border-ink bg-cicak px-3.5 py-2.5 text-xs font-bold text-ink">
                {info}
              </div>
            )}

            <Btn
              type="submit"
              variant="ink"
              disabled={busy}
              icon={<KeyRound className="h-4 w-4 text-kuning" />}
              className="w-full py-3 text-sm"
            >
              {busy ? 'Memproses...' : isRegister ? 'Daftar & mulai catat' : 'Masuk ke KalaKas'}
            </Btn>
          </form>

          <div className="mt-5 border-t-2 border-dashed border-ink/20 pt-4 text-center">
            <Btn variant="paper" size="sm" onClick={useLocalMode} className="w-full">
              Intip dulu tanpa login (Mode Demo Lokal)
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
};
