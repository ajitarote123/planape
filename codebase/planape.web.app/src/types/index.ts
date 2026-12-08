export type Priority = 'p1' | 'p2' | 'p3';
export type TaskStatus = 'todo' | 'done';
export type ModuleSlug = 'checklist' | 'scheduler' | 'habits' | 'finance' | 'dashboard' | 'skin_store';
export type SkinSlug = 'classic-jungle' | 'midnight-hustle' | 'desi-gold' | 'matrix-terminal';
export type PaymentMethod = 'upi' | 'bank' | 'card' | 'cash';
export type SyncStatus = 'synced' | 'pending';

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
}

export interface TaskRecord {
  uuid: string;
  title: string;
  notes?: string;
  priority: Priority;
  status: TaskStatus;
  isMit: boolean;
  tags: string[];
  flairLabel?: string | null;
  dueAt?: string | null;
  reminderAt?: string | null;
  isRecurring: boolean;
  recurrenceRule?: string | null;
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
  syncStatus: SyncStatus;
}

export interface HabitRecord {
  uuid: string;
  name: string;
  category: string;
  currentStreak: number;
  longestStreak: number;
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
  note?: string;
  isRecurring: boolean;
  transactedAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  syncStatus: SyncStatus;
}

export interface SyncQueueItem {
  id?: number;
  entityType: 'task' | 'subtask' | 'habit' | 'transaction' | 'module_unlock';
  entityUuid: string;
  action: 'upsert' | 'delete' | 'complete';
  payload: Record<string, unknown>;
  createdAt: string;
}
