import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { z } from 'zod';
import { getSupabaseAdmin, isSupabaseConfigured } from './lib/supabase.js';
import { isWebPushConfigured, sendWebPush } from './lib/push.js';
import { adminRoutes } from './routes/admin.js';
import { telegramRoutes } from './routes/telegram.js';
import { startReminderCron } from './worker/reminderCron.js';

const app = new Hono();

app.use(
  '/api/*',
  cors({
    origin: (origin) => origin || '*',
    allowHeaders: ['Authorization', 'Content-Type'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

// Helper verifikasi JWT Supabase user pada endpoint terproteksi
async function requireAuthUser(authHeader: string | undefined): Promise<string | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const token = authHeader.slice(7);
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

// Health check untuk Railway Pro
app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    service: 'kalakas-server',
    supabaseConfigured: isSupabaseConfigured,
    webPushConfigured: isWebPushConfigured,
    telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    timestamp: new Date().toISOString(),
  });
});

// The label and the APK are published together after signing and versionCode checks.
let apkLookup: Promise<{ build: number; sha256: string } | null> | undefined;
let apkExpiresAt = 0;
app.get('/api/android/latest', async (c) => {
  if (!apkLookup || Date.now() >= apkExpiresAt) {
    apkExpiresAt = Date.now() + 300_000;
    apkLookup = (async () => {
      const response = await fetch('https://api.github.com/repos/Joo-Geovanie/kalakas/releases/tags/latest-apk', {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'KalaKas-Update' },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error('Release unavailable');
      const release = await response.json() as {
        draft: boolean; prerelease: boolean; assets: { name: string; state: string; label: string | null; digest?: string }[];
      };
      const asset = release.assets.find(a => a.name === 'KalaKas.apk' && a.state === 'uploaded');
      const build = Number(/^Build ([1-9]\d*)$/.exec(asset?.label ?? '')?.[1]);
      if (release.draft || release.prerelease || !Number.isSafeInteger(build)) throw new Error('Build unavailable');
      const sha256 = /^sha256:([a-f0-9]{64})$/.exec(asset?.digest ?? '')?.[1];
      if (!sha256) throw new Error('Checksum unavailable');
      return { build, sha256 };
    })().catch(() => {
      apkExpiresAt = Date.now() + 60_000;
      return null;
    });
  }
  const latest = await apkLookup;
  if (latest === null) return c.json({ error: 'Versi APK belum tersedia.' }, 503);
  c.header('Cache-Control', 'public, max-age=60');
  return c.json(latest);
});

// Daftarkan Web Push Subscription (Desktop Browser / PWA)
const subscribeSchema = z.object({
  deviceLabel: z.string().max(120).optional(),
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string(),
      auth: z.string(),
    }),
  }),
});

app.post('/api/push/subscribe', async (c) => {
  const userId = await requireAuthUser(c.req.header('Authorization'));
  if (!userId) return c.json({ error: 'Silakan login terlebih dahulu' }, 401);

  const parsed = subscribeSchema.safeParse(await c.req.json());
  if (!parsed.success) return c.json({ error: 'Format subscription tidak valid' }, 400);

  const sb = getSupabaseAdmin()!;
  const { error } = await sb.from('notification_channels').insert({
    user_id: userId,
    channel_type: 'web_push',
    device_label: parsed.data.deviceLabel || 'Desktop Browser',
    push_subscription: parsed.data.subscription,
    is_active: true,
  });

  if (error) return c.json({ error: error.message }, 500);
  return c.json({ ok: true });
});

// Uji kirim Web Push langsung ke semua browser aktif user
app.post('/api/push/test', async (c) => {
  const userId = await requireAuthUser(c.req.header('Authorization'));
  if (!userId) return c.json({ error: 'Silakan login terlebih dahulu' }, 401);

  const sb = getSupabaseAdmin()!;
  const { data: channels } = await sb
    .from('notification_channels')
    .select('push_subscription')
    .eq('user_id', userId)
    .eq('channel_type', 'web_push')
    .eq('is_active', true);

  let sent = 0;
  for (const ch of channels ?? []) {
    if (ch.push_subscription) {
      const res = await sendWebPush(ch.push_subscription, {
        title: 'Tes Pop-up KalaKas',
        body: 'Pengingat desktop sudah aktif dan siap bekerja 24/7 dari Railway!',
        url: '/',
      });
      if (res.ok) sent++;
    }
  }
  return c.json({ ok: true, sent });
});

// Generate kode tautan 10 menit untuk menghubungkan Telegram Bot per-user
app.post('/api/telegram/link-token', async (c) => {
  const userId = await requireAuthUser(c.req.header('Authorization'));
  if (!userId) return c.json({ error: 'Silakan login terlebih dahulu' }, 401);

  const sb = getSupabaseAdmin()!;
  const token = crypto.randomBytes(12).toString('hex');
  const { error } = await sb.from('telegram_link_tokens').insert({
    token,
    user_id: userId,
  });

  if (error) return c.json({ error: error.message }, 500);
  return c.json({
    ok: true,
    token,
    command: `/start ${token}`,
  });
});

// Webhook Telegram Bot & Panel Admin Kelola Pengguna
app.route('/api/telegram', telegramRoutes);
app.route('/api/admin', adminRoutes);

// Sajikan file frontend (web/dist) saat berjalan di produksi Railway Pro
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDistPath = path.resolve(__dirname, '../../web/dist');

if (fs.existsSync(webDistPath)) {
  app.use('/*', serveStatic({ root: path.relative(process.cwd(), webDistPath) }));
  app.get('*', (c) => {
    const indexHtml = fs.readFileSync(path.join(webDistPath, 'index.html'), 'utf-8');
    return c.html(indexHtml);
  });
}

// Mulai background cron worker 24/7
startReminderCron();

const port = Number(process.env.PORT || 3001);
serve({ fetch: app.fetch, port }, () => {
  console.log(`[KalaKas Server] Berjalan di http://localhost:${port}`);
});
