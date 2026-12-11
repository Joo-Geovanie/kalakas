import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { createDemoSeed, type LocalStoreData } from '../lib/demoSeed';
import { formatRupiah, isSameDay, toDateKey } from '../lib/format';
import {
  initAndroidQuickBarListeners,
  playAlarmSound,
  androidStatus, hasNativeNotifications, isNativeAndroid, prepareChannels, syncDeviceAlarms, testNativeAlarm,
  showBrowserPopupNotification,
  syncPinnedDailyNotificationBar,
} from '../lib/notifications';
import { isSupabaseEnabled, supabase } from '../lib/supabase';
import type {
  AssetClass,
  Category,
  ChecklistItem,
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
const EMPTY_DATA: LocalStoreData = {
  wallets: [], categories: [], tasks: [], reminders: [], transactions: [],
  investmentPockets: [], investmentLogs: [], workoutLogs: [], dailyHabits: [],
};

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


  activeAlarm: ActiveAlarm | null;
  triggerTestAlarm: () => void;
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
  adjustWalletBalance: (walletId: string, newBalance: number, note?: string, adjustmentId?: string) => Promise<boolean>;
  addTransaction: (input: {
    adjustmentId?: string;
    type: TransactionType;
    wallet_id: string;
    to_wallet_id?: string | null;
    category_id?: string | null;
    linked_task_id?: string | null;
    amount: number;
    admin_fee?: number;
    note: string;
    transacted_at?: string;
  }) => Promise<boolean>;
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

// Older versions enabled both sample schedules without asking. Keep custom schedules.
function deviceHabit(habit: DailyHabit, owner: string): DailyHabit {
  const sample = (habit.title === 'Olahraga Ringan / Gerak Badan' && habit.target_label === '25 menit' && habit.reminder_time === '17:00')
    || (habit.title === 'Jalan Kaki / Jogging' && habit.target_label === '2 km' && habit.reminder_time === '06:30');
  if (sample && habit.reminder_enabled && !localStorage.getItem(`kalakas_habit_alarm:${owner}:${habit.id}`)) {
    return { ...habit, reminder_enabled: false };
  }
  return habit;
}

function loadLocalData(): LocalStoreData {
  const seed = createDemoSeed();
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      return {
        ...seed,
        ...parsed,
        reminders: (parsed.reminders ?? []).filter(r => !['r-1', 'r-2'].includes(r.id)),
        workoutLogs: Array.isArray(parsed.workoutLogs) ? parsed.workoutLogs : seed.workoutLogs,
        dailyHabits: Array.isArray(parsed.dailyHabits) ? parsed.dailyHabits.map(h => deviceHabit(h, 'local')) : seed.dailyHabits,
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
    if (mode === 'local' && !needsAuth && !loading) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
    }
  }, [data, mode, loading, needsAuth]);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((prev) => {
      const next = !prev;
      localStorage.setItem(PRIVACY_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);
  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(''), 3500);
  }, []);

  type Edit = (prev: LocalStoreData) => LocalStoreData;
  const sync = useMemo(() => ({
    version: 0, base: EMPTY_DATA, pending: [] as Edit[], tail: Promise.resolve(),
  }), [mode, userId]);
  const activeSync = useRef(sync);
  activeSync.current = sync;
  // Load semua data dari Supabase: hanya tampilkan splash loading SEKALI di awal login,
  // semua sinkronisasi berikutnya berjalan diam-diam (silent) tanpa me-refresh/unmount layar!
  const fetchSupabaseData = useCallback(async () => {
    if (!supabase || !userId) return;
    if (sync.pending.length || activeSync.current !== sync) return;
    const version = ++sync.version;
    const isInitialLoadForUser = loadedUserIdRef.current !== userId;
    if (isInitialLoadForUser) {
      setProfile(null);
      setData(EMPTY_DATA);
      setActiveAlarm(null);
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

      if (version !== sync.version || activeSync.current !== sync) return;
      if ([profRes,wRes,cRes,tRes,rRes,txRes,invRes,ilogRes,wkRes,hbRes].some(result => result.error)) {
        notify('Gagal memuat data.');
        return;
      }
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
            reminder_enabled: false,
            reminder_time: '17:00',
          },
          {
            user_id: userId,
            title: 'Jalan Kaki / Jogging',
            target_label: '2 km',
            color: '#2346D8',
            reminder_enabled: false,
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

      if (version !== sync.version || activeSync.current !== sync) return;
      const fresh: LocalStoreData = {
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
        dailyHabits: habitsRows.map((h) => deviceHabit({
          ...h,
          completed_dates: Array.isArray(h.completed_dates) ? h.completed_dates : [],
        }, userId)),
      };
      sync.base = fresh;
      setData(fresh);
      loadedUserIdRef.current = userId;
    } catch {
      if (activeSync.current === sync) notify('Gagal memuat data.');
    } finally {
      if (isInitialLoadForUser && version === sync.version && activeSync.current === sync) {
        setLoading(false);
      }
    }
  }, [userId, userEmail, sync, notify]);

  const mutate = useCallback(async (edit: Edit, write: (client: NonNullable<typeof supabase>, next: LocalStoreData) => Promise<void>) => {
    if (mode === 'local' || !supabase) {
      setData(edit);
      notify('Tersimpan.');
      return true;
    }
    const client = supabase;
    sync.version++;
    sync.pending.push(edit);
    setData(edit);
    let saved = false;
    const persist = async () => {
      if (activeSync.current !== sync) return;
      try {
        const next = edit(sync.base);
        await write(client, next);
        sync.base = next;
        saved = true;
      } catch {
        // Replay only the remaining edits over confirmed data.
      }
      sync.pending.shift();
      if (activeSync.current !== sync) return;
      setData(sync.pending.reduce((state, next) => next(state), sync.base));
      notify(saved ? 'Tersimpan.' : 'Gagal menyimpan perubahan.');
      if (!sync.pending.length) void fetchSupabaseData();
    };
    sync.tail = sync.tail.then(persist);
    await sync.tail;
    return saved;
  }, [sync, mode, fetchSupabaseData, notify]);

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
    if (loading || needsAuth || (mode === 'supabase' && loadedUserIdRef.current !== userId)) return;
    const checkDueReminders = () => {
      if (activeAlarm) return;
      const nowMs = Date.now();
      const due = data.reminders.find(
        (r) =>
          (r.status === 'pending' || r.status === 'snoozed') &&
          Date.parse(r.trigger_at) >= nowMs - 15 * 60000 && Date.parse(r.trigger_at) <= nowMs &&
          data.tasks.some(t => t.id === r.task_id && t.status === 'todo')
      );
      if (!due) return;
      const task = data.tasks.find((t) => t.id === due.task_id && t.status === 'todo');
      if (!task) return;

      setActiveAlarm({ reminder: due, task });
      playAlarmSound();
      showBrowserPopupNotification('Pengingat Anti-Lupa KalaKas', task.title);
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [data.reminders, data.tasks, activeAlarm, loading, needsAuth, mode, userId]);

  const triggerTestAlarm = useCallback(
    async () => {
      if (isNativeAndroid) {
        try {
          const status = await androidStatus();
          if (!status.granted) {
            notify(status.message);
            return;
          }
          await testNativeAlarm();
        } catch { notify('Uji notifikasi gagal. Periksa izin Android.'); return; }
      }
      const targetTask: Task = {
        id: 'demo-alarm',
        title: 'Uji notifikasi',
        notes: 'Pengingat KalaKas aktif.',
        task_type: 'agenda',
        priority: 'medium',
        status: 'todo',
        category_tag: 'Uji',
        start_at: new Date().toISOString(),
        due_at: new Date().toISOString(),
        is_all_day: false,
        recurrence_rule: null,
        checklist: [],
        meeting_url: null,
        linked_amount: null,
        linked_wallet_id: null,
        completed_at: null,
        created_at: new Date().toISOString(),
      };

      const alarmReminder: Reminder = {
        id: 'test-rem-' + Date.now(),
        task_id: targetTask.id,
        trigger_at: new Date().toISOString(),
        is_persistent: false,
        snooze_interval_min: 10,
        nag_count: 0,
        status: 'pending',
      };

      setActiveAlarm({ reminder: alarmReminder, task: targetTask });
      if (!isNativeAndroid) playAlarmSound();
      showBrowserPopupNotification('Pengingat Anti-Lupa KalaKas', targetTask.title);
    },
    [notify]
  );

  const acknowledgeAlarm = useCallback(
    async (reminderId: string, markTaskDone = false) => {
      const current = activeAlarm;
      setActiveAlarm(null);
      if (reminderId.startsWith('test-rem-')) return;

      await mutate((prev) => ({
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
      }), async client => {
        await client.from('reminders').update({ status: 'acknowledged' }).eq('id', reminderId).throwOnError();
        if (markTaskDone && current?.task.id && current.task.id !== 'demo-alarm') {
          await client
            .from('tasks')
            .update({ status: 'done', completed_at: new Date().toISOString() })
            .eq('id', current.task.id).throwOnError();
        }
      });
    },
    [activeAlarm, mutate]
  );

  const snoozeAlarm = useCallback(
    async (reminderId: string, minutes: number) => {
      const nextIso = new Date(Date.now() + minutes * 60 * 1000).toISOString();
      setActiveAlarm(null);
      if (reminderId.startsWith('test-rem-')) return;

      await mutate((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === reminderId
            ? { ...r, status: 'snoozed', trigger_at: nextIso, nag_count: r.nag_count + 1 }
            : r
        ),
      }), async client => {
        await client
          .from('reminders')
          .update({ status: 'snoozed', trigger_at: nextIso })
          .eq('id', reminderId).throwOnError();
      });
    },
    [activeAlarm, mutate]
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

      await mutate((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        reminders: newRem ? [...prev.reminders, newRem] : prev.reminders,
      }), async client => {
        await client.from('tasks').insert({ ...newTask, user_id: userId }).throwOnError();
        if (newRem) {
          await client.from('reminders').insert({ ...newRem, user_id: userId }).throwOnError();
        }
      });
    },
    [userId, mutate]
  );

  const toggleTaskStatus = useCallback(
    async (taskId: string) => {
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextStatus = target.status === 'done' ? 'todo' : 'done';
      const completedAt = nextStatus === 'done' ? new Date().toISOString() : null;

      await mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, status: nextStatus, completed_at: completedAt } : t
        ),
        reminders:
          nextStatus === 'done'
            ? prev.reminders.map((r) => (r.task_id === taskId ? { ...r, status: 'acknowledged' } : r))
            : prev.reminders,
      }), async client => {
        await client
          .from('tasks')
          .update({ status: nextStatus, completed_at: completedAt })
          .eq('id', taskId).throwOnError();
        if (nextStatus === 'done') {
          await client.from('reminders').update({ status: 'acknowledged' }).eq('task_id', taskId).throwOnError();
        }
      });
    },
    [data.tasks, mutate]
  );

  const editChecklist = useCallback(async (taskId: string, edit: (items: ChecklistItem[]) => ChecklistItem[]) => {
    await mutate(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === taskId ? { ...t, checklist: edit(t.checklist) } : t),
    }), async (client, next) => {
      const task = next.tasks.find(t => t.id === taskId);
      if (!task) throw new Error('Agenda tidak ditemukan.');
      await client.from('tasks').update({ checklist: task.checklist }).eq('id', taskId).throwOnError();
    });
  }, [mutate]);

  const toggleChecklistItem = useCallback((taskId: string, itemId: string) =>
    editChecklist(taskId, items => items.map(item => item.id === itemId ? { ...item, done: !item.done } : item)),
  [editChecklist]);

  const addChecklistItem = useCallback(async (taskId: string, text: string) => {
    const item = { id: genId(), text: text.trim(), done: false };
    if (item.text) await editChecklist(taskId, items => [...items, item]);
  }, [editChecklist]);

  const deleteTask = useCallback(
    async (taskId: string) => {
      await mutate((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        reminders: prev.reminders.filter((r) => r.task_id !== taskId),
      }), async client => {
        await client.from('tasks').delete().eq('id', taskId).throwOnError();
      });
    },
    [mutate]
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
      await mutate((prev) => ({ ...prev, wallets: [...prev.wallets, w] }), async client => {
        await client.from('wallets').insert({ ...w, user_id: userId }).throwOnError();
      });
    },
    [userId, mutate]
  );

  const addTransaction: StoreContextValue['addTransaction'] = useCallback(
    async (input) => {
      const adminFee = input.admin_fee ?? 0;
      const atIso = input.transacted_at ?? new Date().toISOString();

      const tx: Transaction = {
        id: input.adjustmentId ?? genId(),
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

      return mutate((prev) => {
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
          transactions: [tx, ...prev.transactions.filter(existing => existing.id !== tx.id)],
        };
      }, async client => {
        if (tx.type !== 'adjustment') {
          await client.from('transactions').insert({ ...tx, user_id: userId }).throwOnError();
          return;
        }

        const readWallet = () => client.from('wallets').select('balance, updated_at')
          .eq('id', tx.wallet_id).eq('user_id', userId).single().throwOnError();
        const { data: before } = await readWallet();
        await client.from('transactions').upsert({ ...tx, user_id: userId },
          { onConflict: 'id', ignoreDuplicates: true }).throwOnError();
        const { data: recorded } = await readWallet();
        if (Number(recorded.balance) === tx.amount) return;

        // Some installations record the adjustment without applying it to the wallet.
        // Only repair the exact snapshot read before the ledger entry.
        const { data: saved } = await client.from('wallets')
          .update({ balance: tx.amount, updated_at: new Date().toISOString() })
          .eq('id', tx.wallet_id).eq('user_id', userId)
          .eq('updated_at', before.updated_at).eq('balance', before.balance)
          .select('balance').single().throwOnError();
        if (Number(saved.balance) !== tx.amount) throw new Error('Saldo belum terkonfirmasi.');
      });
    },
    [userId, mutate]
  );

  const adjustWalletBalance = useCallback(
    async (walletId: string, newBalance: number, note?: string, adjustmentId?: string) => {
      return addTransaction({
        adjustmentId,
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

      await mutate((prev) => {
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
      }, async client => {
        await client.from('transactions').delete().eq('id', txId).throwOnError();
      });
    },
    [data.transactions, mutate]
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
        const paid = await addTransaction({
          type: 'expense',
          wallet_id: walletId,
          category_id: billCat?.id ?? null,
          linked_task_id: task.id,
          amount,
          note: `Bayar: ${task.title}`,
        });
        if (!paid) return;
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

      await mutate((prev) => ({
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
      }), async client => {
        await client.from('investment_pockets').insert({
          ...newPocket, user_id: userId, principal_amount: 0, current_value: 0,
        }).throwOnError();
        if (log) {
          await client.from('investment_logs').insert({ ...log, user_id: userId }).throwOnError();
        }
      });
    },
    [userId, mutate]
  );

  const recordInvestmentAction: StoreContextValue['recordInvestmentAction'] = useCallback(
    async (input) => {
      const fee = input.fee ?? 0;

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

      await mutate((prev) => {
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
      }, async client => {
        await client.from('investment_logs').insert({ ...log, user_id: userId }).throwOnError();
      });
    },
    [userId, mutate]
  );

  const deleteInvestmentPocket = useCallback(
    async (pocketId: string) => {
      await mutate((prev) => ({
        ...prev,
        investmentPockets: prev.investmentPockets.filter((p) => p.id !== pocketId),
        investmentLogs: prev.investmentLogs.filter((l) => l.pocket_id !== pocketId),
      }), async client => {
        await client.from('investment_pockets').delete().eq('id', pocketId).throwOnError();
      });
    },
    [mutate]
  );

  // ==========================================================================
  // WORKOUT & DAILY HABITS + PINNED ANDROID NOTIFICATION BAR (ALA MUCUANS)
  // ==========================================================================
  useEffect(() => {
    if (isNativeAndroid && !hasNativeNotifications) notify('Plugin notifikasi tidak tersedia. Perbarui APK.');
    if (hasNativeNotifications) void prepareChannels().then(initAndroidQuickBarListeners).catch(() => notify('Gagal menyiapkan kanal notifikasi.'));
  }, []);

  const [permissionRevision, refreshPermissions] = useState(0);
  useEffect(() => {
    const refresh = () => refreshPermissions(n => n + 1);
    const resume = () => { if (!document.hidden) refresh(); };
    if (isNativeAndroid) document.addEventListener('visibilitychange', resume);
    window.addEventListener('kalakas:permissions', refresh);
    return () => {
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('kalakas:permissions', refresh);
    };
  }, []);
  const { todayExpenseFormatted, workoutSummary, pendingAgendaCount } = useMemo(() => {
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
  }, [data.transactions, data.workoutLogs, data.tasks, privacyMode, permissionRevision]);

  // Sinkronkan bar notifikasi tempel Android setiap ada perubahan pengeluaran/olahraga/agenda
  useEffect(() => {
    if (!isNativeAndroid || loading) return;
    void syncPinnedDailyNotificationBar({
      enabled: pinnedNotifEnabled && !needsAuth,
      todayExpenseFormatted, workoutSummary, pendingAgendaCount,
    }).catch(() => notify('Gagal menampilkan bar harian.'));
  }, [pinnedNotifEnabled, todayExpenseFormatted, workoutSummary, pendingAgendaCount, permissionRevision, needsAuth, loading, notify]);

  useEffect(() => {
    if (!isNativeAndroid || loading) return;
    if (needsAuth) { void syncDeviceAlarms([]).catch(() => notify('Gagal membersihkan alarm.')); return; }
    if (mode === 'supabase' && loadedUserIdRef.current !== userId) return;
    const tasks = new Map(data.tasks.filter(t => t.status === 'todo').map(t => [t.id, t]));
    const reminders = data.reminders.flatMap(r => {
      const task = tasks.get(r.task_id);
      return task && ['pending','snoozed'].includes(r.status)
        ? [{ key: r.id, title: 'Pengingat KalaKas', body: task.title, at: r.trigger_at }] : [];
    });
    const habits = data.dailyHabits.filter(h => h.reminder_enabled).map(h => ({
      key: h.id, title: h.title, body: h.target_label, time: h.reminder_time.slice(0, 5),
    }));
    void syncDeviceAlarms([...reminders, ...habits]).catch(() => notify('Gagal menjadwalkan alarm.'));
  }, [data.reminders, data.tasks, data.dailyHabits, permissionRevision, loading, needsAuth, mode, userId, notify]);

  const firedHabits = useRef(new Map<string, string>());
  // Cek jam pengingat habit di sisi klien (browser/desktop)
  useEffect(() => {
    if (isNativeAndroid || loading || needsAuth) return;
    const checkHabitTime = () => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const todayKey = toDateKey(now);

      for (const h of data.dailyHabits) {
        if (!h.reminder_enabled || h.reminder_time.slice(0, 5) !== hhmm) continue;
        if (h.completed_dates.includes(todayKey)) continue;
        const fireKey = `${h.id}:${todayKey}:${hhmm}`;
        if (firedHabits.current.get(h.id) === fireKey) continue;
        firedHabits.current.set(h.id, fireKey);
        playAlarmSound();
        showBrowserPopupNotification(
          `Cika ingetin: ${h.title}`,
          `Target ${h.target_label} belum dicentang hari ini — yuk gerak sebentar!`
        );
      }
    };
    const t = window.setInterval(checkHabitTime, 20000);
    return () => window.clearInterval(t);
  }, [data.dailyHabits, loading, needsAuth]);

  const togglePinnedNotif = useCallback(() => {
    setPinnedNotifEnabled((prev) => {
      const next = !prev;
      localStorage.setItem(PINNED_BAR_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  const addWorkoutLog: StoreContextValue['addWorkoutLog'] = useCallback(
    async (input) => {
      const atIso = input.logged_at ?? new Date().toISOString();
      const todayKey = toDateKey(new Date(atIso));

      const sportHabit = data.dailyHabits.find((h) =>
          /olahraga|jalan|lari|gym|gerak/i.test(h.title)
        );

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

      await mutate((prev) => ({
        ...prev,
        workoutLogs: [newLog, ...prev.workoutLogs],
        dailyHabits: prev.dailyHabits.map((h) => {
          if (
            (mode === 'local' ? /olahraga|jalan|lari|gym|gerak/i.test(h.title) : h.id === sportHabit?.id) &&
            !h.completed_dates.includes(todayKey)
          ) {
            return { ...h, completed_dates: [...h.completed_dates, todayKey] };
          }
          return h;
        }),
      }), async client => {
        await client.from('workout_logs').insert({ ...newLog, user_id: userId }).throwOnError();

        // Otomatis centang habit olahraga hari ini jika belum
        if (sportHabit && !sportHabit.completed_dates.includes(todayKey)) {
          await client
            .from('daily_habits')
            .update({ completed_dates: [...sportHabit.completed_dates, todayKey] })
            .eq('id', sportHabit.id).throwOnError();
        }
      });
    },
    [userId, mode, data.dailyHabits, mutate]
  );

  const deleteWorkoutLog = useCallback(
    async (workoutId: string) => {
      await mutate((prev) => ({
        ...prev,
        workoutLogs: prev.workoutLogs.filter((w) => w.id !== workoutId),
      }), async client => {
        await client.from('workout_logs').delete().eq('id', workoutId).throwOnError();
      });
    },
    [mutate]
  );

  const addDailyHabit: StoreContextValue['addDailyHabit'] = useCallback(
    async (input) => {

      const newHabit: DailyHabit = {
        id: genId(),
        title: input.title,
        target_label: input.target_label,
        color: input.color,
        reminder_enabled: input.reminder_enabled,
        reminder_time: input.reminder_time,
        completed_dates: [],
      };
      const key = `kalakas_habit_alarm:${mode === 'local' ? 'local' : userId}:${newHabit.id}`;
      if (mode === 'local' && input.reminder_enabled) localStorage.setItem(key, '1');
      await mutate((prev) => ({ ...prev, dailyHabits: [...prev.dailyHabits, newHabit] }), async client => {
        await client.from('daily_habits').insert({ ...newHabit, user_id: userId }).throwOnError();
        if (input.reminder_enabled) localStorage.setItem(key, '1');
      });
    },
    [mode, userId, mutate]
  );

  const toggleHabitDate = useCallback(
    async (habitId: string, dateKey: string = toDateKey()) => {
      await mutate(prev => ({
        ...prev,
        dailyHabits: prev.dailyHabits.map(h => h.id !== habitId ? h : {
          ...h,
          completed_dates: h.completed_dates.includes(dateKey)
            ? h.completed_dates.filter(d => d !== dateKey) : [...h.completed_dates, dateKey],
        }),
      }), async (client, next) => {
        const habit = next.dailyHabits.find(h => h.id === habitId);
        if (!habit) throw new Error('Kebiasaan tidak ditemukan.');
        await client.from('daily_habits').update({ completed_dates: habit.completed_dates })
          .eq('id', habitId).throwOnError();
      });
    },
    [mutate]
  );

  const updateHabitReminder = useCallback(
    async (habitId: string, enabled: boolean, time: string) => {
      const key = `kalakas_habit_alarm:${mode === 'local' ? 'local' : userId}:${habitId}`;
      if (mode === 'local') localStorage.setItem(key, '1');
      await mutate((prev) => ({
        ...prev,
        dailyHabits: prev.dailyHabits.map((h) =>
          h.id === habitId ? { ...h, reminder_enabled: enabled, reminder_time: time } : h
        ),
      }), async client => {
        await client
          .from('daily_habits')
          .update({ reminder_enabled: enabled, reminder_time: time })
          .eq('id', habitId).throwOnError();
        localStorage.setItem(key, '1');
      });
    },
    [mode, userId, mutate]
  );

  const deleteDailyHabit = useCallback(
    async (habitId: string) => {
      await mutate((prev) => ({
        ...prev,
        dailyHabits: prev.dailyHabits.filter((h) => h.id !== habitId),
      }), async client => {
        await client.from('daily_habits').delete().eq('id', habitId).throwOnError();
      });
    },
    [mutate]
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

  return <StoreContext.Provider value={value}>{children}
    {toast && <div role="status" className="fixed bottom-20 left-1/2 z-[100] -translate-x-1/2 rounded-lg bg-ink px-4 py-2 text-sm font-bold text-white">{toast}</div>}
  </StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore harus dipakai di dalam StoreProvider');
  return ctx;
}
