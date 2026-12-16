import Dexie, { type Table } from 'dexie';
import { safeRandomUuid } from './crypto';
import type {
  BudgetItem,
  EncryptedEnvelope,
  GamificationEvent,
  HabitItem,
  HabitLogItem,
  SavingsJarItem,
  SyncEntityType,
  SyncQueueItem,
  TaskItem,
  TransactionItem,
} from '@/types';

export interface EncryptedCacheRow {
  key: string; // `${entity_type}:${uuid}`
  entity_type: SyncEntityType;
  uuid: string;
  envelope: EncryptedEnvelope;
  updated_at: string;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

class PlanApeDatabase extends Dexie {
  tasks!: Table<TaskItem, string>;
  habits!: Table<HabitItem, string>;
  habit_logs!: Table<HabitLogItem, string>;
  transactions!: Table<TransactionItem, string>;
  budgets!: Table<BudgetItem, string>;
  savings_jars!: Table<SavingsJarItem, string>;
  sync_queue!: Table<SyncQueueItem, number>;
  gamification_events!: Table<GamificationEvent, string>;
  encrypted_cache!: Table<EncryptedCacheRow, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super('planape_v2');
    this.version(1).stores({
      tasks: '&uuid, status, due_at, reminder_at, sort_order, updated_at, deleted_at',
      habits: '&uuid, archived_at, updated_at, deleted_at',
      habit_logs: '&uuid, [habit_uuid+log_date], habit_uuid, log_date, updated_at',
      transactions: '&uuid, type, category, transacted_at, updated_at, deleted_at',
      budgets: '&uuid, month_year, category, updated_at, deleted_at',
      savings_jars: '&uuid, updated_at, deleted_at',
      sync_queue: '++id, [entity_type+uuid], entity_type, uuid, created_at',
      gamification_events: '&uuid, event_type, occurred_at, synced',
      encrypted_cache: '&key, entity_type, updated_at',
      meta: '&key',
    });
  }
}

export const db = new PlanApeDatabase();

export async function getMetaValue<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setMetaValue<T>(key: string, value: T): Promise<void> {
  await db.meta.put({ key, value });
}

export async function enqueueSyncItem(
  entityType: SyncEntityType,
  uuid: string,
  action: 'upsert' | 'delete' = 'upsert',
): Promise<void> {
  const existing = await db.sync_queue
    .where('[entity_type+uuid]')
    .equals([entityType, uuid])
    .first();

  if (existing?.id !== undefined) {
    await db.sync_queue.update(existing.id, {
      action: action === 'delete' ? 'delete' : existing.action === 'delete' ? 'delete' : action,
      created_at: new Date().toISOString(),
    });
    return;
  }

  await db.sync_queue.add({
    entity_type: entityType,
    uuid,
    action,
    created_at: new Date().toISOString(),
    retry_count: 0,
  });
}

export async function enqueueAllLocalForSync(): Promise<void> {
  const [tasks, habits, habitLogs, transactions, budgets, jars] = await Promise.all([
    db.tasks.toArray(),
    db.habits.toArray(),
    db.habit_logs.toArray(),
    db.transactions.toArray(),
    db.budgets.toArray(),
    db.savings_jars.toArray(),
  ]);

  await db.transaction('rw', db.sync_queue, async () => {
    for (const t of tasks) {
      await enqueueSyncItem('tasks', t.uuid, t.deleted_at ? 'delete' : 'upsert');
    }
    for (const h of habits) {
      await enqueueSyncItem('habits', h.uuid, h.deleted_at ? 'delete' : 'upsert');
    }
    for (const hl of habitLogs) {
      await enqueueSyncItem('habit_logs', hl.uuid, 'upsert');
    }
    for (const tx of transactions) {
      await enqueueSyncItem('transactions', tx.uuid, tx.deleted_at ? 'delete' : 'upsert');
    }
    for (const b of budgets) {
      await enqueueSyncItem('budgets', b.uuid, b.deleted_at ? 'delete' : 'upsert');
    }
    for (const jar of jars) {
      await enqueueSyncItem('savings_jars', jar.uuid, jar.deleted_at ? 'delete' : 'upsert');
    }
  });
}

export async function getPendingSyncCount(): Promise<number> {
  const [queueCount, eventCount] = await Promise.all([
    db.sync_queue.count(),
    db.gamification_events.filter((e) => !e.synced).count(),
  ]);
  return queueCount + eventCount;
}

let seedStarterPromise: Promise<boolean> | null = null;

