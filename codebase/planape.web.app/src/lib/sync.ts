import type {
  BudgetEncryptedPayload,
  BudgetItem,
  HabitEncryptedPayload,
  HabitItem,
  HabitLogItem,
  ModuleSlug,
  PlanApeBackupFile,
  SavingsJarEncryptedPayload,
  SavingsJarItem,
  SyncQueueItem,
  TaskEncryptedPayload,
  TaskItem,
  TransactionEncryptedPayload,
  TransactionItem,
  UnlockVia,
} from '@/types';
import {
  authApi,
  getSanctumToken,
  modulesApi,
  setSanctumToken,
  setStoredAuthMeta,
  syncApi,
  type SyncBatchBudgetWire,
  type SyncBatchHabitLogWire,
  type SyncBatchHabitWire,
  type SyncBatchResponse,
  type SyncBatchSavingsJarWire,
  type SyncBatchTaskWire,
  type SyncBatchTransactionWire,
} from './api';
import { applyBackupKeysLocally } from './backupFile';
import {
  decryptBudgetPayload,
  decryptHabitPayload,
  decryptSavingsJarPayload,
  decryptTaskPayload,
  decryptTransactionPayload,
  encryptBudgetPayload,
  encryptHabitPayload,
  encryptSavingsJarPayload,
  encryptTaskPayload,
  encryptTransactionPayload,
  ensureLocalKeyBundle,
  signChallengeWithPrivateKey,
} from './crypto';
import { db, enqueueAllLocalForSync, getMetaValue, setMetaValue } from './db';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';

export interface SyncResult {
  status: 'synced' | 'local_only' | 'offline' | 'error';
  serverTime?: string;
  pulledCount?: number;
  error?: string;
}

let inFlightSync: Promise<SyncResult> | null = null;

function isRemoteNewer(remoteUpdatedAt: string, localUpdatedAt?: string): boolean {
  if (!localUpdatedAt) return true;
  return new Date(remoteUpdatedAt).getTime() >= new Date(localUpdatedAt).getTime();
}

