import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  getEffectiveActionThreshold,
  getEffectiveTaskThreshold,
  MODULE_MAP,
  MODULE_STAGES,
  type ModuleDefinition,
} from '@/constants/modules';
import { getLocalIsoDate } from '@/lib/format';
import type { ModuleSlug, PowerMode, UnlockVia, UserModuleState, UserSettings } from '@/types';

function createInitialModules(): Record<ModuleSlug, UserModuleState> {
  const now = new Date().toISOString();
  const record = {} as Record<ModuleSlug, UserModuleState>;
  for (const mod of MODULE_STAGES) {
    record[mod.slug] = {
      slug: mod.slug,
      name: mod.title,
      description: mod.description,
      stage: mod.stage,
      is_default: mod.stage === 0,
      milestone_actions: mod.actionThreshold,
      min_level: mod.levelThreshold,
      unlocked: mod.stage === 0,
      unlocked_at: mod.stage === 0 ? now : null,
      unlocked_via: mod.stage === 0 ? 'starter' : null,
    };
  }
  return record;
}

function getDaysSinceFirstOpen(firstOpenedDate: string): number {
  const start = new Date(`${firstOpenedDate}T00:00:00`).getTime();
  const today = new Date(`${getLocalIsoDate()}T00:00:00`).getTime();
  if (Number.isNaN(start) || Number.isNaN(today)) return 1;
  return Math.max(1, Math.floor((today - start) / 86_400_000) + 1);
}

interface ProgressionState {
  modules: Record<ModuleSlug, UserModuleState>;
  powerMode: PowerMode;
  completedTasksCount: number;
  totalActionsCount: number;
  firstOpenedDate: string;
  todayPowerUp: boolean;
  powerUpHidden: boolean;
  dismissedSmartIntents: ModuleSlug[];
  backupPromptDismissed: boolean;
  isUnlocked: (slug: ModuleSlug) => boolean;
  getHighestUnlockedStage: () => number;
  getNextLockedModule: () => ModuleDefinition | null;
  getNextUnlockProgress: (currentLevel?: number) => {
    module: ModuleDefinition | null;
    current: number;
    target: number;
    percent: number;
    label: string;
  };
  recordAction: (kind: 'task' | 'habit' | 'expense', currentLevel?: number) => ModuleSlug[];
  unlockModule: (slug: ModuleSlug, via: UnlockVia) => boolean;
  unlockAllDirect: () => ModuleSlug[];
  setPowerMode: (mode: PowerMode, currentLevel?: number) => ModuleSlug[];
  toggleTodayPowerUp: (val?: boolean) => void;
  setPowerUpHidden: (hidden: boolean) => void;
  dismissSmartIntent: (slug: ModuleSlug) => void;
  dismissBackupPrompt: () => void;
  hydrateModules: (list: UserModuleState[], options?: { replace?: boolean }) => void;
  setPowerModeRaw: (mode: PowerMode) => void;
  hydrateSettings: (settings: Partial<UserSettings>) => void;
  reconcileCountsFromData: (completedTasks: number, totalActions: number) => void;
  resetToDefaults: () => void;
}

