import { Hono } from 'hono';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { answerTelegramCallback, sendTelegramMessage } from '../lib/push.js';
import { formatRupiah, parseQuickText } from '../lib/parser.js';

export const telegramRoutes = new Hono();

interface TelegramUpdate {
  message?: {
    chat: { id: number; first_name?: string };
    text?: string;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number } };
  };
}

telegramRoutes.post('/webhook', async (c) => {
  const secretHeader = c.req.header('x-telegram-bot-api-secret-token');
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (expectedSecret && secretHeader !== expectedSecret) {
    return c.json({ error: 'Unauthorized webhook' }, 401);
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return c.json({ ok: true, note: 'Supabase belum dikonfigurasi' });
  }

  const update = (await c.req.json()) as TelegramUpdate;

  // 1. Handle tombol inline dari pop-up pengingat Telegram
  if (update.callback_query) {
    const cq = update.callback_query;
    const data = cq.data || '';
    const chatId = String(cq.message?.chat.id || '');
    const [action, id1, id2] = data.split(':');

    if (action === 'done' && id1 && id2) {
      await sb.from('tasks').update({ status: 'done', completed_at: new Date().toISOString() }).eq('id', id1);
      await sb.from('reminders').update({ status: 'acknowledged' }).eq('id', id2);
      await answerTelegramCallback(cq.id, 'Agenda ditandai selesai!');
      if (chatId) await sendTelegramMessage(chatId, '✅ Agenda sudah ditandai <b>Selesai</b>.');
    } else if (action === 'snooze' && id1 && id2) {
      const mins = Number(id2) || 10;
      const next = new Date(Date.now() + mins * 60 * 1000).toISOString();
      await sb.from('reminders').update({ status: 'snoozed', trigger_at: next }).eq('id', id1);
      await answerTelegramCallback(cq.id, `Ditunda ${mins} menit.`);
      if (chatId) await sendTelegramMessage(chatId, `⏰ Pengingat ditunda <b>${mins} menit</b>.`);
    } else if (action === 'ack' && id1) {
      await sb.from('reminders').update({ status: 'acknowledged' }).eq('id', id1);
      await answerTelegramCallback(cq.id, 'Pengingat dimatikan.');
    }
    return c.json({ ok: true });
  }

  // 2. Handle pesan teks masuk
  const msg = update.message;
  if (!msg?.text) return c.json({ ok: true });

  const chatId = String(msg.chat.id);
  const text = msg.text.trim();

  // A. Linking akun: /start <TOKEN>
  if (text.startsWith('/start')) {
    const parts = text.split(/\s+/);
    const token = parts[1];
    if (!token) {
      await sendTelegramMessage(
        chatId,
        'Halo! Untuk menghubungkan akun KalaKas kamu, buka menu <b>Pengaturan → Hubungkan Telegram</b> di aplikasi web/Android KalaKas lalu klik tautannya.'
      );
      return c.json({ ok: true });
    }

    const { data: tokenRow } = await sb
      .from('telegram_link_tokens')
      .select('token, user_id, expires_at, used_at')
      .eq('token', token)
      .maybeSingle();

    if (!tokenRow || tokenRow.used_at || new Date(tokenRow.expires_at) < new Date()) {
      await sendTelegramMessage(
        chatId,
        '⚠️ Kode tautan tidak valid atau sudah kedaluwarsa. Silakan buat kode baru di Pengaturan KalaKas.'
      );
      return c.json({ ok: true });
    }

    await sb.from('notification_channels').upsert(
      {
        user_id: tokenRow.user_id,
        channel_type: 'telegram',
        device_label: `Telegram (${msg.chat.first_name || 'User'})`,
        telegram_chat_id: chatId,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'telegram_chat_id' }
    );

    await sb
      .from('telegram_link_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('token', token);

    await sendTelegramMessage(
      chatId,
      [
        '🎉 <b>Akun KalaKas berhasil terhubung!</b>',
        '',
        'Sekarang kamu bisa:',
        '• Terima pop-up pengingat Anti-Lupa langsung di sini',
        '• Catat cepat pengeluaran: <code>kopi 25rb gopay</code>',
        '• Catat cepat pemasukan: <code>gaji 8jt bca</code>',
        '• Buat agenda cepat: <code>ingatkan bayar listrik besok 19:00 !kritis</code>',
        '• Cek saldo: <code>/saldo</code> | Cek agenda hari ini: <code>/hariini</code>',
      ].join('\n')
    );
    return c.json({ ok: true });
  }

  // Cari user yang terhubung dengan chat_id ini
  const { data: channel } = await sb
    .from('notification_channels')
    .select('user_id')
    .eq('channel_type', 'telegram')
    .eq('telegram_chat_id', chatId)
    .eq('is_active', true)
    .maybeSingle();

  if (!channel) {
    await sendTelegramMessage(
      chatId,
      'Akun Telegram ini belum terhubung dengan KalaKas. Buka <b>Pengaturan → Hubungkan Telegram</b> di aplikasi terlebih dahulu.'
    );
    return c.json({ ok: true });
  }

  const userId = channel.user_id;

  // B. Perintah /saldo
  if (text === '/saldo') {
    const [{ data: wallets }, { data: pockets }] = await Promise.all([
      sb.from('wallets').select('name, balance').eq('user_id', userId).eq('is_archived', false),
      sb.from('investment_pockets').select('name, platform, current_value').eq('user_id', userId),
    ]);

    const walletTotal = (wallets ?? []).reduce((acc, w) => acc + Number(w.balance), 0);
    const investTotal = (pockets ?? []).reduce((acc, p) => acc + Number(p.current_value), 0);

    const lines = [
      '💰 <b>Ringkasan Saldo & Kekayaan</b>',
      '',
      '<b>Dompet:</b>',
      ...(wallets ?? []).map((w) => `• ${w.name}: <b>${formatRupiah(Number(w.balance))}</b>`),
      '',
      '<b>Investasi:</b>',
      ...(pockets?.length
        ? pockets.map((p) => `• ${p.name} (${p.platform}): <b>${formatRupiah(Number(p.current_value))}</b>`)
        : ['• Belum ada kantong investasi']),
      '',
      `📊 <b>Total Kekayaan Bersih: ${formatRupiah(walletTotal + investTotal)}</b>`,
    ];

    await sendTelegramMessage(chatId, lines.join('\n'));
    return c.json({ ok: true });
  }

  // C. Perintah /hariini
  if (text === '/hariini') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const { data: tasks } = await sb
      .from('tasks')
      .select('title, start_at, priority, status')
      .eq('user_id', userId)
      .eq('status', 'todo')
      .gte('start_at', start.toISOString())
      .lte('start_at', end.toISOString())
      .order('start_at', { ascending: true });

    if (!tasks?.length) {
      await sendTelegramMessage(chatId, '✨ Tidak ada agenda tersisa hari ini. Santai atau tambah baru dengan ketik <code>ingatkan ...</code>');
    } else {
      const lines = [
        '📅 <b>Agenda & Tugas Hari Ini</b>',
        '',
        ...tasks.map((t) => {
          const jam = t.start_at
            ? new Date(t.start_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
            : 'Seharian';
          return `• [${jam}] <b>${t.title}</b>`;
        }),
      ];
      await sendTelegramMessage(chatId, lines.join('\n'));
    }
    return c.json({ ok: true });
  }

  // C2. Perintah /olahraga atau catat cepat olahraga via chat ("olahraga jalan 30 menit 2.5km" / "gym 45 menit")
  if (text === '/olahraga') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const { data: wLogs } = await sb
      .from('workout_logs')
      .select('title, duration_min, distance_km')
      .eq('user_id', userId)
      .gte('logged_at', start.toISOString());

    if (!wLogs?.length) {
      await sendTelegramMessage(
        chatId,
        '🏃 Belum ada catatan olahraga hari ini.\nKetik contoh: <code>olahraga jalan 25 menit 2km</code> atau <code>gym 45 menit</code>'
      );
    } else {
      const totalMin = wLogs.reduce((s, w) => s + Number(w.duration_min || 0), 0);
      const totalKm = wLogs.reduce((s, w) => s + Number(w.distance_km || 0), 0);
      await sendTelegramMessage(
        chatId,
        [
          `💪 <b>Olahraga Hari Ini: ${totalMin} menit${totalKm > 0 ? ` (${totalKm.toFixed(1)} km)` : ''}</b>`,
          '',
          ...wLogs.map(
            (w) =>
              `• ${w.title}: <b>${w.duration_min} mnt</b>${w.distance_km ? ` (${w.distance_km} km)` : ''}`
          ),
        ].join('\n')
      );
    }
    return c.json({ ok: true });
  }

  const workoutMatch = text.match(
    /^(?:olahraga\s+)?(jalan(?:\s+kaki)?|lari|jogging|gym|sepeda|renang|stretching)\b.*?(\d+)\s*(?:menit|mnt|min)\b(?:.*?(\d+(?:[.,]\d+)?)\s*km\b)?/i
  );
  if (workoutMatch) {
    const rawAct = workoutMatch[1].toLowerCase();
    const mins = Number(workoutMatch[2]);
    const km = workoutMatch[3] ? Number(workoutMatch[3].replace(',', '.')) : null;
    const actMap: Record<string, string> = {
      jalan: 'jalan',
      'jalan kaki': 'jalan',
      lari: 'lari',
      jogging: 'lari',
      gym: 'gym',
      sepeda: 'sepeda',
      renang: 'renang',
      stretching: 'stretching',
    };
    const activityType = actMap[rawAct] || 'olahraga_ringan';
    await sb.from('workout_logs').insert({
      user_id: userId,
      activity_type: activityType,
      title: `Olahraga ${rawAct}`,
      duration_min: mins,
      distance_km: km,
    });
    await sendTelegramMessage(
      chatId,
      `💪 <b>Olahraga tercatat!</b>\nAktivitas: ${rawAct}\nDurasi: <b>${mins} menit</b>${km ? `\nJarak: <b>${km} km</b>` : ''}`
    );
    return c.json({ ok: true });
  }

  // D. Natural Language Quick Capture (Transaksi atau Agenda)
  const parsed = parseQuickText(text);
  if (!parsed) {
    await sendTelegramMessage(
      chatId,
      'Format belum dikenali. Contoh:\n• <code>kopi 25rb gopay</code>\n• <code>gaji 8jt bca</code>\n• <code>ingatkan meeting besok 14:00 !tinggi</code>\n• <code>/saldo</code> atau <code>/hariini</code>'
    );
    return c.json({ ok: true });
  }

  if (parsed.kind === 'task') {
    const { data: task } = await sb
      .from('tasks')
      .insert({
        user_id: userId,
        title: parsed.title,
        start_at: parsed.dueAt.toISOString(),
        due_at: parsed.dueAt.toISOString(),
        priority: parsed.priority,
        task_type: 'agenda',
      })
      .select('id')
      .single();

    if (task) {
      await sb.from('reminders').insert({
        user_id: userId,
        task_id: task.id,
        trigger_at: parsed.dueAt.toISOString(),
        is_persistent: parsed.priority === 'high' || parsed.priority === 'critical',
        snooze_interval_min: 10,
      });
    }

    await sendTelegramMessage(
      chatId,
      `📌 Agenda tersimpan: <b>${parsed.title}</b>\n⏰ Pengingat: ${parsed.dueAt.toLocaleString('id-ID')}`
    );
    return c.json({ ok: true });
  }

  // Transaksi cepat
  const { data: wallets } = await sb
    .from('wallets')
    .select('id, name')
    .eq('user_id', userId)
    .eq('is_archived', false);

  const chosenWallet =
    (parsed.walletHint
      ? wallets?.find((w) => w.name.toLowerCase().includes(parsed.walletHint!))
      : null) ?? wallets?.[0];

  if (!chosenWallet) {
    await sendTelegramMessage(chatId, 'Kamu belum memiliki dompet aktif di KalaKas.');
    return c.json({ ok: true });
  }

  await sb.from('transactions').insert({
    user_id: userId,
    wallet_id: chosenWallet.id,
    type: parsed.type,
    amount: parsed.amount,
    note: parsed.note,
  });

  const label = parsed.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
  await sendTelegramMessage(
    chatId,
    `✅ <b>${label} tercatat!</b>\nNominal: <b>${formatRupiah(parsed.amount)}</b>\nDompet: ${chosenWallet.name}\nCatatan: ${parsed.note}`
  );
  return c.json({ ok: true });
});
