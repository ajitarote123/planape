import { api } from './api';
import { db } from './db';
import { useAuthStore } from '@/store/authStore';
import { useGamificationStore } from '@/store/gamificationStore';
import { useModuleStore } from '@/store/moduleStore';
import type {
  BudgetRecord,
  HabitLogRecord,
  HabitRecord,
  ModuleSlug,
  SubtaskRecord,
  TaskRecord,
  TransactionRecord,
  UserProfile,
} from '@/types';

interface ServerTaskPayload {
  uuid: string;
  title: string;
  notes?: string | null;
  priority: 'p1' | 'p2' | 'p3';
  status: 'todo' | 'done';
  is_mit: boolean;
  mit_date?: string | null;
  tags?: string[] | null;
  flair_label?: string | null;
  due_at?: string | null;
  reminder_at?: string | null;
  is_recurring: boolean;
  recurrence_rule?: 'daily' | 'weekdays' | 'weekly' | 'monthly' | null;
  sort_order: number;
  completed_at?: string | null;
  client_updated_at: string;
  deleted_at?: string | null;
}

interface ServerSubtaskPayload {
  uuid: string;
  task_uuid: string;
  title: string;
  is_done: boolean;
  sort_order: number;
  client_updated_at: string;
  deleted_at?: string | null;
}

interface ServerHabitPayload {
  uuid: string;
  name: string;
  category: string;
  target_frequency: 'daily' | 'weekdays' | 'weekly';
  current_streak: number;
  longest_streak: number;
  client_updated_at: string;
  deleted_at?: string | null;
}

interface ServerHabitLogPayload {
  uuid: string;
  habit_uuid: string;
  log_date: string;
  completed_at: string;
  client_updated_at: string;
  deleted_at?: string | null;
}

interface ServerTransactionPayload {
  uuid: string;
  type: 'income' | 'expense';
  amount_paise: number;
  category: string;
  payment_method?: 'upi' | 'bank' | 'card' | 'cash' | null;
  note?: string | null;
  is_recurring: boolean;
  recurrence_rule?: 'daily' | 'weekdays' | 'weekly' | 'monthly' | null;
  transacted_at: string;
  client_updated_at: string;
  deleted_at?: string | null;
}

interface ServerBudgetPayload {
  uuid: string;
  category: string;
  amount_paise: number;
  month_year: string;
  client_updated_at: string;
  deleted_at?: string | null;
}

let syncInFlight: Promise<{ synced: number }> | null = null;

export async function recordGamificationEvent(
  eventType: string,
  entityUuid?: string | null,
): Promise<void> {
  await db.gamificationEvents.put({
    uuid: crypto.randomUUID(),
    eventType,
    entityUuid: entityUuid ?? null,
    occurredAt: new Date().toISOString(),
    synced: 0,
  });
}