export const useProgressionStore = create<ProgressionState>()(
  persist(
    (set, get) => ({
      modules: createInitialModules(),
      powerMode: 'normal',
      completedTasksCount: 0,
      totalActionsCount: 0,
      firstOpenedDate: getLocalIsoDate(),
      todayPowerUp: false,
      powerUpHidden: false,
      dismissedSmartIntents: [],
      backupPromptDismissed: false,

      isUnlocked: (slug) => Boolean(get().modules[slug]?.unlocked),

      getHighestUnlockedStage: () => {
        const mods = Object.values(get().modules);
        return mods.reduce((max, m) => (m.unlocked && m.stage > max ? m.stage : max), 0);
      },

      getNextLockedModule: () => {
        const mods = get().modules;
        return MODULE_STAGES.find((def) => !mods[def.slug]?.unlocked) ?? null;
      },

      getNextUnlockProgress: () => {
        const state = get();
        const nextMod = state.getNextLockedModule();
        if (!nextMod) {
          return {
            module: null,
            current: 1,
            target: 1,
            percent: 100,
            label: 'All pillars unlocked',
          };
        }

        const taskTarget = getEffectiveTaskThreshold(nextMod, state.powerMode);
        if (taskTarget !== undefined && nextMod.slug === 'habits') {
          const current = Math.min(state.completedTasksCount, taskTarget);
          const percent = Math.min(100, Math.round((current / Math.max(1, taskTarget)) * 100));
          return {
            module: nextMod,
            current,
            target: taskTarget,
            percent,
            label: `${current}/${taskTarget} tasks -> ${nextMod.shortLabel}`,
          };
        }

        const target = Math.max(1, getEffectiveActionThreshold(nextMod, state.powerMode));
        const current = Math.min(state.totalActionsCount, target);
        const percent = Math.min(100, Math.round((current / target) * 100));
        return {
          module: nextMod,
          current,
          target,
          percent,
          label: `${current}/${target} -> ${nextMod.shortLabel}`,
        };
      },

      recordAction: (kind, currentLevel = 1) => {
        const prev = get();
        const nextTasks = kind === 'task' ? prev.completedTasksCount + 1 : prev.completedTasksCount;
        const nextActions = prev.totalActionsCount + 1;
        const dayNumber = getDaysSinceFirstOpen(prev.firstOpenedDate);
        const now = new Date().toISOString();

        const nextModules = { ...prev.modules };
        const newlyUnlocked: ModuleSlug[] = [];

        for (const def of MODULE_STAGES) {
          const currentMod = nextModules[def.slug];
          if (currentMod?.unlocked) continue;

          const effTask = getEffectiveTaskThreshold(def, prev.powerMode);
          const effAction = getEffectiveActionThreshold(def, prev.powerMode);

          const meetsTask = effTask !== undefined && nextTasks >= effTask;
          const meetsAction = nextActions >= effAction;
          const meetsLevel = def.levelThreshold !== undefined && currentLevel >= def.levelThreshold;
          const meetsDay = def.dayThreshold !== undefined && dayNumber >= def.dayThreshold;

          if (meetsTask || meetsAction || meetsLevel || meetsDay) {
            nextModules[def.slug] = {
              ...currentMod,
              unlocked: true,
              unlocked_at: now,
              unlocked_via: prev.powerMode === 'expedited' ? 'expedited' : 'milestone',
            };
            newlyUnlocked.push(def.slug);
          }
        }

        set({
          completedTasksCount: nextTasks,
          totalActionsCount: nextActions,
          modules: nextModules,
        });

        return newlyUnlocked;
      },

      unlockModule: (slug, via) => {
        const prev = get();
        const existing = prev.modules[slug];
        if (!existing || existing.unlocked) return false;
        set({
          modules: {
            ...prev.modules,
            [slug]: {
              ...existing,
              unlocked: true,
              unlocked_at: new Date().toISOString(),
              unlocked_via: via,
            },
          },
        });
        return true;
      },

      unlockAllDirect: () => {
        const prev = get();
        const now = new Date().toISOString();
        const nextModules = { ...prev.modules };
        const newlyUnlocked: ModuleSlug[] = [];

        for (const def of MODULE_STAGES) {
          if (!nextModules[def.slug]?.unlocked) {
            nextModules[def.slug] = {
              ...nextModules[def.slug],
              unlocked: true,
              unlocked_at: now,
              unlocked_via: 'direct',
            };
            newlyUnlocked.push(def.slug);
          }
        }

        set({ powerMode: 'direct', modules: nextModules });
        return newlyUnlocked;
      },

      setPowerMode: (mode, currentLevel = 1) => {
        if (mode === 'direct') {
          return get().unlockAllDirect();
        }
        set({ powerMode: mode });
        if (mode === 'expedited') {
          const prev = get();
          const now = new Date().toISOString();
          const nextModules = { ...prev.modules };
          const newlyUnlocked: ModuleSlug[] = [];
          const dayNumber = getDaysSinceFirstOpen(prev.firstOpenedDate);

          for (const def of MODULE_STAGES) {
            if (nextModules[def.slug]?.unlocked) continue;
            const effTask = getEffectiveTaskThreshold(def, 'expedited');
            const effAction = getEffectiveActionThreshold(def, 'expedited');
            if (
              (effTask !== undefined && prev.completedTasksCount >= effTask) ||
              prev.totalActionsCount >= effAction ||
              (def.levelThreshold && currentLevel >= def.levelThreshold) ||
              (def.dayThreshold && dayNumber >= def.dayThreshold)
            ) {
              nextModules[def.slug] = {
                ...nextModules[def.slug],
                unlocked: true,
                unlocked_at: now,
                unlocked_via: 'expedited',
              };
              newlyUnlocked.push(def.slug);
            }
          }
          if (newlyUnlocked.length) {
            set({ modules: nextModules });
          }
          return newlyUnlocked;
        }
        return [];
      },

      toggleTodayPowerUp: (val) =>
        set((state) => ({
          todayPowerUp: val !== undefined ? val : !state.todayPowerUp,
        })),

      setPowerUpHidden: (hidden) =>
        set((state) => ({
          powerUpHidden: hidden,
          todayPowerUp: hidden ? false : state.todayPowerUp,
        })),

      dismissSmartIntent: (slug) =>
        set((state) => ({
          dismissedSmartIntents: state.dismissedSmartIntents.includes(slug)
            ? state.dismissedSmartIntents
            : [...state.dismissedSmartIntents, slug],
        })),

      dismissBackupPrompt: () => set({ backupPromptDismissed: true }),

      setPowerModeRaw: (mode) => set({ powerMode: mode }),

      hydrateModules: (list, options) =>
        set((state) => {
          const base = options?.replace ? createInitialModules() : { ...state.modules };
          for (const item of list) {
            const def = MODULE_MAP[item.slug];
            if (!def) continue;
            const prevMod = options?.replace ? undefined : base[item.slug];
            base[item.slug] = {
              ...base[item.slug],
              ...item,
              unlocked: Boolean(item.unlocked || prevMod?.unlocked || def.stage === 0),
              unlocked_at: item.unlocked_at ?? prevMod?.unlocked_at ?? null,
              unlocked_via: item.unlocked_via ?? prevMod?.unlocked_via ?? null,
            };
          }
          return { modules: base };
        }),

      hydrateSettings: (settings) =>
        set((state) => ({
          todayPowerUp: settings.today_power_up ?? state.todayPowerUp,
          powerUpHidden: settings.power_up_hidden ?? state.powerUpHidden,
        })),

      reconcileCountsFromData: (completedTasks, totalActions) =>
        set((state) => ({
          completedTasksCount: Math.max(state.completedTasksCount, completedTasks),
          totalActionsCount: Math.max(state.totalActionsCount, totalActions),
        })),

      resetToDefaults: () =>
        set({
          modules: createInitialModules(),
          powerMode: 'normal',
          completedTasksCount: 0,
          totalActionsCount: 0,
          firstOpenedDate: getLocalIsoDate(),
          todayPowerUp: false,
          powerUpHidden: false,
          dismissedSmartIntents: [],
          backupPromptDismissed: false,
        }),
    }),
    {
      name: 'planape-progression-v2',
    },
  ),
);
