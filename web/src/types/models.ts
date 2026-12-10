export type TaskType = 'agenda' | 'todo' | 'bill' | 'invest_plan';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatus = 'todo' | 'done' | 'archived';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  task_type: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  category_tag: string;
  start_at: string | null;
  due_at: string | null;
  is_all_day: boolean;
  recurrence_rule: 'daily' | 'weekly' | 'monthly' | 'yearly' | null;
  checklist: ChecklistItem[];
  meeting_url: string | null;
  linked_amount: number | null;
  linked_wallet_id: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface Reminder {
  id: string;
  task_id: string;
  trigger_at: string;
  is_persistent: boolean;
  snooze_interval_min: number;
  nag_count: number;
  status: 'pending' | 'sent' | 'snoozed' | 'acknowledged' | 'cancelled';
}

export type WalletType = 'cash' | 'bank' | 'ewallet' | 'credit_card';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  icon: string;
  include_in_net_worth: boolean;
  is_archived: boolean;
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  color: string;
  monthly_budget: number | null;
}

export type TransactionType = 'income' | 'expense' | 'transfer' | 'adjustment';

export interface Transaction {
  id: string;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  linked_task_id: string | null;
  type: TransactionType;
  amount: number;
  admin_fee: number;
  note: string;
  transacted_at: string;
}

export type AssetClass =
  | 'reksadana'
  | 'saham'
  | 'emas'
  | 'deposito'
  | 'sbn'
  | 'kripto'
  | 'lainnya';

export interface InvestmentPocket {
  id: string;
  name: string;
  platform: string;
  asset_class: AssetClass;
  principal_amount: number;
  current_value: number;
  maturity_date: string | null;
  notes: string;
  last_valued_at: string;
}

export interface InvestmentLog {
  id: string;
  pocket_id: string;
  wallet_id: string | null;
  action: 'deposit' | 'withdraw' | 'valuation_update' | 'yield';
  amount: number;
  fee: number;
  note: string;
  executed_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
  is_suspended: boolean;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
  is_suspended: boolean;
  created_at: string;
  wallet_count: number;
  task_count: number;
  tx_count: number;
  telegram_linked: boolean;
}

export interface AdminOverview {
  stats: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    totalTasks: number;
    totalTransactions: number;
    pendingReminders: number;
    telegramLinkedUsers: number;
  };
  users: AdminUserSummary[];
}

export type WorkoutActivityType =
  | 'jalan'
  | 'lari'
  | 'gym'
  | 'sepeda'
  | 'renang'
  | 'stretching'
  | 'olahraga_ringan'
  | 'lainnya';

export interface WorkoutLog {
  id: string;
  activity_type: WorkoutActivityType;
  title: string;
  duration_min: number;
  distance_km: number | null;
  calories: number | null;
  notes: string;
  logged_at: string;
}

export interface DailyHabit {
  id: string;
  title: string;
  target_label: string;
  color: string;
  reminder_enabled: boolean;
  reminder_time: string; // 'HH:MM'
  completed_dates: string[]; // ['YYYY-MM-DD']
}

export type NavTab = 'today' | 'calendar' | 'finance' | 'invest' | 'workout' | 'admin' | 'settings';