export async function syncPendingQueue(): Promise<{ synced: number }> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    const token = localStorage.getItem('planape_sanctum_token');
    if (!token || !navigator.onLine) {
      return { synced: 0 };
    }

    const [
      pendingTasks,
      pendingSubtasks,
      pendingHabits,
      pendingHabitLogs,
      pendingTransactions,
      pendingBudgets,
      pendingEvents,
      lastSyncMeta,
    ] = await Promise.all([
      db.tasks.where('syncStatus').equals('pending').toArray(),
      db.subtasks.where('syncStatus').equals('pending').toArray(),
      db.habits.where('syncStatus').equals('pending').toArray(),
      db.habitLogs.where('syncStatus').equals('pending').toArray(),
      db.transactions.where('syncStatus').equals('pending').toArray(),
      db.budgets.where('syncStatus').equals('pending').toArray(),
      db.gamificationEvents.where('synced').equals(0).toArray(),
      db.meta.get('last_synced_at'),
    ]);

    const unlockedModules = useModuleStore.getState().unlocked;

    try {
      const response = await api.post('/sync/batch', {
        client_batch_id: crypto.randomUUID(),
        last_synced_at: lastSyncMeta?.value ?? null,
        modules: unlockedModules,
        tasks: pendingTasks.map((t) => ({
          uuid: t.uuid,
          title: t.title,
          notes: t.notes ?? null,
          priority: t.priority,
          status: t.status,
          is_mit: t.isMit,
          mit_date: t.mitDate ?? null,
          tags: t.tags ?? [],
          flair_label: t.flairLabel ?? null,
          due_at: t.dueAt ?? null,
          reminder_at: t.reminderAt ?? null,
          is_recurring: t.isRecurring,
          recurrence_rule: t.recurrenceRule ?? null,
          sort_order: t.sortOrder,
          completed_at: t.completedAt ?? null,
          updated_at: t.updatedAt,
          deleted_at: t.deletedAt ?? null,
        })),
        subtasks: pendingSubtasks.map((s) => ({
          uuid: s.uuid,
          task_uuid: s.taskUuid,
          title: s.title,
          is_done: s.isDone,
          sort_order: s.sortOrder,
          updated_at: s.updatedAt,
          deleted_at: s.deletedAt ?? null,
        })),
        habits: pendingHabits.map((h) => ({
          uuid: h.uuid,
          name: h.name,
          category: h.category,
          target_frequency: h.targetFrequency,
          updated_at: h.updatedAt,
          deleted_at: h.deletedAt ?? null,
        })),
        habit_logs: pendingHabitLogs.map((l) => ({
          uuid: l.uuid,
          habit_uuid: l.habitUuid,
          log_date: l.logDate,
          completed_at: l.completedAt,
          updated_at: l.updatedAt,
          deleted_at: l.deletedAt ?? null,
        })),
        transactions: pendingTransactions.map((tx) => ({
          uuid: tx.uuid,
          type: tx.type,
          amount_paise: tx.amountPaise,
          category: tx.category,
          payment_method: tx.paymentMethod ?? null,
          note: tx.note ?? null,
          is_recurring: tx.isRecurring,
          recurrence_rule: tx.recurrenceRule ?? null,
          transacted_at: tx.transactedAt,
          updated_at: tx.updatedAt,
          deleted_at: tx.deletedAt ?? null,
        })),
        budgets: pendingBudgets.map((b) => ({
          uuid: b.uuid,
          category: b.category,
          amount_paise: b.amountPaise,
          month_year: b.monthYear,
          updated_at: b.updatedAt,
          deleted_at: b.deletedAt ?? null,
        })),
        gamification_events: pendingEvents.map((ev) => ({
          uuid: ev.uuid,
          event_type: ev.eventType,
          entity_uuid: ev.entityUuid ?? null,
          occurred_at: ev.occurredAt,
        })),
      });

      const data = response.data as {
        server_time: string;
        processed_count: number;
        user: UserProfile;
        unlocked_modules: ModuleSlug[];
        owned_skins?: Array<'classic-jungle' | 'midnight-hustle' | 'desi-gold' | 'matrix-terminal'>;
        owned_labels?: string[];
        tasks?: ServerTaskPayload[];
        subtasks?: ServerSubtaskPayload[];
        habits?: ServerHabitPayload[];
        habit_logs?: ServerHabitLogPayload[];
        transactions?: ServerTransactionPayload[];
        budgets?: ServerBudgetPayload[];
      };

      await db.transaction(
        'rw',
        [db.tasks, db.subtasks, db.habits, db.habitLogs, db.transactions, db.budgets, db.gamificationEvents, db.meta],
        async () => {
          for (const t of pendingTasks) await db.tasks.update(t.uuid, { syncStatus: 'synced' });
          for (const s of pendingSubtasks) await db.subtasks.update(s.uuid, { syncStatus: 'synced' });
          for (const h of pendingHabits) await db.habits.update(h.uuid, { syncStatus: 'synced' });
          for (const l of pendingHabitLogs) await db.habitLogs.update(l.uuid, { syncStatus: 'synced' });
          for (const tx of pendingTransactions) await db.transactions.update(tx.uuid, { syncStatus: 'synced' });
          for (const b of pendingBudgets) await db.budgets.update(b.uuid, { syncStatus: 'synced' });
          for (const ev of pendingEvents) await db.gamificationEvents.update(ev.uuid, { synced: 1 });

          for (const st of data.tasks ?? []) {
            const record: TaskRecord = {
              uuid: st.uuid,
              title: st.title,
              notes: st.notes ?? null,
              priority: st.priority,
              status: st.status,
              isMit: st.is_mit,
              mitDate: st.mit_date ?? null,
              tags: st.tags ?? [],
              flairLabel: st.flair_label ?? null,
              dueAt: st.due_at ?? null,
              reminderAt: st.reminder_at ?? null,
              isRecurring: st.is_recurring,
              recurrenceRule: st.recurrence_rule ?? null,
              sortOrder: st.sort_order,
              completedAt: st.completed_at ?? null,
              updatedAt: st.client_updated_at,
              deletedAt: st.deleted_at ?? null,
              syncStatus: 'synced',
            };
            await db.tasks.put(record);
          }

          for (const ss of data.subtasks ?? []) {
            const subRecord: SubtaskRecord = {
              uuid: ss.uuid,
              taskUuid: ss.task_uuid,
              title: ss.title,
              isDone: ss.is_done,
              sortOrder: ss.sort_order,
              updatedAt: ss.client_updated_at,
              deletedAt: ss.deleted_at ?? null,
              syncStatus: 'synced',
            };
            await db.subtasks.put(subRecord);
          }

          for (const sh of data.habits ?? []) {
            const habitRecord: HabitRecord = {
              uuid: sh.uuid,
              name: sh.name,
              category: sh.category,
              targetFrequency: sh.target_frequency,
              currentStreak: sh.current_streak,
              longestStreak: sh.longest_streak,
              updatedAt: sh.client_updated_at,
              deletedAt: sh.deleted_at ?? null,
              syncStatus: 'synced',
            };
            await db.habits.put(habitRecord);
          }

          for (const sl of data.habit_logs ?? []) {
            const logRecord: HabitLogRecord = {
              uuid: sl.uuid,
              habitUuid: sl.habit_uuid,
              logDate: sl.log_date.slice(0, 10),
              completedAt: sl.completed_at,
              updatedAt: sl.client_updated_at,
              deletedAt: sl.deleted_at ?? null,
              syncStatus: 'synced',
            };
            await db.habitLogs.put(logRecord);
          }

          for (const stx of data.transactions ?? []) {
            const txRecord: TransactionRecord = {
              uuid: stx.uuid,
              type: stx.type,
              amountPaise: stx.amount_paise,
              category: stx.category,
              paymentMethod: stx.payment_method ?? null,
              note: stx.note ?? null,
              isRecurring: stx.is_recurring,
              recurrenceRule: stx.recurrence_rule ?? null,
              transactedAt: stx.transacted_at,
              updatedAt: stx.client_updated_at,
              deletedAt: stx.deleted_at ?? null,
              syncStatus: 'synced',
            };
            await db.transactions.put(txRecord);
          }

          for (const sb of data.budgets ?? []) {
            const bRecord: BudgetRecord = {
              uuid: sb.uuid,
              category: sb.category,
              amountPaise: sb.amount_paise,
              monthYear: sb.month_year,
              updatedAt: sb.client_updated_at,
              deletedAt: sb.deleted_at ?? null,
              syncStatus: 'synced',
            };
            await db.budgets.put(bRecord);
          }

          await db.meta.put({ key: 'last_synced_at', value: data.server_time });
        },
      );

      if (data.user) {
        useAuthStore.setState({ user: data.user, isGuest: false });
        useGamificationStore
          .getState()
          .syncFromServer(data.user, data.owned_skins, data.owned_labels);
      }
      if (data.unlocked_modules?.length) {
        useModuleStore.getState().mergeUnlocked(data.unlocked_modules);
      }

      return { synced: data.processed_count };
    } catch {
      return { synced: 0 };
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}
