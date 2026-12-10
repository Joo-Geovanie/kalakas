import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { createDemoSeed, type LocalStoreData } from '../lib/demoSeed';
import { formatRupiah, isSameDay, toDateKey } from '../lib/format';
import {
  initAndroidQuickBarListeners,
  playAlarmSound,
  scheduleDailyHabitNotification,
  scheduleDeviceReminder,
  showBrowserPopupNotification,
  syncPinnedDailyNotificationBar,
} from '../lib/notifications';
import { isSupabaseEnabled, supabase } from '../lib/supabase';
import type {
  AssetClass,
  Category,
  DailyHabit,
  InvestmentLog,
  InvestmentPocket,
  Reminder,
  Task,
  TaskPriority,
  TaskType,
  Transaction,
  TransactionType,
  UserProfile,
  Wallet,
  WalletType,
  WorkoutActivityType,
  WorkoutLog,
} from '../types/models';

const LOCAL_STORAGE_KEY = 'kalakas_local_data_v1';
const PRIVACY_KEY = 'kalakas_privacy_mode';
const PINNED_BAR_KEY = 'kalakas_pinned_notif_bar';

export interface ActiveAlarm {
  reminder: Reminder;
  task: Task;
}

interface StoreContextValue {
  mode: 'supabase' | 'local';
  needsAuth: boolean;
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  loading: boolean;
  privacyMode: boolean;
  togglePrivacyMode: () => void;

  wallets: Wallet[];
  categories: Category[];
  tasks: Task[];
  reminders: Reminder[];
  transactions: Transaction[];
  investmentPockets: InvestmentPocket[];
  investmentLogs: InvestmentLog[];
  workoutLogs: WorkoutLog[];
  dailyHabits: DailyHabit[];

  pinnedNotifEnabled: boolean;
  togglePinnedNotif: () => void;
  previewPinnedNotif: () => Promise<void>;

  activeAlarm: ActiveAlarm | null;
  triggerTestAlarm: (task?: Task) => void;
  acknowledgeAlarm: (reminderId: string, markTaskDone?: boolean) => Promise<void>;
  snoozeAlarm: (reminderId: string, minutes: number) => Promise<void>;

  // Auth actions
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  useLocalMode: () => void;

  // Task & Reminder actions
  addTask: (input: {
    title: string;
    notes?: string;
    task_type: TaskType;
    priority: TaskPriority;
    category_tag?: string;
    start_at: string | null;
    recurrence_rule?: 'daily' | 'weekly' | 'monthly' | 'yearly' | null;
    linked_amount?: number | null;
    linked_wallet_id?: string | null;
    enableReminder?: boolean;
    isPersistent?: boolean;
    snoozeIntervalMin?: number;
  }) => Promise<void>;
  toggleTaskStatus: (taskId: string) => Promise<void>;
  toggleChecklistItem: (taskId: string, itemId: string) => Promise<void>;
  addChecklistItem: (taskId: string, text: string) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  payLinkedTask: (task: Task, walletId?: string) => Promise<void>;

  // Wallet & Transaction actions
  addWallet: (input: { name: string; type: WalletType; balance: number; color: string }) => Promise<void>;
  adjustWalletBalance: (walletId: string, newBalance: number, note?: string) => Promise<void>;
  addTransaction: (input: {
    type: TransactionType;
    wallet_id: string;
    to_wallet_id?: string | null;
    category_id?: string | null;
    linked_task_id?: string | null;
    amount: number;
    admin_fee?: number;
    note: string;
    transacted_at?: string;
  }) => Promise<void>;
  deleteTransaction: (txId: string) => Promise<void>;

  // Investment actions (Manual)
  addInvestmentPocket: (input: {
    name: string;
    platform: string;
    asset_class: AssetClass;
    initial_amount: number;
    source_wallet_id?: string | null;
    maturity_date?: string | null;
    notes?: string;
  }) => Promise<void>;
  recordInvestmentAction: (input: {
    pocket_id: string;
    action: 'deposit' | 'withdraw' | 'valuation_update' | 'yield';
    amount: number;
    wallet_id?: string | null;
    fee?: number;
    note?: string;
  }) => Promise<void>;
  deleteInvestmentPocket: (pocketId: string) => Promise<void>;

  // Workout & Daily Habit actions
  addWorkoutLog: (input: {
    activity_type: WorkoutActivityType;
    title: string;
    duration_min: number;
    distance_km?: number | null;
    calories?: number | null;
    notes?: string;
    logged_at?: string;
  }) => Promise<void>;
  deleteWorkoutLog: (workoutId: string) => Promise<void>;
  addDailyHabit: (input: {
    title: string;
    target_label: string;
    color: string;
    reminder_enabled: boolean;
    reminder_time: string;
  }) => Promise<void>;
  toggleHabitDate: (habitId: string, dateKey?: string) => Promise<void>;
  updateHabitReminder: (habitId: string, enabled: boolean, time: string) => Promise<void>;
  deleteDailyHabit: (habitId: string) => Promise<void>;