export async function seedDayOneStarterTasksIfFresh(): Promise<boolean> {
  if (seedStarterPromise) return seedStarterPromise;

  seedStarterPromise = db
    .transaction('rw', [db.tasks, db.meta], async () => {
      const initialized = await getMetaValue<boolean>('day1_seeded', false);
      if (initialized) return false;

      const existingCount = await db.tasks.count();
      if (existingCount > 0) {
        await setMetaValue('day1_seeded', true);
        return false;
      }

      const now = new Date().toISOString();
      const starterTasks: TaskItem[] = [
        {
          uuid: safeRandomUuid(),
          title: 'Check off your first win',
          status: 'todo',
          priority: 'normal',
          is_top_focus: false,
          subtasks: [],
          due_at: null,
          reminder_at: null,
          reminder_label: null,
          is_recurring: false,
          recurrence_rule: null,
          sort_order: 1,
          completed_at: null,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        },
        {
          uuid: safeRandomUuid(),
          title: 'Add one thing you want to get done today',
          status: 'todo',
          priority: 'normal',
          is_top_focus: false,
          subtasks: [],
          due_at: null,
          reminder_at: null,
          reminder_label: null,
          is_recurring: false,
          recurrence_rule: null,
          sort_order: 2,
          completed_at: null,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        },
      ];

      await db.tasks.bulkPut(starterTasks);
      await setMetaValue('day1_seeded', true);
      await setMetaValue('first_opened_at', now);
      return true;
    })
    .finally(() => {
      seedStarterPromise = null;
    });

  return seedStarterPromise;
}

export async function clearAllLocalDatabaseData(): Promise<void> {
  await Promise.all([
    db.tasks.clear(),
    db.habits.clear(),
    db.habit_logs.clear(),
    db.transactions.clear(),
    db.budgets.clear(),
    db.savings_jars.clear(),
    db.sync_queue.clear(),
    db.gamification_events.clear(),
    db.encrypted_cache.clear(),
    db.meta.clear(),
  ]);
}

export async function saveTaskLocal(task: TaskItem): Promise<TaskItem> {
  const stamped: TaskItem = { ...task, updated_at: new Date().toISOString() };
  await db.tasks.put(stamped);
  await enqueueSyncItem('tasks', stamped.uuid, stamped.deleted_at ? 'delete' : 'upsert');
  return stamped;
}

export async function softDeleteTaskLocal(uuid: string): Promise<void> {
  const existing = await db.tasks.get(uuid);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.tasks.put({ ...existing, deleted_at: now, updated_at: now });
  await enqueueSyncItem('tasks', uuid, 'delete');
}

export async function restoreTaskLocal(uuid: string): Promise<TaskItem | null> {
  const existing = await db.tasks.get(uuid);
  if (!existing) return null;
  return saveTaskLocal({ ...existing, deleted_at: null });
}

export async function saveHabitLocal(habit: HabitItem): Promise<HabitItem> {
  const stamped: HabitItem = { ...habit, updated_at: new Date().toISOString() };
  await db.habits.put(stamped);
  await enqueueSyncItem('habits', stamped.uuid, stamped.deleted_at ? 'delete' : 'upsert');
  return stamped;
}

export async function restoreHabitLocal(uuid: string): Promise<HabitItem | null> {
  const existing = await db.habits.get(uuid);
  if (!existing) return null;
  return saveHabitLocal({ ...existing, deleted_at: null, archived_at: null });
}

export async function saveHabitLogLocal(log: HabitLogItem): Promise<HabitLogItem> {
  const stamped: HabitLogItem = { ...log, updated_at: new Date().toISOString() };
  await db.habit_logs.put(stamped);
  await enqueueSyncItem('habit_logs', stamped.uuid, 'upsert');
  return stamped;
}

export async function saveTransactionLocal(tx: TransactionItem): Promise<TransactionItem> {
  const stamped: TransactionItem = { ...tx, updated_at: new Date().toISOString() };
  await db.transactions.put(stamped);
  await enqueueSyncItem('transactions', stamped.uuid, stamped.deleted_at ? 'delete' : 'upsert');
  return stamped;
}

export async function softDeleteTransactionLocal(uuid: string): Promise<void> {
  const existing = await db.transactions.get(uuid);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.transactions.put({ ...existing, deleted_at: now, updated_at: now });
  await enqueueSyncItem('transactions', uuid, 'delete');
}

export async function restoreTransactionLocal(uuid: string): Promise<TransactionItem | null> {
  const existing = await db.transactions.get(uuid);
  if (!existing) return null;
  return saveTransactionLocal({ ...existing, deleted_at: null });
}

export async function saveBudgetLocal(budget: BudgetItem): Promise<BudgetItem> {
  const stamped: BudgetItem = { ...budget, updated_at: new Date().toISOString() };
  await db.budgets.put(stamped);
  await enqueueSyncItem('budgets', stamped.uuid, stamped.deleted_at ? 'delete' : 'upsert');
  return stamped;
}

export async function restoreBudgetLocal(uuid: string): Promise<BudgetItem | null> {
  const existing = await db.budgets.get(uuid);
  if (!existing) return null;
  return saveBudgetLocal({ ...existing, deleted_at: null });
}

export async function saveSavingsJarLocal(jar: SavingsJarItem): Promise<SavingsJarItem> {
  const stamped: SavingsJarItem = { ...jar, updated_at: new Date().toISOString() };
  await db.savings_jars.put(stamped);
  await enqueueSyncItem('savings_jars', stamped.uuid, stamped.deleted_at ? 'delete' : 'upsert');
  return stamped;
}

export async function restoreSavingsJarLocal(uuid: string): Promise<SavingsJarItem | null> {
  const existing = await db.savings_jars.get(uuid);
  if (!existing) return null;
  return saveSavingsJarLocal({ ...existing, deleted_at: null });
}
