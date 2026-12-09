-- ============================================================================
-- KalaKas - Initial Database Schema (Supabase PostgreSQL)
-- Mengikuti Supabase Postgres Best Practices:
-- 1. Strict RLS dengan (select auth.uid()) untuk performa optimal
-- 2. Partial index untuk antrean reminder agar Cron Railway < 1ms
-- 3. Numeric(18,2) untuk akurasi Rupiah & timestamptz untuk zona waktu
-- 4. Auto-seed dompet & kategori default saat user baru mendaftar (Multi-User)
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Profil pengguna, role admin, status suspend & preferensi)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  is_suspended boolean not null default false,
  timezone text not null default 'Asia/Jakarta',
  morning_briefing_time time default '07:00',
  nightly_wrapup_time time default '21:00',
  privacy_mode_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update using ((select auth.uid()) = id);

-- Cegah user biasa mengubah role atau is_suspended milik sendiri dari klien
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if NEW.role is distinct from OLD.role or NEW.is_suspended is distinct from OLD.is_suspended then
      raise exception 'Tidak diizinkan mengubah role atau status akun secara langsung';
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_prevent_profile_escalation on public.profiles;
create trigger trg_prevent_profile_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- ----------------------------------------------------------------------------
-- 2. WALLETS (Multi-Dompet: Cash, BCA, GoPay, Kartu Kredit, dll)
-- ----------------------------------------------------------------------------
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash', 'bank', 'ewallet', 'credit_card')),
  balance numeric(18, 2) not null default 0,
  color text not null default '#143D32',
  icon text not null default 'wallet',
  include_in_net_worth boolean not null default true,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_wallets_user_id on public.wallets(user_id);

alter table public.wallets enable row level security;

create policy "wallets_all_own" on public.wallets
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 3. CATEGORIES (Kategori Pemasukan & Pengeluaran)
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('expense', 'income')),
  color text not null default '#52606D',
  icon text not null default 'tag',
  monthly_budget numeric(18, 2),
  created_at timestamptz not null default now()
);

create index if not exists idx_categories_user_id on public.categories(user_id);

alter table public.categories enable row level security;

create policy "categories_all_own" on public.categories
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 4. TASKS (Agenda Kalender, Tugas, Tagihan Rutin, & Jadwal Nabung/Invest)
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text not null default '',
  task_type text not null default 'agenda' check (task_type in ('agenda', 'todo', 'bill', 'invest_plan')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'todo' check (status in ('todo', 'done', 'archived')),
  category_tag text not null default 'Pribadi',
  start_at timestamptz,
  due_at timestamptz,
  is_all_day boolean not null default false,
  recurrence_rule text, -- null | 'daily' | 'weekly' | 'monthly' | 'yearly'
  checklist jsonb not null default '[]'::jsonb,
  meeting_url text,
  -- Sinergi Agenda <-> Keuangan (opsional untuk bill & invest_plan)
  linked_amount numeric(18, 2),
  linked_wallet_id uuid references public.wallets(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_start on public.tasks(user_id, start_at desc);
create index if not exists idx_tasks_user_status on public.tasks(user_id, status);

alter table public.tasks enable row level security;

create policy "tasks_all_own" on public.tasks
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 5. REMINDERS (Antrean Pop-up Anti-Lupa & Nagging Reminder)
-- ----------------------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  trigger_at timestamptz not null,
  is_persistent boolean not null default false,
  snooze_interval_min integer not null default 10 check (snooze_interval_min between 1 and 1440),
  nag_count integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'sent', 'snoozed', 'acknowledged', 'cancelled')),
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);

-- Partial index super cepat untuk Cron Worker Railway Pro tiap menit
create index if not exists idx_reminders_pending_due
  on public.reminders(trigger_at)
  where status in ('pending', 'snoozed');

create index if not exists idx_reminders_user_task on public.reminders(user_id, task_id);

alter table public.reminders enable row level security;

