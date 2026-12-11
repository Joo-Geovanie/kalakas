# KalaKas — Agenda Anti-Lupa, Multi-Dompet & Investasi Manual

Aplikasi **Personal Life OS** ringan dan gratis (1 codebase untuk **Web PWA** + **Android `.apk`** via Capacitor) dengan backend 24/7 di **Railway Pro** dan database multi-user di **Supabase Free Tier**.

---

## Fitur Utama
- **Agenda & Kalender Anti-Lupa:** Tampilan kalender bulanan, checklist sub-tugas, pengulangan jadwal, dan **Pop-up Alarm Membandel (*Nagging Reminder*)** dengan tombol *Selesai*, *Tunda 10 mnt*, *Tunda 1 jam*, serta suara chime.
- **Catat Cepat 1-Baris:** Ketik `"Kopi 28rb gopay"` untuk catat pengeluaran atau `"Bayar listrik besok 19:00 !kritis"` untuk buat agenda + alarm otomatis.
- **Multi-Dompet & Arus Kas:** Cash, BCA, GoPay, Bank Jago, OVO, Kartu Kredit, dll — lengkap dengan **Transfer Antar-Dompet (+ biaya admin)**, rekonsiliasi saldo 1-klik, anggaran kategori, dan **Bayar Tagihan 1-klik** langsung dari jadwal kalender/alarm.
- **Investasi Manual Praktis:** Catat di mana saja uang ditaruh (Bibit, Deposito, Emas, Saham, Kripto), setor/tarik terhubung dompet, update nilai terkini manual, dan grafik alokasi total kekayaan (*Net Worth*).
- **Multi-User + Panel Admin + Bot Telegram:** Siap dipakai teman/orang lain dengan isolasi data Supabase RLS, **Panel Admin** khusus untuk mengelola akun pengguna (tambah user, ubah role, nonaktifkan/aktifkan, hapus), serta Bot Telegram untuk pengingat & catat cepat lewat chat.

---

## 1. Jalankan Secara Lokal (Langsung Bisa Dicoba!)

Tanpa perlu konfigurasi `.env` apa pun, aplikasi langsung berjalan dalam **Mode Lokal (Demo)** dengan data contoh:

```bash
npm install
npm run dev
```

Buka **http://localhost:5173** di browser.

---

## 2. Hubungkan ke Supabase Free Tier (Multi-User & Sync Realtime)

1. Buat proyek gratis di [supabase.com](https://supabase.com).
2. Buka **SQL Editor** di dashboard Supabase, lalu salin & jalankan seluruh isi file:
   `supabase/migrations/001_initial_schema.sql`
3. Salin `web/.env.example` menjadi `web/.env`, lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
4. Salin `server/.env.example` menjadi `server/.env`, lalu isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`.

---

## 3. Deploy ke Railway Pro (Web + API + Cron 24/7 + Bot Telegram)

File `railway.toml` sudah disiapkan agar **1 service Railway Pro** menjalankan Frontend Web, Backend API, Cron Worker Anti-Lupa (yang juga menjaga Supabase Free Tier agar tidak pernah *auto-pause*), dan Bot Telegram sekaligus:

1. Push folder ini ke repository GitHub.
2. Di Railway Pro, pilih **New Project → Deploy from GitHub repo**.
3. Masukkan Environment Variables (dari `server/.env.example` dan `web/.env.example`).
4. Untuk mengaktifkan Desktop Web Push (gratis), generate VAPID keys sekali lewat terminal:
   ```bash
   npx web-push generate-vapid-keys
   ```
   Masukkan ke `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VITE_VAPID_PUBLIC_KEY`.
5. Untuk mengaktifkan Bot Telegram:
   - Buat bot di `@BotFather`, masukkan token ke `TELEGRAM_BOT_TOKEN`.
   - Daftarkan webhook ke domain Railway kamu:
     ```bash
     curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
       -H "Content-Type: application/json" \
       -d '{"url":"https://<DOMAIN_RAILWAY>/api/telegram/webhook","secret_token":"<TELEGRAM_WEBHOOK_SECRET>"}'
     ```

---

## 4. Build File Android `.apk` (Gratis Tanpa Play Store)

Ada 2 cara gratis untuk menghasilkan file `.apk`:

**Cara A — Otomatis & Gratis di Cloud (GitHub Actions, tanpa install Android Studio!):**
1. Perubahan web terbit lewat Railway saat push ke `main`. Buka ulang aplikasi untuk memuatnya.
2. Perubahan native Android, suara, ikon, atau dependensi memicu build APK otomatis. Workflow juga dapat dijalankan manual.
3. Unduh [KalaKas.apk](https://github.com/Joo-Geovanie/kalakas/releases/download/latest-apk/KalaKas.apk) dan pilih **Perbarui** untuk memperbarui instalasi dengan sertifikat rilis yang sama.

**Cara B — Build Lokal di PC (butuh Java JDK 17+ & Android Studio):**
```bash
npm run android:add   # Cukup sekali di awal
npm run android:sync  # Build web terbaru dan sinkronkan ke proyek Android
npm run android:open  # Buka di Android Studio -> Build -> Build APK(s)
```

File `.apk` hasil build dapat langsung di-install di HP Android atau ditaruh di `web/public/downloads/kalakas-latest.apk` agar teman-temanmu bisa mengunduh lewat halaman `/download`.
