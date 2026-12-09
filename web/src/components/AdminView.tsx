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
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatShortDate } from '../lib/format';
import { API_URL } from '../lib/supabase';
import type { AdminOverview, AdminUserSummary } from '../types/models';
import { Btn, Chip, EmptyState, Field, Modal, PageBanner, inputCls } from './ui';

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
      <PageBanner
        tone="ink"
        pose="shield"
        title="Pos Admin Pengguna"
        desc="Kelola akun teman-temanmu, atur izin admin, bekukan akun yang bermasalah, dan pantau aktivitas sistem."
        actions={
          <>
            <Btn
              variant="yellow"
              onClick={() => setShowAddModal(true)}
              icon={<UserPlus className="h-4 w-4" />}
            >
              Tambah pengguna
            </Btn>
            <Btn
              variant="paper"
              onClick={loadOverview}
              icon={<RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />}
            >
              Segarkan
            </Btn>
          </>
        }
      />

      {mode === 'local' && (
        <div className="kk-flat bg-kuning/45 px-4 py-3 text-xs font-extrabold text-ink">
          Kamu sedang melihat Pratinjau Pos Admin (Mode Demo Lokal). Saat login ke Supabase Cloud, semua aksi di bawah ini langsung mengelola akun pengguna asli.
        </div>
      )}

      {error && (
        <div className="kk-flat bg-merah px-4 py-3 text-xs font-extrabold text-white">{error}</div>
      )}

      {/* 4 Kartu Statistik */}
      {overview && (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="kk-flat bg-kuning p-4">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>TOTAL AKUN</span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-1.5 font-display text-4xl font-900 leading-none">
              {overview.stats.totalUsers}
            </p>
            <p className="mt-1 text-xs font-bold text-ink/80">
              {overview.stats.activeUsers} aktif • {overview.stats.suspendedUsers} dibekukan
            </p>
          </div>

          <div className="kk-flat bg-white p-4">
            <p className="text-xs font-extrabold text-biru">AGENDA TERCATAT</p>
            <p className="mt-1.5 font-display text-4xl font-900 leading-none">
              {overview.stats.totalTasks}
            </p>
            <p className="mt-1 text-xs font-bold text-abu">
              {overview.stats.pendingReminders} alarm aktif antre
            </p>
          </div>

          <div className="kk-flat bg-white p-4">
            <p className="text-xs font-extrabold text-hijau">MUTASI KAS</p>
            <p className="mt-1.5 font-display text-4xl font-900 leading-none">
              {overview.stats.totalTransactions}
            </p>
            <p className="mt-1 text-xs font-bold text-abu">Saldo tiap akun tetap privat</p>
          </div>

          <div className="kk-flat bg-biru p-4 text-white">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span>BOT TELEGRAM</span>
              <Send className="h-4 w-4 text-kuning" />
            </div>
            <p className="mt-1.5 font-display text-4xl font-900 leading-none">
              {overview.stats.telegramLinkedUsers}
            </p>
            <p className="mt-1 text-xs font-bold text-white/85">Akun tersambung ke bot</p>
          </div>
        </div>
      )}

      {/* Buku Induk Pengguna */}
      <div className="kk-card overflow-hidden bg-white">
        <div className="flex flex-col gap-3 border-b-2 border-ink bg-wall p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-2xl font-900 uppercase">Buku Induk Pengguna</h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-abu" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau email..."
              className="w-full py-2 pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm font-bold text-abu">Memuat daftar pengguna...</p>
        ) : filteredUsers.length === 0 ? (
          <div className="p-6">
            <EmptyState pose="shield" title="Pengguna tidak ditemukan" />
          </div>
        ) : (
          <div className="divide-y-2 divide-ink/10">
            {filteredUsers.map((u) => {
              const isSelf = u.id === profile?.id;
              return (
                <div
                  key={u.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-base font-extrabold text-ink">
                        {u.full_name || 'Tanpa nama'}
                      </span>
                      <Chip tone={u.role === 'admin' ? 'yellow' : 'paper'}>
                        {u.role === 'admin' ? 'Admin' : 'Pengguna'}
                      </Chip>
                      {u.is_suspended && <span className="kk-stamp text-merah">DIBEKUKAN</span>}
                      {u.telegram_linked && <Chip tone="blue">Telegram Aktif</Chip>}
                    </div>
                    <p className="mt-1 text-xs font-bold text-abu">
                      {u.email} • Terdaftar {formatShortDate(u.created_at)}
                    </p>
                    <p className="mt-1 text-xs font-extrabold text-ink/80">
                      {u.wallet_count} dompet • {u.task_count} agenda • {u.tx_count} transaksi
                    </p>
                  </div>

                  {isSelf ? (
                    <Chip tone="lime">Akun kamu sekarang</Chip>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Btn
                        size="sm"
                        variant="paper"
                        onClick={() =>
                          handleUpdateUser(u, { role: u.role === 'admin' ? 'user' : 'admin' })
                        }
                        icon={
                          u.role === 'admin' ? (
                            <ShieldOff className="h-3.5 w-3.5" />
                          ) : (
                            <Shield className="h-3.5 w-3.5 text-biru" />
                          )
                        }
                      >
                        {u.role === 'admin' ? 'Jadikan User' : 'Jadikan Admin'}
                      </Btn>

                      <Btn
                        size="sm"
                        variant={u.is_suspended ? 'green' : 'yellow'}
                        onClick={() => handleUpdateUser(u, { is_suspended: !u.is_suspended })}
                        icon={
                          u.is_suspended ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Ban className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        {u.is_suspended ? 'Aktifkan' : 'Bekukan'}
                      </Btn>

                      <Btn
                        size="sm"
                        variant="red"
                        onClick={() => handleDeleteUser(u)}
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        title="Hapus akun permanen"
                      >
                        Hapus
                      </Btn>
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
        <Modal
          title="Daftarkan Pengguna Baru"
          subtitle="Akun langsung aktif tanpa perlu verifikasi email"
          pose="shield"
          onClose={() => setShowAddModal(false)}
        >
          <form onSubmit={handleCreateUser} className="space-y-3.5">
            <Field label="Nama panggilan">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Contoh: Raka"
                className={inputCls}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="teman@gmail.com"
                className={inputCls}
              />
            </Field>
            <Field label="Kata sandi awal (min. 6 karakter)">
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className={inputCls}
              />
            </Field>
            <Field label="Peran akun">
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'user' | 'admin')}
                className={inputCls}
              >
                <option value="user">Pengguna biasa</option>
                <option value="admin">Admin (bisa kelola pengguna)</option>
              </select>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="paper" onClick={() => setShowAddModal(false)}>
                Batal
              </Btn>
              <Btn type="submit" variant="ink" disabled={submitting}>
                {submitting ? 'Menyimpan...' : 'Buat akun'}
              </Btn>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
