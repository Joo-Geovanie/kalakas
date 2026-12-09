import { Hono } from 'hono';
import { z } from 'zod';
import { getSupabaseAdmin } from '../lib/supabase.js';

export const adminRoutes = new Hono();

async function verifyAdmin(authHeader: string | undefined): Promise<{ userId: string } | { error: string; status: 401 | 403 | 503 }> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return { error: 'Supabase belum dikonfigurasi di server', status: 503 };
  }
  if (!authHeader?.startsWith('Bearer ')) {
    return { error: 'Token autentikasi tidak ditemukan', status: 401 };
  }

  const token = authHeader.slice(7);
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) {
    return { error: 'Sesi tidak valid atau kedaluwarsa', status: 401 };
  }

  const { data: profile } = await sb
    .from('profiles')
    .select('role, is_suspended')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!profile || profile.role !== 'admin' || profile.is_suspended) {
    return { error: 'Akses ditolak: khusus Admin KalaKas', status: 403 };
  }

  return { userId: data.user.id };
}

// 1. Ambil statistik global + daftar semua pengguna beserta ringkasan aktivitas
adminRoutes.get('/overview', async (c) => {
  const auth = await verifyAdmin(c.req.header('Authorization'));
  if ('error' in auth) return c.json({ error: auth.error }, auth.status);

  const sb = getSupabaseAdmin()!;

  const [profilesRes, walletsRes, tasksRes, txRes, channelsRes, pendingRemRes] = await Promise.all([
    sb
      .from('profiles')
      .select('id, email, full_name, role, is_suspended, created_at')
      .order('created_at', { ascending: false }),
    sb.from('wallets').select('user_id').eq('is_archived', false),
    sb.from('tasks').select('user_id'),
    sb.from('transactions').select('user_id'),
    sb
      .from('notification_channels')
      .select('user_id, channel_type')
      .eq('is_active', true),
    sb
      .from('reminders')
      .select('id', { count: 'exact', head: true })
      .in('status', ['pending', 'snoozed']),
  ]);

  if (profilesRes.error) {
    return c.json({ error: profilesRes.error.message }, 500);
  }

  const countByUser = (rows: Array<{ user_id: string }> | null) => {
    const map = new Map<string, number>();
    for (const row of rows ?? []) {
      map.set(row.user_id, (map.get(row.user_id) || 0) + 1);
    }
    return map;
  };

  const walletCounts = countByUser(walletsRes.data);
  const taskCounts = countByUser(tasksRes.data);
  const txCounts = countByUser(txRes.data);
  const tgSet = new Set(
    (channelsRes.data ?? [])
      .filter((ch) => ch.channel_type === 'telegram')
      .map((ch) => ch.user_id)
  );

  const users = (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    email: p.email,
    full_name: p.full_name,
    role: p.role as 'admin' | 'user',
    is_suspended: Boolean(p.is_suspended),
    created_at: p.created_at,
    wallet_count: walletCounts.get(p.id) || 0,
    task_count: taskCounts.get(p.id) || 0,
    tx_count: txCounts.get(p.id) || 0,
    telegram_linked: tgSet.has(p.id),
  }));

  const stats = {
    totalUsers: users.length,
    activeUsers: users.filter((u) => !u.is_suspended).length,
    suspendedUsers: users.filter((u) => u.is_suspended).length,
    totalTasks: (tasksRes.data ?? []).length,
    totalTransactions: (txRes.data ?? []).length,
    pendingReminders: pendingRemRes.count ?? 0,
    telegramLinkedUsers: tgSet.size,
  };

  return c.json({ stats, users });
});

// 2. Buat pengguna baru langsung dari panel Admin (langsung aktif tanpa tunggu email verifikasi)
const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(1).max(80),
  role: z.enum(['user', 'admin']).default('user'),
});

adminRoutes.post('/users', async (c) => {
  const auth = await verifyAdmin(c.req.header('Authorization'));
  if ('error' in auth) return c.json({ error: auth.error }, auth.status);

  const parsed = createUserSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: 'Data pengguna tidak valid (email & password minimal 6 karakter)' }, 400);
  }

  const sb = getSupabaseAdmin()!;
  const { data, error } = await sb.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });

  if (error || !data.user) {
    return c.json({ error: error?.message || 'Gagal membuat akun pengguna' }, 400);
  }

  // Pastikan role sesuai pilihan admin
  await sb
    .from('profiles')
    .update({ role: parsed.data.role, full_name: parsed.data.fullName })
    .eq('id', data.user.id);

  return c.json({ ok: true, id: data.user.id });
});

// 3. Ubah role (user <-> admin) atau status suspend / aktifkan kembali
const updateUserSchema = z.object({
  role: z.enum(['user', 'admin']).optional(),
  is_suspended: z.boolean().optional(),
});

adminRoutes.patch('/users/:id', async (c) => {
  const auth = await verifyAdmin(c.req.header('Authorization'));
  if ('error' in auth) return c.json({ error: auth.error }, auth.status);

  const targetId = c.req.param('id');
  if (targetId === auth.userId) {
    return c.json({ error: 'Tidak dapat mengubah role atau menonaktifkan akunmu sendiri' }, 400);
  }

  const parsed = updateUserSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: 'Permintaan pembaruan tidak valid' }, 400);
  }

  const sb = getSupabaseAdmin()!;
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsed.data.role !== undefined) updates.role = parsed.data.role;
  if (parsed.data.is_suspended !== undefined) updates.is_suspended = parsed.data.is_suspended;

  const { error } = await sb.from('profiles').update(updates).eq('id', targetId);
  if (error) return c.json({ error: error.message }, 500);

  // Sinkronkan ban di Supabase Auth agar user yang di-suspend langsung terblokir login-nya
  if (parsed.data.is_suspended !== undefined) {
    await sb.auth.admin.updateUserById(targetId, {
      ban_duration: parsed.data.is_suspended ? '876000h' : 'none',
    });
  }

  return c.json({ ok: true });
});

// 4. Hapus pengguna secara permanen (otomatis menghapus semua data miliknya lewat cascade)
adminRoutes.delete('/users/:id', async (c) => {
  const auth = await verifyAdmin(c.req.header('Authorization'));
  if ('error' in auth) return c.json({ error: auth.error }, auth.status);

  const targetId = c.req.param('id');
  if (targetId === auth.userId) {
    return c.json({ error: 'Tidak dapat menghapus akun admin yang sedang kamu pakai' }, 400);
  }

  const sb = getSupabaseAdmin()!;
  const { error } = await sb.auth.admin.deleteUser(targetId);
  if (error) return c.json({ error: error.message }, 500);

  return c.json({ ok: true });
});
