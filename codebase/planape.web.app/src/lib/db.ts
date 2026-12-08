import Dexie, { type Table } from 'dexie';
import type {
  BudgetRecord,
  GamificationEventRecord,
  HabitLogRecord,
  HabitRecord,
  SubtaskRecord,
  SyncMetaRecord,
  TaskRecord,
  TransactionRecord,
} from '@/types';

class PlanApeDB extends Dexie {
  tasks!: Table<TaskRecord, string>;
  subtasks!: Table<SubtaskRecord, string>;
  habits!: Table<HabitRecord, string>;
  habitLogs!: Table<HabitLogRecord, string>;
  transactions!: Table<TransactionRecord, string>;
  budgets!: Table<BudgetRecord, string>;
  gamificationEvents!: Table<GamificationEventRecord, string>;
  meta!: Table<SyncMetaRecord, string>;

  constructor() {
    super('PlanApeDB');
    this.version(2).stores({
      tasks: 'uuid, status, isMit, dueAt, updatedAt, deletedAt, syncStatus',
      subtasks: 'uuid, taskUuid, updatedAt, deletedAt, syncStatus',
      habits: 'uuid, category, updatedAt, deletedAt, syncStatus',
      habitLogs: 'uuid, habitUuid, logDate, [habitUuid+logDate], updatedAt, deletedAt, syncStatus',
      transactions: 'uuid, type, category, transactedAt, updatedAt, deletedAt, syncStatus',
      budgets: 'uuid, monthYear, category, [monthYear+category], updatedAt, deletedAt, syncStatus',
      gamificationEvents: 'uuid, synced, occurredAt',
      meta: 'key',
    });
  }
}

export const db = new PlanApeDB();
