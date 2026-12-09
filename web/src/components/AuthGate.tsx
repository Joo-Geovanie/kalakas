import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';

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
      setInfo('Akun berhasil dibuat! Cek email kamu jika konfirmasi diaktifkan, atau langsung masuk.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <img src="/icon.svg" alt="KalaKas" className="h-10 w-10 rounded-xl" />
          <div>
            <h1 className="text-xl font-bold text-slate-900">KalaKas</h1>
            <p className="text-xs text-slate-500">Agenda Anti-Lupa, Multi-Dompet & Investasi</p>
          </div>
        </div>

        <h2 className="text-base font-bold text-slate-900">
          {isRegister ? 'Buat akun baru' : 'Masuk ke akunmu'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Semua data jadwal dan dompetmu terenkripsi dan terisolasi penuh untuk akunmu sendiri.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {isRegister && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Nama panggilan</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama kamu"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Kata sandi</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          {info && <p className="rounded-lg bg-[#E7F3EE] px-3 py-2 text-xs text-[#143D32]">{info}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#143D32] py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f2f26] disabled:opacity-50"
          >
            {busy ? 'Memproses...' : isRegister ? 'Daftar sekarang' : 'Masuk'}
          </button>
        </form>

        <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 text-center text-xs">
          <button
            onClick={() => {
              setIsRegister((v) => !v);
              setError(null);
            }}
            className="font-semibold text-[#2563EB] hover:underline"
          >
            {isRegister ? 'Sudah punya akun? Masuk di sini' : 'Belum punya akun? Daftar gratis'}
          </button>
          <button
            onClick={useLocalMode}
            className="text-slate-500 hover:text-slate-800 hover:underline"
          >
            Coba dulu tanpa login (Mode Lokal)
          </button>
        </div>
      </div>
    </div>
  );
};
