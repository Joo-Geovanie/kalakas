import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldOff,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatShortDate } from '../lib/format';
import { API_URL } from '../lib/supabase';
import type { AdminOverview, AdminUserSummary } from '../types/models';

const DEMO_ADMIN_DATA: AdminOverview = {
  stats: {
    totalUsers: 3,
    activeUsers: 2,
    suspendedUsers: 1,
    totalTasks: 19,
    totalTransactions: 64,
    pendingReminders: 5,
    telegramLinkedUsers: 2,
  },
  users: [
    {
      id: 'local-admin',
      email: 'admin@kalakas.local',
      full_name: 'Kamu (Admin)',
      role: 'admin',
      is_suspended: false,
      created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
      wallet_count: 4,
      task_count: 10,
      tx_count: 38,
      telegram_linked: true,
    },
    {
      id: 'demo-user-2',
      email: 'budi.teman@gmail.com',
      full_name: 'Budi Santoso',
      role: 'user',
      is_suspended: false,
      created_at: new Date(Date.now() - 4 * 86400000).toISOString(),
      wallet_count: 3,
      task_count: 6,
      tx_count: 21,
      telegram_linked: true,
    },
    {
      id: 'demo-user-3',
      email: 'akun.uji@gmail.com',
      full_name: 'Akun Uji Coba',
      role: 'user',
      is_suspended: true,
      created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      wallet_count: 3,
      task_count: 3,
      tx_count: 5,
      telegram_linked: false,
    },
  ],
};

