import Dexie, { type Table } from 'dexie';
import type {
  HabitRecord,
  SubtaskRecord,
  SyncQueueItem,
  TaskRecord,
  TransactionRecord,
} from '@/types';

class PlanApeDB extends Dexie {
  tasks!: Table<TaskRecord, string>;
  subtasks!: Table<SubtaskRecord, string>;
  habits!: Table<HabitRecord, string>;
  transactions!: Table<TransactionRecord, string>;
  syncQueue!: Table<SyncQueueItem, number>;

  constructor() {
    super('PlanApeDB');
    this.version(1).stores({
      tasks: 'uuid, status, isMit, dueAt, updatedAt, deletedAt, syncStatus',
      subtasks: 'uuid, taskUuid, updatedAt, syncStatus',
      habits: 'uuid, updatedAt, deletedAt, syncStatus',
      transactions: 'uuid, type, category, transactedAt, updatedAt, deletedAt, syncStatus',
      syncQueue: '++id, entityType, entityUuid, createdAt',
    });
  }
}

export const db = new PlanApeDB();