  // Export & Reset
  exportAllJson: () => void;
  exportTransactionsCsv: () => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadLocalData(): LocalStoreData {
  const seed = createDemoSeed();
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      return {
        ...seed,
        ...parsed,
        workoutLogs: Array.isArray(parsed.workoutLogs) ? parsed.workoutLogs : seed.workoutLogs,
        dailyHabits: Array.isArray(parsed.dailyHabits) ? parsed.dailyHabits : seed.dailyHabits,
      };
    }
  } catch {
    // Fallback ke seed
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function genId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [forceLocal, setForceLocal] = useState<boolean>(() => !isSupabaseEnabled);
  const [loading, setLoading] = useState<boolean>(isSupabaseEnabled);
  const [privacyMode, setPrivacyMode] = useState<boolean>(
    () => localStorage.getItem(PRIVACY_KEY) === '1'
  );
  const [pinnedNotifEnabled, setPinnedNotifEnabled] = useState<boolean>(
    () => localStorage.getItem(PINNED_BAR_KEY) !== '0'
  );

  const [data, setData] = useState<LocalStoreData>(() => loadLocalData());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);

  const loadedUserIdRef = useRef<string | null>(null);
  const seededHabitsUserRef = useRef<string | null>(null);

  const userId = session?.user?.id ?? null;
  const userEmail = session?.user?.email ?? '';
  const mode: 'supabase' | 'local' = isSupabaseEnabled && !forceLocal && userId ? 'supabase' : 'local';
  const needsAuth = isSupabaseEnabled && !forceLocal && !userId;

  const effectiveProfile: UserProfile | null = useMemo(() => {
    if (mode === 'local') {
      return {
        id: 'local-admin',
        email: 'admin@kalakas.local',
        full_name: 'Admin Lokal',
        role: 'admin',
        is_suspended: false,
      };
    }
    return profile;
  }, [mode, profile]);

  // Persist local data saat berada di mode lokal
  useEffect(() => {
    if (mode === 'local') {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
    }
  }, [data, mode]);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((prev) => {
      const next = !prev;
      localStorage.setItem(PRIVACY_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  // Load semua data dari Supabase: hanya tampilkan splash loading SEKALI di awal login,
  // semua sinkronisasi berikutnya berjalan diam-diam (silent) tanpa me-refresh/unmount layar!
  const fetchSupabaseData = useCallback(async () => {
    if (!supabase || !userId) return;
    const isInitialLoadForUser = loadedUserIdRef.current !== userId;
    if (isInitialLoadForUser) {
      setLoading(true);
    }
    try {
      const [profRes, wRes, cRes, tRes, rRes, txRes, invRes, ilogRes, wkRes, hbRes] = await Promise.all([
        supabase.from('profiles').select('id, email, full_name, role, is_suspended').eq('id', userId).maybeSingle(),
        supabase.from('wallets').select('*').eq('is_archived', false).order('created_at', { ascending: true }),
        supabase.from('categories').select('*').order('name', { ascending: true }),
        supabase.from('tasks').select('*').order('start_at', { ascending: true, nullsFirst: false }),
        supabase.from('reminders').select('*').order('trigger_at', { ascending: true }),
        supabase.from('transactions').select('*').order('transacted_at', { ascending: false }).limit(200),
        supabase.from('investment_pockets').select('*').order('created_at', { ascending: true }),
        supabase.from('investment_logs').select('*').order('executed_at', { ascending: false }).limit(100),
        supabase.from('workout_logs').select('*').order('logged_at', { ascending: false }).limit(120),
        supabase.from('daily_habits').select('*').order('created_at', { ascending: true }),
      ]);

      if (profRes.data) {
        setProfile({
          id: profRes.data.id,
          email: profRes.data.email || userEmail,
          full_name: profRes.data.full_name || '',
          role: profRes.data.role === 'admin' ? 'admin' : 'user',
          is_suspended: Boolean(profRes.data.is_suspended),
        });
      }

      // Auto-seed 3 daily habits maksimal 1 kali per user jika tabel sudah ada tapi masih kosong
      let habitsRows = hbRes.data ?? [];
      if (!hbRes.error && habitsRows.length === 0 && seededHabitsUserRef.current !== userId) {
        seededHabitsUserRef.current = userId;
        const starterHabits = [
          {
            user_id: userId,
            title: 'Olahraga Ringan / Gerak Badan',
            target_label: '25 menit',
            color: '#1E9E5A',
            reminder_enabled: true,
            reminder_time: '17:00',
          },
          {
            user_id: userId,
            title: 'Jalan Kaki / Jogging',
            target_label: '2 km',
            color: '#2346D8',
            reminder_enabled: true,
            reminder_time: '06:30',
          },
          {
            user_id: userId,
            title: 'Stretching & Minum Air Cukup',
            target_label: '8 gelas',
            color: '#FFC21A',
            reminder_enabled: false,
            reminder_time: '20:00',
          },
        ];
        const seeded = await supabase.from('daily_habits').insert(starterHabits).select('*');
        if (seeded.data) habitsRows = seeded.data;
      }

      setData({
        wallets: (wRes.data ?? []).map((w) => ({ ...w, balance: Number(w.balance) })),
        categories: (cRes.data ?? []).map((c) => ({
          ...c,
          monthly_budget: c.monthly_budget ? Number(c.monthly_budget) : null,
        })),
        tasks: (tRes.data ?? []).map((t) => ({
          ...t,
          checklist: Array.isArray(t.checklist) ? t.checklist : [],
          linked_amount: t.linked_amount ? Number(t.linked_amount) : null,
        })),
        reminders: rRes.data ?? [],
        transactions: (txRes.data ?? []).map((tx) => ({
          ...tx,
          amount: Number(tx.amount),
          admin_fee: Number(tx.admin_fee || 0),
        })),
        investmentPockets: (invRes.data ?? []).map((p) => ({
          ...p,
          principal_amount: Number(p.principal_amount),
          current_value: Number(p.current_value),
        })),
        investmentLogs: (ilogRes.data ?? []).map((l) => ({
          ...l,
          amount: Number(l.amount),
          fee: Number(l.fee || 0),
        })),
        workoutLogs: (wkRes.data ?? []).map((wk) => ({
          ...wk,
          duration_min: Number(wk.duration_min || 0),
          distance_km: wk.distance_km !== null && wk.distance_km !== undefined ? Number(wk.distance_km) : null,
          calories: wk.calories !== null && wk.calories !== undefined ? Number(wk.calories) : null,
        })),
        dailyHabits: habitsRows.map((h) => ({
          ...h,
          completed_dates: Array.isArray(h.completed_dates) ? h.completed_dates : [],
        })),
      });
      loadedUserIdRef.current = userId;
    } finally {
      if (isInitialLoadForUser) {
        setLoading(false);
      }
    }
  }, [userId, userEmail]);

  // Pantau Auth session Supabase (hindari ganti referensi object session saat pindah tab / focus window)
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: s }) => {
      setSession(s.session);
      if (!s.session) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession((prev) => {
        if (
          prev?.user?.id === nextSession?.user?.id &&
          prev?.access_token === nextSession?.access_token
        ) {
          return prev;
        }
        return nextSession;
      });
      if (nextSession) {
        setForceLocal(false);
      } else {
        loadedUserIdRef.current = null;
        setLoading(false);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Fetch & Subscribe Supabase Realtime berbasis userId (stabil, di-debounce 350ms agar tidak berkedip)
  useEffect(() => {
    if (mode !== 'supabase' || !supabase || !userId) return;
    fetchSupabaseData();

    let debounceTimer: number | undefined;
    const scheduleSilentSync = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        fetchSupabaseData();
      }, 350);
    };

    const channel = supabase
      .channel(`kalakas-realtime-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, scheduleSilentSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reminders' }, scheduleSilentSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets' }, scheduleSilentSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, scheduleSilentSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'investment_pockets' }, scheduleSilentSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workout_logs' }, scheduleSilentSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_habits' }, scheduleSilentSync)
      .subscribe();

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      supabase?.removeChannel(channel);
    };
  }, [mode, userId, fetchSupabaseData]);

  // Mesin pengecek Pop-up Anti-Lupa di sisi klien (cek tiap 15 detik)
  useEffect(() => {
    const checkDueReminders = () => {
      if (activeAlarm) return;
      const nowMs = Date.now();
      const due = data.reminders.find(
        (r) =>
          (r.status === 'pending' || r.status === 'snoozed') &&
          new Date(r.trigger_at).getTime() <= nowMs
      );
      if (!due) return;
      const task = data.tasks.find((t) => t.id === due.task_id && t.status === 'todo');
      if (!task) return;

      setActiveAlarm({ reminder: due, task });
      playAlarmSound();
      showBrowserPopupNotification('Pengingat Anti-Lupa KalaKas', task.title);
    };

    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [data.reminders, data.tasks, activeAlarm]);

  const triggerTestAlarm = useCallback(
    (customTask?: Task) => {
      const targetTask =
        customTask ??
        data.tasks.find((t) => t.status === 'todo') ?? {
          id: 'demo-alarm',
          title: 'Bayar tagihan WiFi & cek agenda malam ini',
          notes: 'Ini contoh Pop-up Anti-Lupa. Klik Selesai, Bayar, atau Tunda agar alarm berhenti.',
          task_type: 'bill' as TaskType,
          priority: 'critical' as TaskPriority,
          status: 'todo' as const,
          category_tag: 'Tagihan',
          start_at: new Date().toISOString(),
          due_at: new Date().toISOString(),
          is_all_day: false,
          recurrence_rule: null,
          checklist: [],
          meeting_url: null,
          linked_amount: 375000,
          linked_wallet_id: data.wallets[0]?.id ?? null,
          completed_at: null,
          created_at: new Date().toISOString(),
        };

      const existingRem = data.reminders.find((r) => r.task_id === targetTask.id);
      const alarmReminder: Reminder = existingRem ?? {
        id: 'test-rem-' + Date.now(),
        task_id: targetTask.id,
        trigger_at: new Date().toISOString(),
        is_persistent: true,
        snooze_interval_min: 10,
        nag_count: 1,
        status: 'pending',
      };

      setActiveAlarm({ reminder: alarmReminder, task: targetTask });
      playAlarmSound();
      showBrowserPopupNotification('Pengingat Anti-Lupa KalaKas', targetTask.title);
    },
    [data.tasks, data.reminders, data.wallets]
  );

  const acknowledgeAlarm = useCallback(
    async (reminderId: string, markTaskDone = false) => {
      const current = activeAlarm;
      setActiveAlarm(null);

      if (mode === 'supabase' && supabase) {
        if (!reminderId.startsWith('test-rem-')) {
          await supabase.from('reminders').update({ status: 'acknowledged' }).eq('id', reminderId);
        }
        if (markTaskDone && current?.task.id && current.task.id !== 'demo-alarm') {
          await supabase
            .from('tasks')
            .update({ status: 'done', completed_at: new Date().toISOString() })
            .eq('id', current.task.id);
        }
        await fetchSupabaseData();
        return;
      }

      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === reminderId ? { ...r, status: 'acknowledged' } : r
        ),
        tasks:
          markTaskDone && current?.task.id
            ? prev.tasks.map((t) =>
                t.id === current.task.id
                  ? { ...t, status: 'done', completed_at: new Date().toISOString() }
                  : t
              )
            : prev.tasks,
      }));
    },
    [activeAlarm, mode, fetchSupabaseData]
  );

  const snoozeAlarm = useCallback(
    async (reminderId: string, minutes: number) => {
      const nextIso = new Date(Date.now() + minutes * 60 * 1000).toISOString();
      const taskTitle = activeAlarm?.task.title || 'Agenda KalaKas';
      setActiveAlarm(null);

      await scheduleDeviceReminder({
        idNum: Math.floor(Math.random() * 100000),
        title: 'Pengingat Tunda KalaKas',
        body: taskTitle,
        triggerAt: new Date(nextIso),
      });

      if (mode === 'supabase' && supabase && !reminderId.startsWith('test-rem-')) {
        await supabase
          .from('reminders')
          .update({ status: 'snoozed', trigger_at: nextIso })
          .eq('id', reminderId);
        await fetchSupabaseData();
        return;
      }

      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === reminderId
            ? { ...r, status: 'snoozed', trigger_at: nextIso, nag_count: r.nag_count + 1 }
            : r
        ),
      }));
    },
    [activeAlarm, mode, fetchSupabaseData]
  );

  // Auth Actions
  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi di .env' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) return { error: 'Supabase belum dikonfigurasi di .env' };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    return error ? { error: error.message } : {};
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
  }, []);

  const useLocalMode = useCallback(() => {
    setForceLocal(true);
    setData(loadLocalData());
  }, []);

  // Task CRUD
  const addTask: StoreContextValue['addTask'] = useCallback(
    async (input) => {
      const startIso = input.start_at;
      const shouldRemind = input.enableReminder !== false && Boolean(startIso);

      if (mode === 'supabase' && supabase && session?.user) {
        const { data: inserted } = await supabase
          .from('tasks')
          .insert({
            user_id: session.user.id,
            title: input.title,
            notes: input.notes || '',
            task_type: input.task_type,
            priority: input.priority,
            category_tag: input.category_tag || 'Pribadi',
            start_at: startIso,
            due_at: startIso,
            recurrence_rule: input.recurrence_rule ?? null,
            linked_amount: input.linked_amount ?? null,
            linked_wallet_id: input.linked_wallet_id ?? null,
          })
          .select('id')
          .single();

        if (inserted && shouldRemind && startIso) {
          await supabase.from('reminders').insert({
            user_id: session.user.id,
            task_id: inserted.id,
            trigger_at: startIso,
            is_persistent: input.isPersistent ?? (input.priority === 'high' || input.priority === 'critical'),
            snooze_interval_min: input.snoozeIntervalMin ?? 10,
          });
          await scheduleDeviceReminder({
            idNum: Math.floor(Math.random() * 100000),
            title: 'Pengingat KalaKas',
            body: input.title,
            triggerAt: new Date(startIso),
          });
        }
        await fetchSupabaseData();
        return;
      }

      const newTask: Task = {
        id: genId(),
        title: input.title,
        notes: input.notes || '',
        task_type: input.task_type,
        priority: input.priority,
        status: 'todo',
        category_tag: input.category_tag || 'Pribadi',
        start_at: startIso,
        due_at: startIso,
        is_all_day: false,
        recurrence_rule: input.recurrence_rule ?? null,
        checklist: [],
        meeting_url: null,
        linked_amount: input.linked_amount ?? null,
        linked_wallet_id: input.linked_wallet_id ?? null,
        completed_at: null,
        created_at: new Date().toISOString(),
      };

      const newRem: Reminder | null =
        shouldRemind && startIso
          ? {
              id: genId(),
              task_id: newTask.id,
              trigger_at: startIso,
              is_persistent: input.isPersistent ?? (input.priority === 'high' || input.priority === 'critical'),
              snooze_interval_min: input.snoozeIntervalMin ?? 10,
              nag_count: 0,
              status: 'pending',
            }
          : null;

      if (newRem && startIso) {
        await scheduleDeviceReminder({
          idNum: Math.floor(Math.random() * 100000),
          title: 'Pengingat KalaKas',
          body: input.title,
          triggerAt: new Date(startIso),
        });
      }

      setData((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        reminders: newRem ? [...prev.reminders, newRem] : prev.reminders,
      }));
    },
    [mode, session, fetchSupabaseData]
  );

  const toggleTaskStatus = useCallback(
    async (taskId: string) => {
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextStatus = target.status === 'done' ? 'todo' : 'done';
      const completedAt = nextStatus === 'done' ? new Date().toISOString() : null;

      if (mode === 'supabase' && supabase) {
        await supabase
          .from('tasks')
          .update({ status: nextStatus, completed_at: completedAt })
          .eq('id', taskId);
        if (nextStatus === 'done') {
          await supabase.from('reminders').update({ status: 'acknowledged' }).eq('task_id', taskId);
        }
        await fetchSupabaseData();
        return;
      }

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, status: nextStatus, completed_at: completedAt } : t
        ),
        reminders:
          nextStatus === 'done'
            ? prev.reminders.map((r) => (r.task_id === taskId ? { ...r, status: 'acknowledged' } : r))
            : prev.reminders,
      }));
    },
    [data.tasks, mode, fetchSupabaseData]
  );

  const toggleChecklistItem = useCallback(
    async (taskId: string, itemId: string) => {
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const updated = target.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c));

      if (mode === 'supabase' && supabase) {
        await supabase.from('tasks').update({ checklist: updated }).eq('id', taskId);
        await fetchSupabaseData();
        return;
      }
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, checklist: updated } : t)),
      }));
    },
    [data.tasks, mode, fetchSupabaseData]
  );

  const addChecklistItem = useCallback(
    async (taskId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const updated = [...target.checklist, { id: genId(), text: clean, done: false }];

      if (mode === 'supabase' && supabase) {
        await supabase.from('tasks').update({ checklist: updated }).eq('id', taskId);
        await fetchSupabaseData();
        return;
      }
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, checklist: updated } : t)),
      }));
    },
    [data.tasks, mode, fetchSupabaseData]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (mode === 'supabase' && supabase) {
        await supabase.from('tasks').delete().eq('id', taskId);
        await fetchSupabaseData();
        return;
      }
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        reminders: prev.reminders.filter((r) => r.task_id !== taskId),
      }));
    },
    [mode, fetchSupabaseData]
  );

  // Wallet & Transaction CRUD
  const addWallet: StoreContextValue['addWallet'] = useCallback(
    async (input) => {
      const iconMap: Record<WalletType, string> = {
        cash: 'banknote',
        bank: 'landmark',
        ewallet: 'smartphone',
        credit_card: 'credit-card',
      };

      if (mode === 'supabase' && supabase && session?.user) {
        await supabase.from('wallets').insert({
          user_id: session.user.id,
          name: input.name,
          type: input.type,
          balance: input.balance,
          color: input.color,
          icon: iconMap[input.type],
        });
        await fetchSupabaseData();
        return;
      }

      const w: Wallet = {
        id: genId(),
        name: input.name,
        type: input.type,
        balance: input.balance,
        color: input.color,
        icon: iconMap[input.type],
        include_in_net_worth: true,
        is_archived: false,
      };
      setData((prev) => ({ ...prev, wallets: [...prev.wallets, w] }));
    },
    [mode, session, fetchSupabaseData]
  );

  const addTransaction: StoreContextValue['addTransaction'] = useCallback(
    async (input) => {
      const adminFee = input.admin_fee ?? 0;
      const atIso = input.transacted_at ?? new Date().toISOString();

      if (mode === 'supabase' && supabase && session?.user) {
        await supabase.from('transactions').insert({
          user_id: session.user.id,
          wallet_id: input.wallet_id,
          to_wallet_id: input.to_wallet_id ?? null,
          category_id: input.category_id ?? null,
          linked_task_id: input.linked_task_id ?? null,
          type: input.type,
          amount: input.amount,
          admin_fee: adminFee,
          note: input.note,
          transacted_at: atIso,
        });
        await fetchSupabaseData();
        return;
      }

      const tx: Transaction = {
        id: genId(),
        wallet_id: input.wallet_id,
        to_wallet_id: input.to_wallet_id ?? null,
        category_id: input.category_id ?? null,
        linked_task_id: input.linked_task_id ?? null,
        type: input.type,
        amount: input.amount,
        admin_fee: adminFee,
        note: input.note,
        transacted_at: atIso,
      };

      setData((prev) => {
        const wallets = prev.wallets.map((w) => {
          if (tx.type === 'income' && w.id === tx.wallet_id) {
            return { ...w, balance: w.balance + tx.amount };
          }
          if (tx.type === 'expense' && w.id === tx.wallet_id) {
            return { ...w, balance: w.balance - (tx.amount + tx.admin_fee) };
          }
          if (tx.type === 'transfer') {
            if (w.id === tx.wallet_id) {
              return { ...w, balance: w.balance - (tx.amount + tx.admin_fee) };
            }
            if (w.id === tx.to_wallet_id) {
              return { ...w, balance: w.balance + tx.amount };
            }
          }
          if (tx.type === 'adjustment' && w.id === tx.wallet_id) {
            return { ...w, balance: tx.amount };
          }
          return w;
        });

        return {
          ...prev,
          wallets,
          transactions: [tx, ...prev.transactions],
        };
      });
    },
    [mode, session, fetchSupabaseData]
  );

  const adjustWalletBalance = useCallback(
    async (walletId: string, newBalance: number, note?: string) => {
      await addTransaction({
        type: 'adjustment',
        wallet_id: walletId,
        amount: newBalance,
        note: note || 'Penyesuaian saldo (rekonsiliasi)',
      });
    },
    [addTransaction]
  );

  const deleteTransaction = useCallback(
    async (txId: string) => {
      const target = data.transactions.find((t) => t.id === txId);
      if (!target) return;

      if (mode === 'supabase' && supabase) {
        await supabase.from('transactions').delete().eq('id', txId);
        await fetchSupabaseData();
        return;
      }

      setData((prev) => {
        const wallets = prev.wallets.map((w) => {
          if (target.type === 'income' && w.id === target.wallet_id) {
            return { ...w, balance: w.balance - target.amount };
          }
          if (target.type === 'expense' && w.id === target.wallet_id) {
            return { ...w, balance: w.balance + target.amount + target.admin_fee };
          }
          if (target.type === 'transfer') {
            if (w.id === target.wallet_id) {
              return { ...w, balance: w.balance + target.amount + target.admin_fee };
            }
            if (w.id === target.to_wallet_id) {
              return { ...w, balance: w.balance - target.amount };
            }
          }
          return w;
        });
        return {
          ...prev,
          wallets,
          transactions: prev.transactions.filter((t) => t.id !== txId),
        };
      });
    },
    [data.transactions, mode, fetchSupabaseData]
  );

  // Sinergi 1-klik: Bayar tagihan dari Agenda / Pop-up Alarm
  const payLinkedTask = useCallback(
    async (task: Task, chosenWalletId?: string) => {
      const walletId = chosenWalletId || task.linked_wallet_id || data.wallets[0]?.id;
      const amount = task.linked_amount || 0;
      const billCat = data.categories.find(
        (c) => c.type === 'expense' && c.name.toLowerCase().includes('tagihan')
      );

      if (walletId && amount > 0) {
        await addTransaction({
          type: 'expense',
          wallet_id: walletId,
          category_id: billCat?.id ?? null,
          linked_task_id: task.id,
          amount,
          note: `Bayar: ${task.title}`,
        });
      }
      if (task.status !== 'done') {
        await toggleTaskStatus(task.id);
      }
      if (activeAlarm?.task.id === task.id) {
        setActiveAlarm(null);
      }
    },
    [data.wallets, data.categories, addTransaction, toggleTaskStatus, activeAlarm]
  );

  // Investment Manual CRUD
  const addInvestmentPocket: StoreContextValue['addInvestmentPocket'] = useCallback(
    async (input) => {
      if (mode === 'supabase' && supabase && session?.user) {
        const { data: pocket } = await supabase
          .from('investment_pockets')
          .insert({
            user_id: session.user.id,
            name: input.name,
            platform: input.platform,
            asset_class: input.asset_class,
            principal_amount: 0,
            current_value: 0,
            maturity_date: input.maturity_date || null,
            notes: input.notes || '',
          })
          .select('id')
          .single();

        if (pocket && input.initial_amount > 0) {
          await supabase.from('investment_logs').insert({
            user_id: session.user.id,
            pocket_id: pocket.id,
            wallet_id: input.source_wallet_id || null,
            action: 'deposit',
            amount: input.initial_amount,
            note: 'Setoran awal',
          });
        }
        await fetchSupabaseData();
        return;
      }

      const newPocket: InvestmentPocket = {
        id: genId(),
        name: input.name,
        platform: input.platform,
        asset_class: input.asset_class,
        principal_amount: input.initial_amount,
        current_value: input.initial_amount,
        maturity_date: input.maturity_date || null,
        notes: input.notes || '',
        last_valued_at: new Date().toISOString(),
      };

      const log: InvestmentLog | null =
        input.initial_amount > 0
          ? {
              id: genId(),
              pocket_id: newPocket.id,
              wallet_id: input.source_wallet_id || null,
              action: 'deposit',
              amount: input.initial_amount,
              fee: 0,
              note: 'Setoran awal',
              executed_at: new Date().toISOString(),
            }
          : null;

      setData((prev) => ({
        ...prev,
        wallets: input.source_wallet_id
          ? prev.wallets.map((w) =>
              w.id === input.source_wallet_id
                ? { ...w, balance: w.balance - input.initial_amount }
                : w
            )
          : prev.wallets,
        investmentPockets: [...prev.investmentPockets, newPocket],
        investmentLogs: log ? [log, ...prev.investmentLogs] : prev.investmentLogs,
      }));
    },
    [mode, session, fetchSupabaseData]
  );

  const recordInvestmentAction: StoreContextValue['recordInvestmentAction'] = useCallback(
    async (input) => {
      const fee = input.fee ?? 0;

      if (mode === 'supabase' && supabase && session?.user) {
        await supabase.from('investment_logs').insert({
          user_id: session.user.id,
          pocket_id: input.pocket_id,
          wallet_id: input.wallet_id || null,
          action: input.action,
          amount: input.amount,
          fee,
          note: input.note || '',
        });
        await fetchSupabaseData();
        return;
      }

      const log: InvestmentLog = {
        id: genId(),
        pocket_id: input.pocket_id,
        wallet_id: input.wallet_id || null,
        action: input.action,
        amount: input.amount,
        fee,
        note: input.note || '',
        executed_at: new Date().toISOString(),
      };

      setData((prev) => {
        const pockets = prev.investmentPockets.map((p) => {
          if (p.id !== input.pocket_id) return p;
          if (input.action === 'deposit') {
            return {
              ...p,
              principal_amount: p.principal_amount + input.amount,
              current_value: p.current_value + input.amount,
              last_valued_at: new Date().toISOString(),
            };
          }
          if (input.action === 'withdraw') {
            return {
              ...p,
              principal_amount: Math.max(0, p.principal_amount - input.amount),
              current_value: Math.max(0, p.current_value - input.amount),
              last_valued_at: new Date().toISOString(),
            };
          }
          if (input.action === 'valuation_update') {
            return {
              ...p,
              current_value: input.amount,
              last_valued_at: new Date().toISOString(),
            };
          }
          if (input.action === 'yield' && !input.wallet_id) {
            return {
              ...p,
              current_value: p.current_value + input.amount,
              last_valued_at: new Date().toISOString(),
            };
          }
          return p;
        });

        const wallets = input.wallet_id
          ? prev.wallets.map((w) => {
              if (w.id !== input.wallet_id) return w;
              if (input.action === 'deposit') {
                return { ...w, balance: w.balance - (input.amount + fee) };
              }
              if (input.action === 'withdraw') {
                return { ...w, balance: w.balance + (input.amount - fee) };
              }
              if (input.action === 'yield') {
                return { ...w, balance: w.balance + input.amount };
              }
              return w;
            })
          : prev.wallets;

        return {
          ...prev,
          wallets,
          investmentPockets: pockets,
          investmentLogs: [log, ...prev.investmentLogs],
        };
      });
    },
    [mode, session, fetchSupabaseData]
  );

  const deleteInvestmentPocket = useCallback(
    async (pocketId: string) => {
      if (mode === 'supabase' && supabase) {
        await supabase.from('investment_pockets').delete().eq('id', pocketId);
        await fetchSupabaseData();
        return;
      }
      setData((prev) => ({
        ...prev,
        investmentPockets: prev.investmentPockets.filter((p) => p.id !== pocketId),
        investmentLogs: prev.investmentLogs.filter((l) => l.pocket_id !== pocketId),
      }));
    },
    [mode, fetchSupabaseData]
  );

  // ==========================================================================
  // WORKOUT & DAILY HABITS + PINNED ANDROID NOTIFICATION BAR (ALA MUCUANS)
  // ==========================================================================
  useEffect(() => {
    initAndroidQuickBarListeners();
  }, []);

  const buildPinnedBarSummary = useCallback(() => {
    const now = new Date();
    const todayExp = data.transactions
      .filter((tx) => tx.type === 'expense' && isSameDay(new Date(tx.transacted_at), now))
      .reduce((s, tx) => s + tx.amount + tx.admin_fee, 0);
    const todayWorkouts = data.workoutLogs.filter((w) =>
      isSameDay(new Date(w.logged_at), now)
    );
    const totalMins = todayWorkouts.reduce((s, w) => s + w.duration_min, 0);
    const totalKm = todayWorkouts.reduce((s, w) => s + (w.distance_km || 0), 0);
    const workoutSummary =
      totalMins > 0
        ? `Sudah ${totalMins} mnt${totalKm > 0 ? ` (${totalKm.toFixed(1)} km)` : ''}`
        : 'Belum gerak hari ini';
    const pendingAgendaCount = data.tasks.filter((t) => t.status === 'todo').length;

    return {
      todayExpenseFormatted: formatRupiah(todayExp, privacyMode),
      workoutSummary,
      pendingAgendaCount,
    };
  }, [data.transactions, data.workoutLogs, data.tasks, privacyMode]);

  // Sinkronkan bar notifikasi tempel Android setiap ada perubahan pengeluaran/olahraga/agenda
  useEffect(() => {
    const summary = buildPinnedBarSummary();
    syncPinnedDailyNotificationBar({
      enabled: pinnedNotifEnabled,
      ...summary,
    });
  }, [pinnedNotifEnabled, buildPinnedBarSummary]);

  // Sinkronkan jadwal pengingat harian masing-masing habit ke sistem alarm Android
  useEffect(() => {
    data.dailyHabits.forEach((h) => {
      scheduleDailyHabitNotification({
        habitId: h.id,
        title: h.title,
        targetLabel: h.target_label,
        reminderTime: h.reminder_time,
        enabled: h.reminder_enabled,
      });
    });
  }, [data.dailyHabits]);

  // Cek jam pengingat habit di sisi klien (browser/desktop)
  useEffect(() => {
    let lastFiredKey = '';
    const checkHabitTime = () => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const todayKey = toDateKey(now);

      for (const h of data.dailyHabits) {
        if (!h.reminder_enabled || h.reminder_time !== hhmm) continue;
        if (h.completed_dates.includes(todayKey)) continue;
        const fireKey = `${h.id}:${todayKey}:${hhmm}`;
        if (lastFiredKey === fireKey) continue;
        lastFiredKey = fireKey;
        playAlarmSound();
        showBrowserPopupNotification(
          `Cika ingetin: ${h.title}`,
          `Target ${h.target_label} belum dicentang hari ini — yuk gerak sebentar!`
        );
      }
    };
    const t = window.setInterval(checkHabitTime, 20000);
    return () => window.clearInterval(t);
  }, [data.dailyHabits]);

  const togglePinnedNotif = useCallback(() => {
    setPinnedNotifEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(PINNED_BAR_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  const previewPinnedNotif = useCallback(async () => {
    const summary = buildPinnedBarSummary();
    await syncPinnedDailyNotificationBar({
      enabled: true,
      ...summary,
      forcePreviewBrowser: true,
    });
  }, [buildPinnedBarSummary]);

  const addWorkoutLog: StoreContextValue['addWorkoutLog'] = useCallback(
    async (input) => {
      const atIso = input.logged_at ?? new Date().toISOString();
      const todayKey = toDateKey(new Date(atIso));

      if (mode === 'supabase' && supabase && session?.user) {
        await supabase.from('workout_logs').insert({
          user_id: session.user.id,
          activity_type: input.activity_type,
          title: input.title,
          duration_min: input.duration_min,
          distance_km: input.distance_km ?? null,
          calories: input.calories ?? null,
          notes: input.notes || '',
          logged_at: atIso,
        });

        // Otomatis centang habit olahraga hari ini jika belum
        const sportHabit = data.dailyHabits.find((h) =>
          /olahraga|jalan|lari|gym|gerak/i.test(h.title)
        );
        if (sportHabit && !sportHabit.completed_dates.includes(todayKey)) {
          await supabase
            .from('daily_habits')
            .update({ completed_dates: [...sportHabit.completed_dates, todayKey] })
            .eq('id', sportHabit.id);
        }
        await fetchSupabaseData();
        return;
      }

      const newLog: WorkoutLog = {
        id: genId(),
        activity_type: input.activity_type,
        title: input.title,
        duration_min: input.duration_min,
        distance_km: input.distance_km ?? null,
        calories: input.calories ?? null,
        notes: input.notes || '',
        logged_at: atIso,
      };

      setData((prev) => ({
        ...prev,
        workoutLogs: [newLog, ...prev.workoutLogs],
        dailyHabits: prev.dailyHabits.map((h) => {
          if (
            /olahraga|jalan|lari|gym|gerak/i.test(h.title) &&
            !h.completed_dates.includes(todayKey)
          ) {
            return { ...h, completed_dates: [...h.completed_dates, todayKey] };
          }
          return h;
        }),
      }));
    },
    [mode, session, data.dailyHabits, fetchSupabaseData]
  );

  const deleteWorkoutLog = useCallback(
    async (workoutId: string) => {
      if (mode === 'supabase' && supabase) {
        await supabase.from('workout_logs').delete().eq('id', workoutId);
        await fetchSupabaseData();
        return;
      }
      setData((prev) => ({
        ...prev,
        workoutLogs: prev.workoutLogs.filter((w) => w.id !== workoutId),
      }));
    },
    [mode, fetchSupabaseData]
  );

  const addDailyHabit: StoreContextValue['addDailyHabit'] = useCallback(
    async (input) => {
      if (mode === 'supabase' && supabase && session?.user) {
        await supabase.from('daily_habits').insert({
          user_id: session.user.id,
          title: input.title,
          target_label: input.target_label,
          color: input.color,
          reminder_enabled: input.reminder_enabled,
          reminder_time: input.reminder_time,
        });
        await fetchSupabaseData();
        return;
      }

      const newHabit: DailyHabit = {
        id: genId(),
        title: input.title,
        target_label: input.target_label,
        color: input.color,
        reminder_enabled: input.reminder_enabled,
        reminder_time: input.reminder_time,
        completed_dates: [],
      };
      setData((prev) => ({ ...prev, dailyHabits: [...prev.dailyHabits, newHabit] }));
    },
    [mode, session, fetchSupabaseData]
  );

  const toggleHabitDate = useCallback(
    async (habitId: string, dateKey: string = toDateKey()) => {
      const target = data.dailyHabits.find((h) => h.id === habitId);
      if (!target) return;
      const exists = target.completed_dates.includes(dateKey);
      const updated = exists
        ? target.completed_dates.filter((d) => d !== dateKey)
        : [...target.completed_dates, dateKey];

      if (mode === 'supabase' && supabase) {
        await supabase
          .from('daily_habits')
          .update({ completed_dates: updated })
          .eq('id', habitId);
        await fetchSupabaseData();
        return;
      }

      setData((prev) => ({
        ...prev,
        dailyHabits: prev.dailyHabits.map((h) =>
          h.id === habitId ? { ...h, completed_dates: updated } : h
        ),
      }));
    },
    [data.dailyHabits, mode, fetchSupabaseData]
  );

  const updateHabitReminder = useCallback(
    async (habitId: string, enabled: boolean, time: string) => {
      if (mode === 'supabase' && supabase) {
        await supabase
          .from('daily_habits')
          .update({ reminder_enabled: enabled, reminder_time: time })
          .eq('id', habitId);
        await fetchSupabaseData();
        return;
      }
      setData((prev) => ({
        ...prev,
        dailyHabits: prev.dailyHabits.map((h) =>
          h.id === habitId ? { ...h, reminder_enabled: enabled, reminder_time: time } : h
        ),
      }));
    },
    [mode, fetchSupabaseData]
  );

  const deleteDailyHabit = useCallback(
    async (habitId: string) => {
      if (mode === 'supabase' && supabase) {
        await supabase.from('daily_habits').delete().eq('id', habitId);
        await fetchSupabaseData();
        return;
      }
      setData((prev) => ({
        ...prev,
        dailyHabits: prev.dailyHabits.filter((h) => h.id !== habitId),
      }));
    },
    [mode, fetchSupabaseData]
  );

  // Export & Reset
  const exportAllJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalakas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data]);

  const exportTransactionsCsv = useCallback(() => {
    const walletMap = new Map(data.wallets.map((w) => [w.id, w.name]));
    const catMap = new Map(data.categories.map((c) => [c.id, c.name]));
    const rows = [
      ['Tanggal', 'Tipe', 'Dompet', 'Tujuan', 'Kategori', 'Nominal', 'Biaya Admin', 'Catatan'],
      ...data.transactions.map((tx) => [
        new Date(tx.transacted_at).toLocaleString('id-ID'),
        tx.type,
        walletMap.get(tx.wallet_id) || '',
        tx.to_wallet_id ? walletMap.get(tx.to_wallet_id) || '' : '',
        tx.category_id ? catMap.get(tx.category_id) || '' : '',
        String(tx.amount),
        String(tx.admin_fee),
        `"${tx.note.replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalakas-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [data]);

  const resetDemoData = useCallback(() => {
    const seed = createDemoSeed();
    setData(seed);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      mode,
      needsAuth,
      user: session?.user ?? null,
      profile: effectiveProfile,
      session,
      loading,
      privacyMode,
      togglePrivacyMode,
      wallets: data.wallets,
      categories: data.categories,
      tasks: data.tasks,
      reminders: data.reminders,
      transactions: data.transactions,
      investmentPockets: data.investmentPockets,
      investmentLogs: data.investmentLogs,
      workoutLogs: data.workoutLogs,
      dailyHabits: data.dailyHabits,
      pinnedNotifEnabled,
      togglePinnedNotif,
      previewPinnedNotif,
      activeAlarm,
      triggerTestAlarm,
      acknowledgeAlarm,
      snoozeAlarm,
      signIn,
      signUp,
      signOut,
      useLocalMode,
      addTask,
      toggleTaskStatus,
      toggleChecklistItem,
      addChecklistItem,
      deleteTask,
      payLinkedTask,
      addWallet,
      adjustWalletBalance,
      addTransaction,
      deleteTransaction,
      addInvestmentPocket,
      recordInvestmentAction,
      deleteInvestmentPocket,
      addWorkoutLog,
      deleteWorkoutLog,
      addDailyHabit,
      toggleHabitDate,
      updateHabitReminder,
      deleteDailyHabit,
      exportAllJson,
      exportTransactionsCsv,
      resetDemoData,
    }),
    [
      mode,
      needsAuth,
      effectiveProfile,
      session,
      loading,
      privacyMode,
      togglePrivacyMode,
      pinnedNotifEnabled,
      togglePinnedNotif,
      previewPinnedNotif,
      data,
      activeAlarm,
      triggerTestAlarm,
      acknowledgeAlarm,
      snoozeAlarm,
      signIn,
      signUp,
      signOut,
      useLocalMode,
      addTask,
      toggleTaskStatus,
      toggleChecklistItem,
      addChecklistItem,
      deleteTask,
      payLinkedTask,
      addWallet,
      adjustWalletBalance,
      addTransaction,
      deleteTransaction,
      addInvestmentPocket,
      recordInvestmentAction,
      deleteInvestmentPocket,
      addWorkoutLog,
      deleteWorkoutLog,
      addDailyHabit,
      toggleHabitDate,
      updateHabitReminder,
      deleteDailyHabit,
      exportAllJson,
      exportTransactionsCsv,
      resetDemoData,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore harus dipakai di dalam StoreProvider');
  return ctx;
}
