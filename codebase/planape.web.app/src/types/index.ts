export type Priority = 'p1' | 'p2' | 'p3';
export type TaskStatus = 'todo' | 'done';
export type ModuleSlug = 'checklist' | 'scheduler' | 'habits' | 'finance' | 'dashboard' | 'skin_store';
export type SkinSlug = 'classic-jungle' | 'midnight-hustle' | 'desi-gold' | 'matrix-terminal';
export type PaymentMethod = 'upi' | 'bank' | 'card' | 'cash';
export type RecurrenceRule = 'daily' | 'weekdays' | 'weekly' | 'monthly';
export type SyncStatus = 'synced' | 'pending';

export interface StreakData {
  current_streak: number;
  longest_streak: number;
  last_active_date?: string | null;
  freezes_available: number;
  freezes_used_total: number;
}

export interface UserSettingsData {
  active_skin: SkinSlug;
  color_mode: 'light' | 'dark';
  privacy_blur: boolean;
  notifications_enabled: boolean;
  currency: string;
}

export interface UserProfile {
  uuid: string;
  firebase_uid: string;
  email: string;
  name: string;
  avatar: string | null;
  auth_source: 'google' | 'apple_email';
  level: number;
  coins: number;
  gems: number;
  xp: number;
  timezone?: string;
  streak?: StreakData;
  settings?: UserSettingsData;
}

export interface TaskRecord {
  uuid: string;
  title: string;
  notes?: string | null;
  priority: Priority;
  status: TaskStatus;
  isMit: boolean;
  mitDate?: string | null;
  tags: string[];
  flairLabel?: string | null;
  dueAt?: string | null;
  reminderAt?: string | null;
  isRecurring: boolean;
  recurrenceRule?: RecurrenceRule | null;
  sortOrder: number;
  completedAt?: string | null;
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
}

export interface SubtaskRecord {
  uuid: string;
  taskUuid: string;
  title: string;
  isDone: boolean;
  sortOrder: number;
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
}

export interface HabitRecord {
  uuid: string;
  name: string;
  category: string;
  targetFrequency: 'daily' | 'weekdays' | 'weekly';
  currentStreak: number;
  longestStreak: number;
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
}

export interface HabitLogRecord {
  uuid: string;
  habitUuid: string;
  logDate: string; // YYYY-MM-DD
  completedAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
}

export interface TransactionRecord {
  uuid: string;
  type: 'income' | 'expense';
  amountPaise: number;
  category: string;
  paymentMethod?: PaymentMethod | null;
  note?: string | null;
  isRecurring: boolean;
  recurrenceRule?: RecurrenceRule | null;
  transactedAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
}

export interface BudgetRecord {
  uuid: string;
  category: string;
  amountPaise: number;
  monthYear: string; // YYYY-MM
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
}

export interface GamificationEventRecord {
  uuid: string;
  eventType: string;
  entityUuid?: string | null;
  occurredAt: string;
  synced: number; // 0 = pending, 1 = synced
}

export interface SyncMetaRecord {
  key: string;
  value: string;
}