create policy "reminders_all_own" on public.reminders
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. TRANSACTIONS (Pemasukan, Pengeluaran, Transfer + Biaya Admin, Adjustment)
-- ----------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wallet_id uuid not null references public.wallets(id) on delete restrict,
  to_wallet_id uuid references public.wallets(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  linked_task_id uuid references public.tasks(id) on delete set null,
  type text not null check (type in ('income', 'expense', 'transfer', 'adjustment')),
  amount numeric(18, 2) not null check (amount >= 0),
  admin_fee numeric(18, 2) not null default 0 check (admin_fee >= 0),
  note text not null default '',
  receipt_url text,
  transacted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_user_date on public.transactions(user_id, transacted_at desc);
create index if not exists idx_transactions_wallet on public.transactions(wallet_id);

alter table public.transactions enable row level security;

create policy "transactions_all_own" on public.transactions
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. INVESTMENT_POCKETS (Kantong Investasi Manual: Bibit, Deposito, Emas, dll)
-- ----------------------------------------------------------------------------
create table if not exists public.investment_pockets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  platform text not null,
  asset_class text not null check (asset_class in ('reksadana', 'saham', 'emas', 'deposito', 'sbn', 'kripto', 'lainnya')),
  principal_amount numeric(18, 2) not null default 0,
  current_value numeric(18, 2) not null default 0,
  maturity_date date,
  notes text not null default '',
  last_valued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_investment_pockets_user on public.investment_pockets(user_id);

alter table public.investment_pockets enable row level security;

create policy "investment_pockets_all_own" on public.investment_pockets
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 8. INVESTMENT_LOGS (Riwayat Setor, Tarik, Update Nilai Manual, & Dividen/Bunga)
-- ----------------------------------------------------------------------------
create table if not exists public.investment_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pocket_id uuid not null references public.investment_pockets(id) on delete cascade,
  wallet_id uuid references public.wallets(id) on delete set null,
  action text not null check (action in ('deposit', 'withdraw', 'valuation_update', 'yield')),
  amount numeric(18, 2) not null check (amount >= 0),
  fee numeric(18, 2) not null default 0 check (fee >= 0),
  note text not null default '',
  executed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_investment_logs_pocket on public.investment_logs(pocket_id, executed_at desc);
create index if not exists idx_investment_logs_user on public.investment_logs(user_id);

alter table public.investment_logs enable row level security;

create policy "investment_logs_all_own" on public.investment_logs
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 9. NOTIFICATION_CHANNELS & TELEGRAM_LINK_TOKENS (Multi-User Push & Telegram)
-- ----------------------------------------------------------------------------
create table if not exists public.notification_channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  channel_type text not null check (channel_type in ('web_push', 'fcm_android', 'telegram')),
  device_label text not null default '',
  push_subscription jsonb,
  fcm_token text,
  telegram_chat_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notif_channels_user on public.notification_channels(user_id) where is_active = true;
create unique index if not exists idx_notif_channels_tg_unique
  on public.notification_channels(telegram_chat_id)
  where channel_type = 'telegram' and telegram_chat_id is not null;

alter table public.notification_channels enable row level security;

create policy "notif_channels_all_own" on public.notification_channels
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.telegram_link_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_tg_tokens_user on public.telegram_link_tokens(user_id);

alter table public.telegram_link_tokens enable row level security;

create policy "tg_tokens_own" on public.telegram_link_tokens
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 10. TRIGGERS: AUTO-UPDATE SALDO DOMPET & ONBOARDING USER BARU
-- ----------------------------------------------------------------------------

-- A. Sinkronisasi saldo dompet otomatis saat transaksi dicatat / dihapus
create or replace function public.sync_wallet_balance_on_tx()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (TG_OP = 'INSERT') then
    if NEW.type = 'income' then
      update public.wallets set balance = balance + NEW.amount, updated_at = now() where id = NEW.wallet_id;
    elsif NEW.type = 'expense' then
      update public.wallets set balance = balance - (NEW.amount + NEW.admin_fee), updated_at = now() where id = NEW.wallet_id;
    elsif NEW.type = 'transfer' then
      update public.wallets set balance = balance - (NEW.amount + NEW.admin_fee), updated_at = now() where id = NEW.wallet_id;
      if NEW.to_wallet_id is not null then
        update public.wallets set balance = balance + NEW.amount, updated_at = now() where id = NEW.to_wallet_id;
      end if;
    elsif NEW.type = 'adjustment' then
      -- Untuk adjustment, nilai amount langsung mengganti saldo atau menggunakan selisih;
      -- di aplikasi kita simpan amount = selisih bertanda lewat note/income/expense, atau set saldo langsung:
      update public.wallets set balance = NEW.amount, updated_at = now() where id = NEW.wallet_id;
    end if;
    return NEW;
  elsif (TG_OP = 'DELETE') then
    if OLD.type = 'income' then
      update public.wallets set balance = balance - OLD.amount, updated_at = now() where id = OLD.wallet_id;
    elsif OLD.type = 'expense' then
      update public.wallets set balance = balance + (OLD.amount + OLD.admin_fee), updated_at = now() where id = OLD.wallet_id;
    elsif OLD.type = 'transfer' then
      update public.wallets set balance = balance + (OLD.amount + OLD.admin_fee), updated_at = now() where id = OLD.wallet_id;
      if OLD.to_wallet_id is not null then
        update public.wallets set balance = balance - OLD.amount, updated_at = now() where id = OLD.to_wallet_id;
      end if;
    end if;
    return OLD;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_sync_wallet_balance on public.transactions;
create trigger trg_sync_wallet_balance
  after insert or delete on public.transactions
  for each row execute function public.sync_wallet_balance_on_tx();

-- B. Sinkronisasi kantong investasi & saldo dompet sumber saat log investasi dicatat
create or replace function public.sync_investment_on_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if NEW.action = 'deposit' then
    update public.investment_pockets
      set principal_amount = principal_amount + NEW.amount,
          current_value = current_value + NEW.amount,
          last_valued_at = now(),
          updated_at = now()
      where id = NEW.pocket_id;
    if NEW.wallet_id is not null then
      update public.wallets
        set balance = balance - (NEW.amount + NEW.fee),
            updated_at = now()
        where id = NEW.wallet_id;
    end if;
  elsif NEW.action = 'withdraw' then
    update public.investment_pockets
      set principal_amount = greatest(0, principal_amount - NEW.amount),
          current_value = greatest(0, current_value - NEW.amount),
          last_valued_at = now(),
          updated_at = now()
      where id = NEW.pocket_id;
    if NEW.wallet_id is not null then
      update public.wallets
        set balance = balance + (NEW.amount - NEW.fee),
            updated_at = now()
        where id = NEW.wallet_id;
    end if;
  elsif NEW.action = 'valuation_update' then
    update public.investment_pockets
      set current_value = NEW.amount,
          last_valued_at = now(),
          updated_at = now()
      where id = NEW.pocket_id;
  elsif NEW.action = 'yield' then
    if NEW.wallet_id is not null then
      update public.wallets
        set balance = balance + NEW.amount,
            updated_at = now()
        where id = NEW.wallet_id;
    else
      update public.investment_pockets
        set current_value = current_value + NEW.amount,
            last_valued_at = now(),
            updated_at = now()
        where id = NEW.pocket_id;
    end if;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_sync_investment_log on public.investment_logs;
create trigger trg_sync_investment_log
  after insert on public.investment_logs
  for each row execute function public.sync_investment_on_log();

-- C. Auto-onboarding dompet & kategori default saat user baru mendaftar
-- Catatan: User PERTAMA yang mendaftar otomatis menjadi 'admin'!
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  if (select count(*) from public.profiles) = 0 then
    v_role := 'admin';
  else
    v_role := 'user';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    NEW.id,
    coalesce(NEW.email, ''),
    coalesce(NEW.raw_user_meta_data->>'full_name', split_part(coalesce(NEW.email, 'user'), '@', 1)),
    v_role
  );

  insert into public.wallets (user_id, name, type, balance, color, icon) values
    (NEW.id, 'Tunai (Cash)', 'cash', 0, '#15803D', 'banknote'),
    (NEW.id, 'BCA', 'bank', 0, '#1D4ED8', 'landmark'),
    (NEW.id, 'GoPay', 'ewallet', 0, '#0284C7', 'smartphone');

  insert into public.categories (user_id, name, type, color, icon) values
    (NEW.id, 'Makan & Minum', 'expense', '#EA580C', 'utensils'),
    (NEW.id, 'Transportasi', 'expense', '#2563EB', 'car'),
    (NEW.id, 'Tagihan & Utilitas', 'expense', '#DC2626', 'zap'),
    (NEW.id, 'Belanja Harian', 'expense', '#7C3AED', 'shopping-bag'),
    (NEW.id, 'Hiburan & Nongkrong', 'expense', '#DB2777', 'coffee'),
    (NEW.id, 'Kesehatan', 'expense', '#059669', 'heart-pulse'),
    (NEW.id, 'Biaya Admin', 'expense', '#64748B', 'receipt'),
    (NEW.id, 'Lainnya', 'expense', '#475569', 'circle-dot'),
    (NEW.id, 'Gaji', 'income', '#143D32', 'briefcase'),
    (NEW.id, 'Freelance / Bonus', 'income', '#0D9488', 'sparkles'),
    (NEW.id, 'Dividen & Bunga', 'income', '#CA8A04', 'trending-up');

  return NEW;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 11. ENABLE SUPABASE REALTIME (Sync Web <-> Android Seketika)
-- ----------------------------------------------------------------------------
alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.reminders;
alter publication supabase_realtime add table public.wallets;
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.investment_pockets;

-- ----------------------------------------------------------------------------
-- 12. GRANT PRIVILEGES (Wajib untuk Supabase baru agar REST API tidak 403)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