async function applyRemoteResponseToLocalDb(
  res: SyncBatchResponse,
  aesKeyJwk: JsonWebKey,
): Promise<number> {
  let pulled = 0;

  if (res.tasks?.length) {
    for (const row of res.tasks) {
      const local = await db.tasks.get(row.uuid);
      if (!isRemoteNewer(row.updated_at, local?.updated_at)) continue;
      try {
        const decrypted: TaskEncryptedPayload = await decryptTaskPayload(
          { ciphertext: row.ciphertext, encryption_iv: row.encryption_iv },
          aesKeyJwk,
        );
        const merged: TaskItem = {
          uuid: row.uuid,
          title: decrypted.title,
          notes: decrypted.notes,
          priority: decrypted.priority ?? 'normal',
          is_top_focus: decrypted.is_top_focus ?? false,
          subtasks: decrypted.subtasks ?? [],
          reminder_label: decrypted.reminder_label ?? null,
          status: row.status,
          due_at: row.due_at,
          reminder_at: row.reminder_at,
          is_recurring: row.is_recurring,
          recurrence_rule: row.recurrence_rule,
          sort_order: row.sort_order,
          completed_at: row.completed_at,
          created_at: local?.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.tasks.put(merged);
        pulled += 1;
      } catch (err) {
        console.warn('Skipped undecryptable task', row.uuid, err);
      }
    }
  }

  if (res.habits?.length) {
    for (const row of res.habits) {
      const local = await db.habits.get(row.uuid);
      if (!isRemoteNewer(row.updated_at, local?.updated_at)) continue;
      try {
        const decrypted: HabitEncryptedPayload = await decryptHabitPayload(
          { ciphertext: row.ciphertext, encryption_iv: row.encryption_iv },
          aesKeyJwk,
        );
        const merged: HabitItem = {
          uuid: row.uuid,
          name: decrypted.name,
          description: decrypted.description,
          icon: decrypted.icon,
          color: decrypted.color,
          target_days_per_week: decrypted.target_days_per_week ?? 7,
          current_streak: row.current_streak,
          longest_streak: row.longest_streak,
          archived_at: row.archived_at,
          created_at: local?.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.habits.put(merged);
        pulled += 1;
      } catch (err) {
        console.warn('Skipped undecryptable habit', row.uuid, err);
      }
    }
  }

  if (res.habit_logs?.length) {
    for (const row of res.habit_logs) {
      const merged: HabitLogItem = {
        uuid: row.uuid,
        habit_uuid: row.habit_uuid,
        log_date: row.log_date,
        status: row.status,
        completed_at: row.completed_at,
        updated_at: row.updated_at ?? row.completed_at ?? res.server_time,
        synced_at: res.server_time,
      };
      await db.habit_logs.put(merged);
      pulled += 1;
    }
  }

  if (res.transactions?.length) {
    for (const row of res.transactions) {
      const local = await db.transactions.get(row.uuid);
      if (!isRemoteNewer(row.updated_at, local?.updated_at)) continue;
      try {
        const decrypted: TransactionEncryptedPayload = await decryptTransactionPayload(
          { ciphertext: row.ciphertext, encryption_iv: row.encryption_iv },
          aesKeyJwk,
        );
        const merged: TransactionItem = {
          uuid: row.uuid,
          type: row.type,
          amount_paise: decrypted.amount_paise,
          category: decrypted.category,
          payment_tag: decrypted.payment_tag,
          note: decrypted.note,
          is_recurring: decrypted.is_recurring,
          recurrence_rule: decrypted.recurrence_rule,
          transacted_at: row.transacted_at,
          created_at: local?.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.transactions.put(merged);
        pulled += 1;
      } catch (err) {
        console.warn('Skipped undecryptable transaction', row.uuid, err);
      }
    }
  }

  if (res.budgets?.length) {
    for (const row of res.budgets) {
      const local = await db.budgets.get(row.uuid);
      if (!isRemoteNewer(row.updated_at, local?.updated_at)) continue;
      try {
        const decrypted: BudgetEncryptedPayload = await decryptBudgetPayload(
          { ciphertext: row.ciphertext, encryption_iv: row.encryption_iv },
          aesKeyJwk,
        );
        const merged: BudgetItem = {
          uuid: row.uuid,
          category: decrypted.category,
          limit_paise: decrypted.limit_paise,
          month_year: row.month_year,
          alert_80_sent_at: row.alert_80_sent_at,
          created_at: local?.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.budgets.put(merged);
        pulled += 1;
      } catch (err) {
        console.warn('Skipped undecryptable budget', row.uuid, err);
      }
    }
  }

  if (res.savings_jars?.length) {
    for (const row of res.savings_jars) {
      const local = await db.savings_jars.get(row.uuid);
      if (!isRemoteNewer(row.updated_at, local?.updated_at)) continue;
      try {
        const decrypted: SavingsJarEncryptedPayload = await decryptSavingsJarPayload(
          { ciphertext: row.ciphertext, encryption_iv: row.encryption_iv },
          aesKeyJwk,
        );
        const merged: SavingsJarItem = {
          uuid: row.uuid,
          name: decrypted.name,
          target_paise: decrypted.target_paise,
          saved_paise: decrypted.saved_paise,
          icon: decrypted.icon,
          color: decrypted.color,
          created_at: local?.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.savings_jars.put(merged);
        pulled += 1;
      } catch (err) {
        console.warn('Skipped undecryptable savings jar', row.uuid, err);
      }
    }
  }

  return pulled;
}

export function hydrateStoresFromServer(payload: {
  user?: SyncBatchResponse['user'];
  settings?: SyncBatchResponse['settings'];
  modules?: SyncBatchResponse['modules'];
  rpg?: SyncBatchResponse['rpg'];
  new_chests?: SyncBatchResponse['new_chests'];
  new_badges?: SyncBatchResponse['new_badges'];
  newly_unlocked_skins?: SyncBatchResponse['newly_unlocked_skins'];
  newly_unlocked_outfits?: SyncBatchResponse['newly_unlocked_outfits'];
}): void {
  if (payload.user) {
    useAuthStore.getState().setUser(payload.user);
    useRpgStore.getState().syncFromUser(payload.user);
    useProgressionStore.getState().setPowerMode(payload.user.power_mode);
  }
  if (payload.settings) {
    useThemeStore.getState().hydrateFromSettings(payload.settings);
    useMoneyStore.getState().hydrateFromSettings(payload.settings);
    useProgressionStore.getState().hydrateSettings(payload.settings);
  }
  if (payload.modules) {
    useProgressionStore.getState().hydrateModules(payload.modules);
  }
  if (payload.rpg) {
    useRpgStore.getState().hydrateRpgStats(payload.rpg);
  }
  if (payload.new_chests?.length) {
    useRpgStore.getState().appendChests(payload.new_chests);
  }
  if (payload.new_badges?.length) {
    useRpgStore.getState().appendBadges(payload.new_badges);
  }
  if (payload.newly_unlocked_skins?.length || payload.newly_unlocked_outfits?.length) {
    useThemeStore.getState().unlockCosmetics({
      skins: payload.newly_unlocked_skins,
      outfits: payload.newly_unlocked_outfits,
    });
  }
}

export async function syncWithCloud(options?: { forceFull?: boolean }): Promise<SyncResult> {
  if (inFlightSync) return inFlightSync;

  inFlightSync = (async (): Promise<SyncResult> => {
    const token = getSanctumToken();
    if (!token) {
      return { status: 'local_only' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { status: 'offline' };
    }

    try {
      const bundle = await ensureLocalKeyBundle(useAuthStore.getState().user?.uuid);
      const lastSyncedAt = options?.forceFull
        ? null
        : await getMetaValue<string | null>('last_synced_at', null);

      const queueRows = await db.sync_queue.toArray();
      const unsyncedEvents = await db.gamification_events.filter((e) => !e.synced).toArray();

      const byType = (type: SyncQueueItem['entity_type']) =>
        queueRows.filter((q) => q.entity_type === type);

      const tasksWire: SyncBatchTaskWire[] = [];
      for (const q of byType('tasks')) {
        const task = await db.tasks.get(q.uuid);
        if (!task) continue;
        const env = await encryptTaskPayload(
          {
            title: task.title,
            notes: task.notes,
            priority: task.priority,
            is_top_focus: task.is_top_focus,
            subtasks: task.subtasks,
            reminder_label: task.reminder_label,
          },
          bundle.aesKeyJwk,
        );
        tasksWire.push({
          uuid: task.uuid,
          ...env,
          status: task.status,
          due_at: task.due_at,
          reminder_at: task.reminder_at,
          is_recurring: task.is_recurring,
          recurrence_rule: task.recurrence_rule,
          sort_order: task.sort_order,
          completed_at: task.completed_at,
          updated_at: task.updated_at,
          deleted_at: task.deleted_at,
        });
      }

      const habitsWire: SyncBatchHabitWire[] = [];
      for (const q of byType('habits')) {
        const habit = await db.habits.get(q.uuid);
        if (!habit) continue;
        const env = await encryptHabitPayload(
          {
            name: habit.name,
            description: habit.description,
            icon: habit.icon,
            color: habit.color,
            target_days_per_week: habit.target_days_per_week,
          },
          bundle.aesKeyJwk,
        );
        habitsWire.push({
          uuid: habit.uuid,
          ...env,
          current_streak: habit.current_streak,
          longest_streak: habit.longest_streak,
          archived_at: habit.archived_at,
          updated_at: habit.updated_at,
          deleted_at: habit.deleted_at,
        });
      }

      const habitLogsWire: SyncBatchHabitLogWire[] = [];
      for (const q of byType('habit_logs')) {
        const log = await db.habit_logs.get(q.uuid);
        if (!log) continue;
        habitLogsWire.push({
          uuid: log.uuid,
          habit_uuid: log.habit_uuid,
          log_date: log.log_date,
          status: log.status,
          completed_at: log.completed_at,
          updated_at: log.updated_at,
        });
      }

      const transactionsWire: SyncBatchTransactionWire[] = [];
      for (const q of byType('transactions')) {
        const tx = await db.transactions.get(q.uuid);
        if (!tx) continue;
        const env = await encryptTransactionPayload(
          {
            amount_paise: tx.amount_paise,
            category: tx.category,
            payment_tag: tx.payment_tag,
            note: tx.note,
            is_recurring: tx.is_recurring,
            recurrence_rule: tx.recurrence_rule,
          },
          bundle.aesKeyJwk,
        );
        transactionsWire.push({
          uuid: tx.uuid,
          ...env,
          type: tx.type,
          transacted_at: tx.transacted_at,
          updated_at: tx.updated_at,
          deleted_at: tx.deleted_at,
        });
      }

      const budgetsWire: SyncBatchBudgetWire[] = [];
      for (const q of byType('budgets')) {
        const b = await db.budgets.get(q.uuid);
        if (!b) continue;
        const env = await encryptBudgetPayload(
          { category: b.category, limit_paise: b.limit_paise },
          bundle.aesKeyJwk,
        );
        budgetsWire.push({
          uuid: b.uuid,
          ...env,
          month_year: b.month_year,
          alert_80_sent_at: b.alert_80_sent_at,
          updated_at: b.updated_at,
          deleted_at: b.deleted_at,
        });
      }

      const jarsWire: SyncBatchSavingsJarWire[] = [];
      for (const q of byType('savings_jars')) {
        const jar = await db.savings_jars.get(q.uuid);
        if (!jar) continue;
        const env = await encryptSavingsJarPayload(
          {
            name: jar.name,
            target_paise: jar.target_paise,
            saved_paise: jar.saved_paise,
            icon: jar.icon,
            color: jar.color,
          },
          bundle.aesKeyJwk,
        );
        jarsWire.push({
          uuid: jar.uuid,
          ...env,
          updated_at: jar.updated_at,
          deleted_at: jar.deleted_at,
        });
      }

      const unlockedModulesPayload = Object.values(useProgressionStore.getState().modules)
        .filter((m) => m.unlocked && m.slug !== 'today')
        .map((m) => ({
          slug: m.slug,
          unlocked_via: m.unlocked_via ?? ('milestone' as const),
          unlocked_at: m.unlocked_at,
        }));

      const response = await syncApi.batch({
        last_synced_at: lastSyncedAt,
        tasks: tasksWire.length ? tasksWire : undefined,
        habits: habitsWire.length ? habitsWire : undefined,
        habit_logs: habitLogsWire.length ? habitLogsWire : undefined,
        transactions: transactionsWire.length ? transactionsWire : undefined,
        budgets: budgetsWire.length ? budgetsWire : undefined,
        savings_jars: jarsWire.length ? jarsWire : undefined,
        gamification_events: unsyncedEvents.length ? unsyncedEvents : undefined,
        unlocked_modules: unlockedModulesPayload.length ? unlockedModulesPayload : undefined,
      });

      const queueIds = queueRows.map((q) => q.id).filter((id): id is number => id !== undefined);
      if (queueIds.length) {
        await db.sync_queue.bulkDelete(queueIds);
      }
      if (unsyncedEvents.length) {
        await db.gamification_events.bulkPut(unsyncedEvents.map((e) => ({ ...e, synced: true })));
      }

      const pulledCount = await applyRemoteResponseToLocalDb(response, bundle.aesKeyJwk);
      await setMetaValue('last_synced_at', response.server_time);
      hydrateStoresFromServer(response);

      return { status: 'synced', serverTime: response.server_time, pulledCount };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sync failed';
      return { status: 'error', error: msg };
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}

export async function createAnonymousCloudBackup(name?: string) {
  const currentUser = useAuthStore.getState().user;
  const bundle = await ensureLocalKeyBundle(currentUser?.uuid);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

  const res = await authApi.registerAnonymous({
    uuid: bundle.userUuid,
    public_key: bundle.ecdsaPublicPem,
    name: name || currentUser?.name || 'PlanApe Explorer',
    timezone,
  });

  setSanctumToken(res.token);
  setStoredAuthMeta({
    auth_source: 'anonymous',
    uuid: res.user.uuid,
    handle: res.user.handle,
  });
  hydrateStoresFromServer({ user: res.user, settings: res.settings, modules: res.modules });
  await enqueueAllLocalForSync();
  await syncWithCloud({ forceFull: true });
  return res;
}

export async function linkOrSignInWithFirebaseToken(idToken: string) {
  const res = await authApi.loginWithFirebase({
    id_token: idToken,
  });

  setSanctumToken(res.token);
  setStoredAuthMeta({
    auth_source: res.user.auth_source,
    uuid: res.user.uuid,
    handle: res.user.handle,
  });
  hydrateStoresFromServer({ user: res.user, settings: res.settings, modules: res.modules });
  await enqueueAllLocalForSync();
  await syncWithCloud({ forceFull: true });
  return res;
}

export async function restoreFromPlanApeBackup(
  backup: PlanApeBackupFile,
): Promise<{ cloudRestored: boolean; handle: string }> {
  applyBackupKeysLocally(backup);

  if (backup.snapshot) {
    const { snapshot } = backup;
    await db.transaction(
      'rw',
      [db.tasks, db.habits, db.habit_logs, db.transactions, db.budgets, db.savings_jars],
      async () => {
        if (snapshot.tasks?.length) await db.tasks.bulkPut(snapshot.tasks);
        if (snapshot.habits?.length) await db.habits.bulkPut(snapshot.habits);
        if (snapshot.habit_logs?.length) await db.habit_logs.bulkPut(snapshot.habit_logs);
        if (snapshot.transactions?.length) await db.transactions.bulkPut(snapshot.transactions);
        if (snapshot.budgets?.length) await db.budgets.bulkPut(snapshot.budgets);
        if (snapshot.savings_jars?.length) await db.savings_jars.bulkPut(snapshot.savings_jars);
      },
    );
    if (snapshot.settings) {
      hydrateStoresFromServer({ settings: snapshot.settings });
    }
  }

  try {
    const { challenge } = await authApi.requestAnonymousChallenge({
      uuid: backup.user_uuid,
      handle: backup.handle,
    });
    const signature = await signChallengeWithPrivateKey(challenge, backup.keys.ecdsa_private_jwk);
    const res = await authApi.verifyAnonymousChallenge({
      uuid: backup.user_uuid,
      handle: backup.handle,
      challenge,
      signature,
    });
    setSanctumToken(res.token);
    setStoredAuthMeta({
      auth_source: 'anonymous',
      uuid: res.user.uuid,
      handle: res.user.handle,
    });
    hydrateStoresFromServer({ user: res.user, settings: res.settings, modules: res.modules });
    await syncWithCloud({ forceFull: true });
    return { cloudRestored: true, handle: res.user.handle };
  } catch {
    return { cloudRestored: false, handle: backup.handle };
  }
}

export async function syncModuleUnlock(params: {
  slug?: ModuleSlug;
  unlocked_via: UnlockVia;
  unlock_all?: boolean;
}): Promise<void> {
  if (!getSanctumToken()) return;
  try {
    const res = await modulesApi.unlock(params);
    useProgressionStore.getState().hydrateModules(res.modules);
    if (res.new_chests?.length) {
      useRpgStore.getState().appendChests(res.new_chests);
    }
    if (res.bonus_coins || res.bonus_xp) {
      const current = useRpgStore.getState();
      useRpgStore.getState().hydrateRpgStats({
        coins: current.coins + (res.bonus_coins || 0),
        xp: current.xp + (res.bonus_xp || 0),
      });
    }
  } catch {
    // Offline unlock already persisted locally and will sync via /sync/batch
  }
}
