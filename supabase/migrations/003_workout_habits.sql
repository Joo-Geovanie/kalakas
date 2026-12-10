-- ============================================================================
-- KalaKas - Migration 003: Modul Olahraga Ringan & Daily Habit
-- ============================================================================

-- 1. WORKOUT_LOGS (Catatan olahraga harian: jalan kaki, lari, gym, stretching, dll)
create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_type text not null check (
    activity_type in ('jalan', 'lari', 'gym', 'sepeda', 'renang', 'stretching', 'olahraga_ringan', 'lainnya')
  ),
  title text not null,
  duration_min integer not null default 0 check (duration_min >= 0),
  distance_km numeric(8, 2) check (distance_km is null or distance_km >= 0),
  calories integer check (calories is null or calories >= 0),
  notes text not null default '',
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_workout_logs_user_date
  on public.workout_logs(user_id, logged_at desc);

alter table public.workout_logs enable row level security;

drop policy if exists "workout_logs_all_own" on public.workout_logs;
create policy "workout_logs_all_own" on public.workout_logs
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. DAILY_HABITS (Target kebiasaan harian + jam pengingat notif + riwayat centang tanggal)
create table if not exists public.daily_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  target_label text not null default '20 menit',
  icon text not null default 'dumbbell',
  color text not null default '#1E9E5A',
  reminder_enabled boolean not null default true,
  reminder_time text not null default '17:00', -- Format HH:MM lokal
  completed_dates jsonb not null default '[]'::jsonb, -- Array tanggal 'YYYY-MM-DD'
  created_at timestamptz not null default now()
);

create index if not exists idx_daily_habits_user
  on public.daily_habits(user_id);

alter table public.daily_habits enable row level security;

drop policy if exists "daily_habits_all_own" on public.daily_habits;
create policy "daily_habits_all_own" on public.daily_habits
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Grant privileges & Realtime
grant select, insert, update, delete on public.workout_logs to authenticated, service_role;
grant select, insert, update, delete on public.daily_habits to authenticated, service_role;

alter publication supabase_realtime add table public.workout_logs;
alter publication supabase_realtime add table public.daily_habits;
