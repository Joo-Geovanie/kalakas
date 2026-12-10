import type {
  Category,
  DailyHabit,
  InvestmentLog,
  InvestmentPocket,
  Reminder,
  Task,
  Transaction,
  Wallet,
  WorkoutLog,
} from '../types/models';

export interface LocalStoreData {
  wallets: Wallet[];
  categories: Category[];
  tasks: Task[];
  reminders: Reminder[];
  transactions: Transaction[];
  investmentPockets: InvestmentPocket[];
  investmentLogs: InvestmentLog[];
  workoutLogs: WorkoutLog[];
  dailyHabits: DailyHabit[];
}

export function createDemoSeed(): LocalStoreData {
  const now = new Date();
  const todayAt = (h: number, m: number) => {
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const plusDaysAt = (days: number, h: number, m: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const minusDays = (days: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    return d.toISOString();
  };

  const wallets: Wallet[] = [
    {
      id: 'w-bca',
      name: 'BCA',
      type: 'bank',
      balance: 8450000,
      color: '#2346D8',
      icon: 'landmark',
      include_in_net_worth: true,
      is_archived: false,
    },
    {
      id: 'w-gopay',
      name: 'GoPay',
      type: 'ewallet',
      balance: 640000,
      color: '#1E9E5A',
      icon: 'smartphone',
      include_in_net_worth: true,
      is_archived: false,
    },
    {
      id: 'w-cash',
      name: 'Tunai (Cash)',
      type: 'cash',
      balance: 325000,
      color: '#7CC242',
      icon: 'banknote',
      include_in_net_worth: true,
      is_archived: false,
    },
    {
      id: 'w-jago',
      name: 'Bank Jago',
      type: 'bank',
      balance: 4200000,
      color: '#FFC21A',
      icon: 'landmark',
      include_in_net_worth: true,
      is_archived: false,
    },
  ];

  const categories: Category[] = [
    { id: 'c-makan', name: 'Makan & Minum', type: 'expense', color: '#EA580C', monthly_budget: 1800000 },
    { id: 'c-trans', name: 'Transportasi', type: 'expense', color: '#2563EB', monthly_budget: 600000 },
    { id: 'c-tagihan', name: 'Tagihan & Utilitas', type: 'expense', color: '#DC2626', monthly_budget: 1200000 },
    { id: 'c-belanja', name: 'Belanja Harian', type: 'expense', color: '#7C3AED', monthly_budget: 1000000 },
    { id: 'c-hiburan', name: 'Hiburan & Nongkrong', type: 'expense', color: '#DB2777', monthly_budget: 500000 },
    { id: 'c-admin', name: 'Biaya Admin', type: 'expense', color: '#64748B', monthly_budget: null },
    { id: 'c-gaji', name: 'Gaji', type: 'income', color: '#143D32', monthly_budget: null },
    { id: 'c-freelance', name: 'Freelance / Bonus', type: 'income', color: '#0D9488', monthly_budget: null },
    { id: 'c-dividen', name: 'Dividen & Bunga', type: 'income', color: '#CA8A04', monthly_budget: null },
  ];

  const tasks: Task[] = [
    {
      id: 't-1',
      title: 'Review progres proyek mingguan bersama tim',
      notes: 'Siapkan ringkasan timeline dan daftar blocker sebelum meeting mulai.',
      task_type: 'agenda',
      priority: 'high',
      status: 'todo',
      category_tag: 'Kerja',
      start_at: todayAt(Math.min(22, now.getHours() + 1), 0),
      due_at: todayAt(Math.min(22, now.getHours() + 1), 0),
      is_all_day: false,
      recurrence_rule: 'weekly',
      checklist: [
        { id: 'chk-1', text: 'Cek update desain terbaru', done: true },
        { id: 'chk-2', text: 'Kirim catatan ke grup', done: false },
      ],
      meeting_url: 'https://meet.google.com',
      linked_amount: null,
      linked_wallet_id: null,
      completed_at: null,
      created_at: minusDays(2),
    },
    {
      id: 't-2',
      title: 'Bayar tagihan WiFi Biznet bulanan',
      notes: 'Jatuh tempo hari ini. Klik tombol bayar agar otomatis tercatat di BCA.',
      task_type: 'bill',
      priority: 'critical',
      status: 'todo',
      category_tag: 'Tagihan',
      start_at: todayAt(20, 0),
      due_at: todayAt(20, 0),
      is_all_day: false,
      recurrence_rule: 'monthly',
      checklist: [],
      meeting_url: null,
      linked_amount: 375000,
      linked_wallet_id: 'w-bca',
      completed_at: null,
      created_at: minusDays(3),
    },
    {
      id: 't-3',
      title: 'Nabung rutin Reksa Dana Pasar Uang di Bibit',
      notes: 'Alokasi DCA bulanan dari rekening BCA.',
      task_type: 'invest_plan',
      priority: 'medium',
      status: 'todo',
      category_tag: 'Investasi',
      start_at: plusDaysAt(2, 9, 0),
      due_at: plusDaysAt(2, 9, 0),
      is_all_day: false,
      recurrence_rule: 'monthly',
      checklist: [],
      meeting_url: null,
      linked_amount: 1000000,
      linked_wallet_id: 'w-bca',
      completed_at: null,
      created_at: minusDays(4),
    },
    {
      id: 't-4',
      title: 'Servis rutin motor & ganti oli',
      notes: 'Bawa buku servis ke bengkel dekat rumah.',
      task_type: 'todo',
      priority: 'medium',
      status: 'todo',
      category_tag: 'Pribadi',
      start_at: plusDaysAt(3, 10, 30),
      due_at: plusDaysAt(3, 10, 30),
      is_all_day: false,
      recurrence_rule: null,
      checklist: [],
      meeting_url: null,
      linked_amount: 150000,
      linked_wallet_id: 'w-cash',
      completed_at: null,
      created_at: minusDays(1),
    },
  ];

  const reminders: Reminder[] = [
    {
      id: 'r-1',
      task_id: 't-1',
      trigger_at: tasks[0].start_at!,
      is_persistent: true,
      snooze_interval_min: 10,
      nag_count: 0,
      status: 'pending',
    },
    {
      id: 'r-2',
      task_id: 't-2',
      trigger_at: tasks[1].start_at!,
      is_persistent: true,
      snooze_interval_min: 10,
      nag_count: 0,
      status: 'pending',
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      wallet_id: 'w-bca',
      to_wallet_id: null,
      category_id: 'c-gaji',
      linked_task_id: null,
      type: 'income',
      amount: 9500000,
      admin_fee: 0,
      note: 'Gaji bulanan',
      transacted_at: minusDays(5),
    },
    {
      id: 'tx-2',
      wallet_id: 'w-bca',
      to_wallet_id: 'w-gopay',
      category_id: null,
      linked_task_id: null,
      type: 'transfer',
      amount: 500000,
      admin_fee: 1000,
      note: 'Top up GoPay bulanan',
      transacted_at: minusDays(3),
    },
    {
      id: 'tx-3',
      wallet_id: 'w-gopay',
      to_wallet_id: null,
      category_id: 'c-makan',
      linked_task_id: null,
      type: 'expense',
      amount: 42000,
      admin_fee: 0,
      note: 'Makan siang ayam bakar + es teh',
      transacted_at: minusDays(1),
    },
    {
      id: 'tx-4',
      wallet_id: 'w-cash',
      to_wallet_id: null,
      category_id: 'c-trans',
      linked_task_id: null,
      type: 'expense',
      amount: 35000,
      admin_fee: 0,
      note: 'Isi bensin Pertamax',
      transacted_at: now.toISOString(),
    },
    {
      id: 'tx-5',
      wallet_id: 'w-gopay',
      to_wallet_id: null,
      category_id: 'c-hiburan',
      linked_task_id: null,
      type: 'expense',
      amount: 28000,
      admin_fee: 0,
      note: 'Kopi susu gula aren',
      transacted_at: now.toISOString(),
    },
  ];

  const investmentPockets: InvestmentPocket[] = [
    {
      id: 'inv-1',
      name: 'Reksa Dana Pasar Uang',
      platform: 'Bibit',
      asset_class: 'reksadana',
      principal_amount: 10000000,
      current_value: 10480000,
      maturity_date: null,
      notes: 'Dana darurat tahap 2, likuid T+1',
      last_valued_at: minusDays(2),
    },
    {
      id: 'inv-2',
      name: 'Tabungan Emas (5 gram)',
      platform: 'Pegadaian Digital',
      asset_class: 'emas',
      principal_amount: 6800000,
      current_value: 7450000,
      maturity_date: null,
      notes: 'Simpanan jangka panjang anti inflasi',
      last_valued_at: minusDays(5),
    },
    {
      id: 'inv-3',
      name: 'Deposito 3 Bulan (5% p.a.)',
      platform: 'Bank Jago',
      asset_class: 'deposito',
      principal_amount: 5000000,
      current_value: 5075000,
      maturity_date: plusDaysAt(24, 9, 0).slice(0, 10),
      notes: 'Perpanjang otomatis (ARO) atau cairkan ke Jago',
      last_valued_at: minusDays(1),
    },
  ];

  const investmentLogs: InvestmentLog[] = [
    {
      id: 'ilog-1',
      pocket_id: 'inv-1',
      wallet_id: 'w-bca',
      action: 'deposit',
      amount: 2000000,
      fee: 0,
      note: 'Top up rutin bulanan',
      executed_at: minusDays(14),
    },
  ];

  const pad = (n: number) => String(n).padStart(2, '0');
  const dateKeyOffset = (daysAgo: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const workoutLogs: WorkoutLog[] = [
    {
      id: 'wk-1',
      activity_type: 'jalan',
      title: 'Jalan sore keliling komplek',
      duration_min: 30,
      distance_km: 2.4,
      calories: 145,
      notes: 'Cuaca adem habis hujan',
      logged_at: minusDays(1),
    },
    {
      id: 'wk-2',
      activity_type: 'gym',
      title: 'Latihan beban upper body & dumbbell',
      duration_min: 45,
      distance_km: null,
      calories: 260,
      notes: '3 set push-up + shoulder press',
      logged_at: minusDays(2),
    },
  ];

  const dailyHabits: DailyHabit[] = [
    {
      id: 'hb-1',
      title: 'Olahraga Ringan / Gerak Badan',
      target_label: '25 menit',
      color: '#1E9E5A',
      reminder_enabled: true,
      reminder_time: '17:00',
      completed_dates: [dateKeyOffset(1), dateKeyOffset(2), dateKeyOffset(3)],
    },
    {
      id: 'hb-2',
      title: 'Jalan Kaki / Jogging Pagi',
      target_label: '2 km',
      color: '#2346D8',
      reminder_enabled: true,
      reminder_time: '06:30',
      completed_dates: [dateKeyOffset(1), dateKeyOffset(3)],
    },
    {
      id: 'hb-3',
      title: 'Stretching & Minum Air Cukup',
      target_label: '8 gelas',
      color: '#FFC21A',
      reminder_enabled: false,
      reminder_time: '20:00',
      completed_dates: [dateKeyOffset(0), dateKeyOffset(1), dateKeyOffset(2)],
    },
  ];

  return {
    wallets,
    categories,
    tasks,
    reminders,
    transactions,
    investmentPockets,
    investmentLogs,
    workoutLogs,
    dailyHabits,
  };
}
