import axios from 'axios';
import type {
  BudgetEncryptedPayload,
  BudgetItem,
  DailyQuest,
  HabitEncryptedPayload,
  HabitItem,
  HabitLogItem,
  ModuleSlug,
  PlanApeBackupFile,
  RewardChest,
  SavingsJarEncryptedPayload,
  SavingsJarItem,
  SyncQueueItem,
  TaskEncryptedPayload,
  TaskItem,
  TransactionEncryptedPayload,
  TransactionItem,
  UnlockVia,
  UserSettings,
  WeeklyBoss,
  BadgeItem,
} from '@/types';
import {
  authApi,
  getSanctumToken,
  getStoredAuthMeta,
  modulesApi,
  setSanctumToken,
  setStoredAuthMeta,
  syncApi,
  userApi,
  type AuthSessionResponse,
  type SyncBatchBudgetWire,
  type SyncBatchHabitLogWire,
  type SyncBatchHabitWire,
  type SyncBatchResponse,
  type SyncBatchSavingsJarWire,
  type SyncBatchTaskWire,
  type SyncBatchTransactionWire,
} from './api';
import {
  applyBackupKeysLocally,
  buildPlanApeBackupFile,
  shareOrDownloadPlanApeBackupFile,
} from './backupFile';
import {
  clearKeyBundle,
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
  getStoredKeyBundle,
  signChallengeWithPrivateKey,
  validateKeyBundleMaterials,
} from './crypto';
import {
  clearAllLocalDatabaseData,
  db,
  enqueueAllLocalForSync,
  getMetaValue,
  setMetaValue,
} from './db';
import { getSafeTimezone } from './format';
import { resetLocalAccountState, useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';

export interface SyncResult {
  status: 'synced' | 'local_only' | 'offline' | 'error';
  serverTime?: string;
  pulledCount?: number;
  skippedUndecryptableCount?: number;
  error?: string;
}

const SETTINGS_DIRTY_KEY = 'planape-settings-dirty-v2';

export function markSettingsDirty(): void {
  try {
    localStorage.setItem(SETTINGS_DIRTY_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function clearSettingsDirty(): void {
  try {
    localStorage.removeItem(SETTINGS_DIRTY_KEY);
  } catch {
    // Ignore storage errors
  }
}

function isSettingsDirty(): boolean {
  try {
    return localStorage.getItem(SETTINGS_DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

export function captureLocalSettingsSnapshot(): UserSettings {
  const theme = useThemeStore.getState();
  const money = useMoneyStore.getState();
  const prog = useProgressionStore.getState();
  const notif = useNotificationStore.getState();

  return {
    color_mode: theme.colorMode,
    active_skin: theme.activeSkin,
    active_outfit: theme.activeOutfit,
    sound_enabled: theme.soundEnabled,
    haptics_enabled: theme.hapticsEnabled,
    privacy_blur: money.privacyBlur,
    currency: money.currency,
    monthly_spend_limit_paise: money.monthlySpendLimitPaise,
    money_tier: money.moneyTier,
    today_power_up: prog.todayPowerUp,
    power_up_hidden: prog.powerUpHidden,
    notifications_enabled: notif.fcmRegistered,
    unlocked_skins: theme.unlockedSkins,
    unlocked_outfits: theme.unlockedOutfits,
  };
}

interface SyncOptions {
  forceFull?: boolean;
  skipModulesUpload?: boolean;
  settingsOverride?: Partial<UserSettings>;
}

let inFlightSync: Promise<SyncResult> | null = null;
let queuedSyncPromise: Promise<SyncResult> | null = null;
let queuedSyncOptions: SyncOptions = {};

function isRemoteNewer(remoteUpdatedAt: string, localUpdatedAt?: string): boolean {
  if (!localUpdatedAt) return true;
  return new Date(remoteUpdatedAt).getTime() >= new Date(localUpdatedAt).getTime();
}

async function applyRemoteResponseToLocalDb(
  res: SyncBatchResponse,
  aesKeyJwk: JsonWebKey,
): Promise<{ pulled: number; skippedUndecryptable: number }> {
  let pulled = 0;
  let skippedUndecryptable = 0;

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
          start_time: decrypted.start_time ?? null,
          end_time: decrypted.end_time ?? null,
          reminder_label: decrypted.reminder_label ?? null,
          status: row.status,
          due_at: row.due_at,
          reminder_at: row.reminder_at,
          is_recurring: row.is_recurring,
          recurrence_rule: row.recurrence_rule,
          sort_order: row.sort_order,
          completed_at: row.completed_at,
          created_at: local?.created_at ?? row.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.tasks.put(merged);
        pulled += 1;
      } catch (err) {
        skippedUndecryptable += 1;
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
          created_at: local?.created_at ?? row.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.habits.put(merged);
        pulled += 1;
      } catch (err) {
        skippedUndecryptable += 1;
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
          created_at: local?.created_at ?? row.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.transactions.put(merged);
        pulled += 1;
      } catch (err) {
        skippedUndecryptable += 1;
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
          created_at: local?.created_at ?? row.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.budgets.put(merged);
        pulled += 1;
      } catch (err) {
        skippedUndecryptable += 1;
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
          created_at: local?.created_at ?? row.created_at ?? row.updated_at,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          synced_at: res.server_time,
        };
        await db.savings_jars.put(merged);
        pulled += 1;
      } catch (err) {
        skippedUndecryptable += 1;
        console.warn('Skipped undecryptable savings jar', row.uuid, err);
      }
    }
  }

  return { pulled, skippedUndecryptable };
}

async function reconcileProgressionCountsFromDb(): Promise<void> {
  const [doneTasks, habitLogs, txs] = await Promise.all([
    db.tasks.filter((t) => !t.deleted_at && t.status === 'done').count(),
    db.habit_logs.count(),
    db.transactions.filter((t) => !t.deleted_at).count(),
  ]);
  useProgressionStore
    .getState()
    .reconcileCountsFromData(doneTasks, doneTasks + habitLogs + txs);
}

export function hydrateStoresFromServer(
  payload: {
    user?: SyncBatchResponse['user'];
    settings?: SyncBatchResponse['settings'];
    modules?: SyncBatchResponse['modules'];
    rpg?: SyncBatchResponse['rpg'];
    daily_quests?: DailyQuest[];
    active_boss?: WeeklyBoss | null;
    unopened_chests?: RewardChest[];
    badges?: BadgeItem[];
    new_chests?: SyncBatchResponse['new_chests'];
    new_badges?: SyncBatchResponse['new_badges'];
    newly_unlocked_skins?: SyncBatchResponse['newly_unlocked_skins'];
    newly_unlocked_outfits?: SyncBatchResponse['newly_unlocked_outfits'];
  },
  options?: { replaceModules?: boolean },
): void {
  if (payload.user) {
    useAuthStore.getState().setUser(payload.user);
    useRpgStore.getState().syncFromUser(payload.user);
    useProgressionStore.getState().setPowerModeRaw(payload.user.power_mode);
  }
  if (payload.settings) {
    useThemeStore.getState().hydrateFromSettings(payload.settings);
    useMoneyStore.getState().hydrateFromSettings(payload.settings);
    useProgressionStore.getState().hydrateSettings(payload.settings);
  }
  if (payload.modules) {
    useProgressionStore
      .getState()
      .hydrateModules(payload.modules, { replace: options?.replaceModules });
  }
  if (payload.rpg) {
    useRpgStore.getState().hydrateRpgStats(payload.rpg);
  }
  if (
    payload.daily_quests ||
    payload.active_boss !== undefined ||
    payload.unopened_chests ||
    payload.badges
  ) {
    useRpgStore.getState().hydrateSyncCollections({
      daily_quests: payload.daily_quests,
      active_boss: payload.active_boss,
      unopened_chests: payload.unopened_chests,
      badges: payload.badges,
    });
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

async function executeSyncOnce(options?: SyncOptions): Promise<SyncResult> {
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
    const sentQueueSnapshots = queueRows
      .filter((q): q is SyncQueueItem & { id: number } => q.id !== undefined)
      .map((q) => ({ id: q.id, created_at: q.created_at }));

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
          start_time: task.start_time,
          end_time: task.end_time,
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
        created_at: task.created_at,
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
        created_at: habit.created_at,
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
        created_at: tx.created_at,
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
        created_at: b.created_at,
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
        created_at: jar.created_at,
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

    const settingsPayload =
      options?.settingsOverride ?? (isSettingsDirty() ? captureLocalSettingsSnapshot() : undefined);

    const response = await syncApi.batch({
      last_synced_at: lastSyncedAt,
      tasks: tasksWire.length ? tasksWire : undefined,
      habits: habitsWire.length ? habitsWire : undefined,
      habit_logs: habitLogsWire.length ? habitLogsWire : undefined,
      transactions: transactionsWire.length ? transactionsWire : undefined,
      budgets: budgetsWire.length ? budgetsWire : undefined,
      savings_jars: jarsWire.length ? jarsWire : undefined,
      gamification_events: unsyncedEvents.length ? unsyncedEvents : undefined,
      settings: settingsPayload,
      unlocked_modules:
        !options?.skipModulesUpload && unlockedModulesPayload.length
          ? unlockedModulesPayload
          : undefined,
    });

    if (sentQueueSnapshots.length) {
      await db.transaction('rw', db.sync_queue, async () => {
        for (const snap of sentQueueSnapshots) {
          const currentRow = await db.sync_queue.get(snap.id);
          if (currentRow && currentRow.created_at === snap.created_at) {
            await db.sync_queue.delete(snap.id);
          }
        }
      });
    }

    if (unsyncedEvents.length) {
      await db.gamification_events.bulkPut(unsyncedEvents.map((e) => ({ ...e, synced: true })));
    }

    clearSettingsDirty();

    const { pulled, skippedUndecryptable } = await applyRemoteResponseToLocalDb(
      response,
      bundle.aesKeyJwk,
    );
    await setMetaValue('last_synced_at', response.server_time);
    hydrateStoresFromServer(response);
    await reconcileProgressionCountsFromDb();

    return {
      status: 'synced',
      serverTime: response.server_time,
      pulledCount: pulled,
      skippedUndecryptableCount: skippedUndecryptable,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Sync failed';
    return { status: 'error', error: msg };
  }
}

export async function syncWithCloud(options?: SyncOptions): Promise<SyncResult> {
  if (inFlightSync) {
    queuedSyncOptions = {
      forceFull: Boolean(queuedSyncOptions.forceFull || options?.forceFull),
      skipModulesUpload:
        queuedSyncOptions.skipModulesUpload === true && options?.skipModulesUpload === true,
      settingsOverride: options?.settingsOverride
        ? { ...queuedSyncOptions.settingsOverride, ...options.settingsOverride }
        : queuedSyncOptions.settingsOverride,
    };
    if (!queuedSyncPromise) {
      queuedSyncPromise = inFlightSync
        .catch(() => null)
        .then(() => {
          const nextOpts = queuedSyncOptions;
          queuedSyncOptions = {};
          queuedSyncPromise = null;
          return syncWithCloud(nextOpts);
        });
    }
    return queuedSyncPromise;
  }

  inFlightSync = executeSyncOnce(options).finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}

async function challengeVerifyWithBundle(
  bundle: { userUuid: string; ecdsaPublicPem: string; ecdsaPrivateJwk: JsonWebKey },
  handleHint?: string,
): Promise<AuthSessionResponse> {
  let challengeRes: {
    challenge: string;
    uuid?: string;
    handle?: string;
  };

  try {
    challengeRes = await authApi.requestAnonymousChallenge({
      uuid: bundle.userUuid,
      handle: handleHint,
    });
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404 && bundle.ecdsaPublicPem) {
      challengeRes = await authApi.requestAnonymousChallenge({
        public_key: bundle.ecdsaPublicPem,
      });
    } else {
      throw err;
    }
  }

  const signature = await signChallengeWithPrivateKey(
    challengeRes.challenge,
    bundle.ecdsaPrivateJwk,
  );
  return authApi.verifyAnonymousChallenge({
    uuid: challengeRes.uuid || bundle.userUuid,
    handle: challengeRes.handle || handleHint,
    challenge: challengeRes.challenge,
    signature,
  });
}

export async function createAnonymousCloudBackup(name?: string): Promise<AuthSessionResponse> {
  const prevToken = getSanctumToken();
  const prevMeta = getStoredAuthMeta();
  const prevUser = useAuthStore.getState().user;
  const prevIsCloudBacked = useAuthStore.getState().isCloudBacked;
  const prevLastSyncedAt = await getMetaValue<string | null>('last_synced_at', null);

  const localSettingsSnapshot = captureLocalSettingsSnapshot();
  const localPowerMode = useProgressionStore.getState().powerMode;
  const bundle = await ensureLocalKeyBundle(prevUser?.uuid);
  const timezone = getSafeTimezone();
  const resolvedName =
    name || (prevUser?.name && prevUser.name !== 'Friend' ? prevUser.name : 'PlanApe Explorer');

  let res: AuthSessionResponse;
  try {
    res = await authApi.registerAnonymous({
      uuid: bundle.userUuid,
      public_key: bundle.ecdsaPublicPem,
      name: resolvedName,
      timezone,
    });
  } catch (err) {
    // Recover seamlessly if this local keypair/UUID is already registered on the server
    if (axios.isAxiosError(err) && err.response?.status === 409) {
      res = await challengeVerifyWithBundle(bundle, prevUser?.handle);
    } else {
      throw err;
    }
  }

  setSanctumToken(res.token);
  setStoredAuthMeta({
    auth_source: 'anonymous',
    uuid: res.user.uuid,
    handle: res.user.handle,
  });
  useAuthStore.getState().patchUser({
    uuid: res.user.uuid,
    handle: res.user.handle,
    name: res.user.name,
    auth_source: 'anonymous',
  });
  useAuthStore.getState().setCloudBacked(true);

  try {
    await enqueueAllLocalForSync();
    if (localPowerMode !== 'normal') {
      await userApi.updateProfile({ power_mode: localPowerMode }).catch(() => {});
    }

    const syncRes = await syncWithCloud({
      forceFull: true,
      settingsOverride: localSettingsSnapshot,
    });

    if (syncRes.status !== 'synced') {
      throw new Error(
        syncRes.error ||
          (syncRes.status === 'offline'
            ? 'You are offline. Connect to the internet to create an encrypted cloud backup.'
            : 'Could not sync encrypted backup to server.'),
      );
    }

    return {
      ...res,
      user: useAuthStore.getState().user,
    };
  } catch (err) {
    // Roll back partial token/auth state so failed backup never leaves half-logged-in state
    setSanctumToken(prevToken);
    setStoredAuthMeta(prevMeta);
    await setMetaValue('last_synced_at', prevLastSyncedAt);
    useAuthStore.getState().setUser(prevUser);
    useAuthStore.getState().setCloudBacked(prevIsCloudBacked);
    throw err;
  }
}

export async function buildFullBackupSnapshotForUser(params: {
  userUuid: string;
  handle: string;
  name: string;
}): Promise<PlanApeBackupFile> {
  const [tasks, habits, habit_logs, transactions, budgets, savings_jars] = await Promise.all([
    db.tasks.toArray(),
    db.habits.toArray(),
    db.habit_logs.toArray(),
    db.transactions.toArray(),
    db.budgets.toArray(),
    db.savings_jars.toArray(),
  ]);

  return buildPlanApeBackupFile({
    userUuid: params.userUuid,
    handle: params.handle,
    name: params.name,
    snapshot: {
      tasks,
      habits,
      habit_logs,
      transactions,
      budgets,
      savings_jars,
      settings: captureLocalSettingsSnapshot(),
    },
  });
}

export async function createAndDownloadAnonymousBackup(name?: string): Promise<{
  session: AuthSessionResponse;
  backup: PlanApeBackupFile;
  delivery: 'shared' | 'downloaded' | 'cancelled';
}> {
  const session = await createAnonymousCloudBackup(name);
  const backup = await buildFullBackupSnapshotForUser({
    userUuid: session.user.uuid,
    handle: session.user.handle,
    name: session.user.name,
  });
  const delivery = await shareOrDownloadPlanApeBackupFile(backup);
  return { session, backup, delivery };
}

export async function inspectLocalGuestActivity(): Promise<{
  hasCustomData: boolean;
  isOwnedByPreviousCloudUser: boolean;
  totalItems: number;
}> {
  const [tasks, habits, txs] = await Promise.all([
    db.tasks.filter((t) => !t.deleted_at).toArray(),
    db.habits.filter((h) => !h.deleted_at).count(),
    db.transactions.filter((t) => !t.deleted_at).count(),
  ]);
  const starterTitles = new Set([
    'Check off your first win',
    'Add one thing you want to get done today',
  ]);
  const customTasks = tasks.filter((t) => t.status === 'done' || !starterTitles.has(t.title)).length;
  const totalItems = customTasks + habits + txs;
  const authState = useAuthStore.getState();
  const isOwnedByPreviousCloudUser = Boolean(
    getSanctumToken() || authState.offlineOwnerUuid,
  );
  return {
    hasCustomData: totalItems > 0 && !isOwnedByPreviousCloudUser,
    isOwnedByPreviousCloudUser,
    totalItems,
  };
}

export async function linkOrSignInWithFirebaseToken(
  idToken: string,
  options?: { mergeLocalGuest?: boolean },
): Promise<AuthSessionResponse & { syncResult?: SyncResult }> {
  const prevAuth = useAuthStore.getState();
  const prevUser = prevAuth.user;
  const prevOfflineOwner = prevAuth.offlineOwnerUuid;
  const prevHadToken = Boolean(getSanctumToken());
  const prevKeyBundle = getStoredKeyBundle();

  const localSettingsSnapshot = captureLocalSettingsSnapshot();
  const localPowerMode = useProgressionStore.getState().powerMode;

  const res = await authApi.loginWithFirebase({
    id_token: idToken,
    timezone: getSafeTimezone(),
  });

  const isSameUserReturning = !res.linked_anonymous && res.user.uuid === prevUser.uuid;
  const canMergePureGuest =
    Boolean(options?.mergeLocalGuest) && !prevHadToken && !prevOfflineOwner;

  const isBrandNewCloudAccount =
    !res.linked_anonymous &&
    res.user.xp === 0 &&
    res.modules.every((m) => m.slug === 'today' || !m.unlocked);

  let syncResult: SyncResult;

  if (res.linked_anonymous) {
    // Upgraded current anonymous cloud account in-place
    setSanctumToken(res.token);
    setStoredAuthMeta({
      auth_source: res.user.auth_source,
      uuid: res.user.uuid,
      handle: res.user.handle,
    });
    useAuthStore.getState().setUser(res.user);
    useAuthStore.getState().setOfflineOwnerUuid(null);
    await enqueueAllLocalForSync();
    if (localPowerMode !== 'normal') {
      await userApi.updateProfile({ power_mode: localPowerMode }).catch(() => {});
    }
    syncResult = await syncWithCloud({
      forceFull: true,
      settingsOverride: localSettingsSnapshot,
    });
  } else if (isSameUserReturning) {
    // Signed out locally with Keep Offline Copy, then signed back into the exact same account
    setSanctumToken(res.token);
    setStoredAuthMeta({
      auth_source: res.user.auth_source,
      uuid: res.user.uuid,
      handle: res.user.handle,
    });
    useAuthStore.getState().setOfflineOwnerUuid(null);
    hydrateStoresFromServer({ user: res.user, settings: res.settings, modules: res.modules });
    await enqueueAllLocalForSync();
    syncResult = await syncWithCloud({ forceFull: true });
  } else if (canMergePureGuest && isBrandNewCloudAccount) {
    // Unbacked Local Guest explicitly chose to carry local items into a brand-new cloud account
    setSanctumToken(res.token);
    setStoredAuthMeta({
      auth_source: res.user.auth_source,
      uuid: res.user.uuid,
      handle: res.user.handle,
    });
    useAuthStore.getState().setUser(res.user);
    useAuthStore.getState().setOfflineOwnerUuid(null);
    await enqueueAllLocalForSync();
    if (localPowerMode !== 'normal') {
      await userApi.updateProfile({ power_mode: localPowerMode }).catch(() => {});
    }
    syncResult = await syncWithCloud({
      forceFull: true,
      settingsOverride: localSettingsSnapshot,
    });
  } else {
    // Switching accounts or clean sign-in: never leak previous user's modules, RPG, or DB data
    if (!canMergePureGuest) {
      await resetLocalAccountState();
    } else if (prevKeyBundle && prevKeyBundle.userUuid !== res.user.uuid) {
      // Merging pure local guest into an existing cloud user: clear mismatched keypair so new items use fresh/imported key
      clearKeyBundle();
    }

    setSanctumToken(res.token);
    setStoredAuthMeta({
      auth_source: res.user.auth_source,
      uuid: res.user.uuid,
      handle: res.user.handle,
    });
    useAuthStore.getState().setOfflineOwnerUuid(null);
    hydrateStoresFromServer(
      { user: res.user, settings: res.settings, modules: res.modules },
      { replaceModules: true },
    );

    if (canMergePureGuest) {
      await enqueueAllLocalForSync();
    }
    syncResult = await syncWithCloud({
      forceFull: true,
      skipModulesUpload: true,
    });
  }

  return {
    ...res,
    user: useAuthStore.getState().user,
    syncResult,
  };
}

export async function applyDecryptionKeysAndResync(
  backup: PlanApeBackupFile,
): Promise<{ synced: boolean; pulledCount: number; skippedUndecryptableCount: number }> {
  await validateKeyBundleMaterials({
    aesKeyJwk: backup.keys.aes_key_jwk,
    ecdsaPrivateJwk: backup.keys.ecdsa_private_jwk,
  });

  const currentUserUuid = useAuthStore.getState().user?.uuid;
  applyBackupKeysLocally({
    ...backup,
    user_uuid: currentUserUuid || backup.user_uuid,
  });

  const syncRes = await syncWithCloud({ forceFull: true, skipModulesUpload: true });
  return {
    synced: syncRes.status === 'synced',
    pulledCount: syncRes.pulledCount ?? 0,
    skippedUndecryptableCount: syncRes.skippedUndecryptableCount ?? 0,
  };
}

export async function restoreFromPlanApeBackup(
  backup: PlanApeBackupFile,
): Promise<{ cloudRestored: boolean; handle: string }> {
  // Validate cryptographic materials BEFORE altering local keys or database
  await validateKeyBundleMaterials({
    aesKeyJwk: backup.keys.aes_key_jwk,
    ecdsaPrivateJwk: backup.keys.ecdsa_private_jwk,
  });

  // Reset any active previous account session & local cache so accounts never bleed
  setSanctumToken(null);
  setStoredAuthMeta(null);
  clearSettingsDirty();
  await clearAllLocalDatabaseData();

  useProgressionStore.getState().resetToDefaults();
  useRpgStore.getState().resetToDefaults();
  useMoneyStore.getState().resetToDefaults();
  useThemeStore.getState().resetToDefaults();
  useNotificationStore.getState().resetToDefaults();

  const bundle = applyBackupKeysLocally(backup);

  useAuthStore.getState().setOfflineOwnerUuid(null);
  useAuthStore.getState().patchUser({
    uuid: backup.user_uuid,
    handle: backup.handle || 'restored-ape',
    name: backup.name || 'PlanApe Explorer',
    auth_source: 'anonymous',
    email: null,
    firebase_uid: null,
  });
  useAuthStore.getState().setCloudBacked(false);

  if (backup.snapshot) {
    const { snapshot } = backup;
    await db.transaction(
      'rw',
      [db.tasks, db.habits, db.habit_logs, db.transactions, db.budgets, db.savings_jars, db.meta],
      async () => {
        if (snapshot.tasks?.length) await db.tasks.bulkPut(snapshot.tasks);
        if (snapshot.habits?.length) await db.habits.bulkPut(snapshot.habits);
        if (snapshot.habit_logs?.length) await db.habit_logs.bulkPut(snapshot.habit_logs);
        if (snapshot.transactions?.length) await db.transactions.bulkPut(snapshot.transactions);
        if (snapshot.budgets?.length) await db.budgets.bulkPut(snapshot.budgets);
        if (snapshot.savings_jars?.length) await db.savings_jars.bulkPut(snapshot.savings_jars);
        await setMetaValue('day1_seeded', true);
      },
    );
    if (snapshot.settings) {
      hydrateStoresFromServer({ settings: snapshot.settings });
    }
    await reconcileProgressionCountsFromDb();
  }

  try {
    const res = await challengeVerifyWithBundle(bundle, backup.handle);
    setSanctumToken(res.token);
    setStoredAuthMeta({
      auth_source: 'anonymous',
      uuid: res.user.uuid,
      handle: res.user.handle,
    });
    hydrateStoresFromServer(
      { user: res.user, settings: res.settings, modules: res.modules },
      { replaceModules: true },
    );

    if (backup.snapshot) {
      await enqueueAllLocalForSync();
    }
    const syncRes = await syncWithCloud({
      forceFull: true,
      skipModulesUpload: !backup.snapshot,
    });
    if (syncRes.status !== 'synced' && !backup.snapshot) {
      throw new Error(syncRes.error || 'Could not decrypt and restore cloud data.');
    }
    return { cloudRestored: true, handle: res.user.handle };
  } catch (err) {
    if (!backup.snapshot) {
      throw err instanceof Error
        ? err
        : new Error('Cloud restore failed and this .planape file has no local snapshot.');
    }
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
    if (res.new_badges?.length) {
      useRpgStore.getState().appendBadges(res.new_badges);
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