export const AdminView: React.FC = () => {
  const { mode, session, profile } = useStore();
  const [overview, setOverview] = useState<AdminOverview | null>(
    mode === 'local' ? DEMO_ADMIN_DATA : null
  );
  const [loading, setLoading] = useState(mode === 'supabase');
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Form tambah user baru
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [submitting, setSubmitting] = useState(false);

  const loadOverview = useCallback(async () => {
    if (mode !== 'supabase' || !session?.access_token) {
      setOverview((prev) => prev ?? DEMO_ADMIN_DATA);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const json = (await res.json()) as AdminOverview & { error?: string };
      if (!res.ok) {
        setError(json.error || 'Gagal memuat data pengguna dari server.');
      } else {
        setOverview(json);
      }
    } catch {
      setError('Tidak dapat menghubungi backend Railway (/api/admin/overview).');
    } finally {
      setLoading(false);
    }
  }, [mode, session]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim() || !newName.trim() || newPassword.length < 6) return;
    setSubmitting(true);
    setError(null);

    if (mode === 'local') {
      const created: AdminUserSummary = {
        id: 'demo-' + Date.now(),
        email: newEmail.trim(),
        full_name: newName.trim(),
        role: newRole,
        is_suspended: false,
        created_at: new Date().toISOString(),
        wallet_count: 3,
        task_count: 0,
        tx_count: 0,
        telegram_linked: false,
      };
      setOverview((prev) =>
        prev
          ? {
              stats: {
                ...prev.stats,
                totalUsers: prev.stats.totalUsers + 1,
                activeUsers: prev.stats.activeUsers + 1,
              },
              users: [created, ...prev.users],
            }
          : prev
      );
      setNewEmail('');
      setNewName('');
      setNewPassword('');
      setSubmitting(false);
      setShowAddModal(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/admin/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          email: newEmail.trim(),
          fullName: newName.trim(),
          password: newPassword,
          role: newRole,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || 'Gagal menambahkan pengguna baru.');
      } else {
        setNewEmail('');
        setNewName('');
        setNewPassword('');
        setShowAddModal(false);
        await loadOverview();
      }
    } catch {
      setError('Gagal mengirim permintaan ke server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async (
    target: AdminUserSummary,
    patch: { role?: 'user' | 'admin'; is_suspended?: boolean }
  ) => {
    if (mode === 'local') {
      setOverview((prev) => {
        if (!prev) return prev;
        const users = prev.users.map((u) => (u.id === target.id ? { ...u, ...patch } : u));
        return {
          stats: {
            ...prev.stats,
            activeUsers: users.filter((u) => !u.is_suspended).length,
            suspendedUsers: users.filter((u) => u.is_suspended).length,
          },
          users,
        };
      });
      return;
    }

    setError(null);
    const res = await fetch(`${API_URL}/api/admin/users/${target.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session?.access_token}`,
      },
      body: JSON.stringify(patch),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || 'Gagal memperbarui pengguna.');
      return;
    }
    await loadOverview();
  };

  const handleDeleteUser = async (target: AdminUserSummary) => {
    const confirmed = window.confirm(
      `Hapus akun "${target.full_name}" (${target.email}) secara permanen beserta semua datanya?`
    );
    if (!confirmed) return;

    if (mode === 'local') {
      setOverview((prev) => {
        if (!prev) return prev;
        const users = prev.users.filter((u) => u.id !== target.id);
        return {
          stats: {
            ...prev.stats,
            totalUsers: users.length,
            activeUsers: users.filter((u) => !u.is_suspended).length,
            suspendedUsers: users.filter((u) => u.is_suspended).length,
          },
          users,
        };
      });
      return;
    }

    setError(null);
    const res = await fetch(`${API_URL}/api/admin/users/${target.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || 'Gagal menghapus akun pengguna.');
      return;
    }
    await loadOverview();
  };

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    if (!q) return overview.users;
    return overview.users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [overview, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Panel Admin Pengguna</h1>
          <p className="text-sm text-slate-500">
            Kelola akun teman atau pengguna lain, atur role admin, dan pantau statistik pemakaian.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#143D32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0f2f26]"
          >
            <UserPlus className="h-4 w-4" />
            Tambah pengguna
          </button>
        </div>
      </div>

      {mode === 'local' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Kamu sedang melihat <b>Pratinjau Panel Admin (Mode Lokal)</b>. Setelah terhubung ke Supabase + Railway Pro, seluruh daftar akun dan aksi di halaman ini akan langsung mengelola database Supabase asli secara real-time.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Statistik Sistem */}
      {overview && (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Total pengguna</span>
              <Users className="h-4 w-4 text-[#143D32]" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
              {overview.stats.totalUsers}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {overview.stats.activeUsers} aktif • {overview.stats.suspendedUsers} dinonaktifkan
            </p>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <p className="text-xs text-slate-500">Total agenda tercatat</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
              {overview.stats.totalTasks}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {overview.stats.pendingReminders} pengingat aktif antre
            </p>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <p className="text-xs text-slate-500">Total transaksi keuangan</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
              {overview.stats.totalTransactions}
            </p>
            <p className="mt-1 text-xs text-slate-500">Nominal tiap user tetap privat</p>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Terhubung Telegram</span>
              <Send className="h-4 w-4 text-sky-600" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
              {overview.stats.telegramLinkedUsers}
            </p>
            <p className="mt-1 text-xs text-slate-500">Aktif terima pop-up bot</p>
          </div>
        </div>
      )}

      {/* Pencarian & Daftar Pengguna */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold text-slate-900">Daftar pengguna terdaftar</h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau email..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-[#143D32] focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Memuat daftar pengguna...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Tidak ada pengguna ditemukan.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredUsers.map((u) => {
              const isSelf = u.id === profile?.id;
              return (
                <div
                  key={u.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {u.full_name || 'Tanpa nama'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          u.role === 'admin'
                            ? 'bg-[#E7F3EE] text-[#143D32]'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {u.role === 'admin' ? 'Admin' : 'Pengguna'}
                      </span>
                      {u.is_suspended && (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          Dinonaktifkan
                        </span>
                      )}
                      {u.telegram_linked && (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                          Telegram
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {u.email} • Daftar {formatShortDate(u.created_at)}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {u.wallet_count} dompet • {u.task_count} agenda • {u.tx_count} transaksi
                    </p>
                  </div>

                  {isSelf ? (
                    <span className="self-start rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 sm:self-auto">
                      Akun kamu saat ini
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() =>
                          handleUpdateUser(u, { role: u.role === 'admin' ? 'user' : 'admin' })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {u.role === 'admin' ? (
                          <>
                            <ShieldOff className="h-3.5 w-3.5" />
                            Turunkan ke User
                          </>
                        ) : (
                          <>
                            <Shield className="h-3.5 w-3.5 text-[#143D32]" />
                            Jadikan Admin
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleUpdateUser(u, { is_suspended: !u.is_suspended })}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                          u.is_suspended
                            ? 'bg-[#E7F3EE] text-[#143D32] hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {u.is_suspended ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Aktifkan
                          </>
                        ) : (
                          <>
                            <Ban className="h-3.5 w-3.5" />
                            Nonaktifkan
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleDeleteUser(u)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus akun permanen"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Tambah Pengguna Baru */}
      {showAddModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Tambah akun pengguna baru</h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama panggilan</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Raka"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="teman@gmail.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kata sandi awal (min. 6 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as 'user' | 'admin')}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                >
                  <option value="user">Pengguna biasa (User)</option>
                  <option value="admin">Admin (Bisa kelola pengguna)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#143D32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f2f26] disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Buat akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
