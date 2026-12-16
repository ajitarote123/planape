import { useMemo, useState, type MouseEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence } from 'framer-motion';
import { ArrowRight, ArchiveRestore, Flame, Lock, Moon, Sparkles, Swords, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { ConfettiCanvas } from '@/components/celebrations/ConfettiCanvas';
import { ConsistencyHeatmap } from '@/components/habits/ConsistencyHeatmap';
import { HabitRow } from '@/components/habits/HabitRow';
import { calculateHabitStreaks } from '@/components/habits/habitUtils';
import { QuickAddHabitBar } from '@/components/habits/QuickAddHabitBar';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { executeGamifiedAction } from '@/components/today/progressionActions';
import {
  getEffectiveActionThreshold,
  getEffectiveTaskThreshold,
  MODULE_MAP,
} from '@/constants/modules';
import { ACTION_REWARDS } from '@/constants/rpg';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { getSanctumToken } from '@/lib/api';
import { cn } from '@/lib/cn';
import { safeRandomUuid } from '@/lib/crypto';
import { db, restoreHabitLocal, saveHabitLocal, saveHabitLogLocal } from '@/lib/db';
import { getLocalIsoDate } from '@/lib/format';
import { syncWithCloud } from '@/lib/sync';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import type { HabitItem, HabitLogItem } from '@/types';

export function HabitsPage() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const powerMode = useProgressionStore((s) => s.powerMode);
  const completedTasksCount = useProgressionStore((s) => s.completedTasksCount);
  const todayPowerUp = useProgressionStore((s) => s.todayPowerUp);
  const toggleTodayPowerUp = useProgressionStore((s) => s.toggleTodayPowerUp);
  const getNextUnlockProgress = useProgressionStore((s) => s.getNextUnlockProgress);

  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const level = useRpgStore((s) => s.level);
  const { onHabitCheck, onCoinEarn } = useSoundEffects();

  const habitsUnlocked = isUnlocked('habits');
  const scheduleUnlocked = isUnlocked('schedule');
  const rpgBattleUnlocked = isUnlocked('rpg_battle');
  const tier2Active = todayPowerUp || rpgBattleUnlocked;

  const todayIso = getLocalIsoDate(new Date(), true);

  const [confettiBurst, setConfettiBurst] = useState<{ key: number; active: boolean }>({
    key: 0,
    active: false,
  });
  const [recentHit, setRecentHit] = useState<{
    xp: number;
    coins: number;
    bossDamage: number;
  } | null>(null);

  const rawHabits = useLiveQuery(
    () => db.habits.filter((h) => !h.deleted_at && !h.archived_at).toArray(),
    [],
  );
  const removedHabitsCount = useLiveQuery(
    () => db.habits.filter((h) => Boolean(h.deleted_at || h.archived_at)).count(),
    [],
    0,
  );
  const rawLogs = useLiveQuery(() => db.habit_logs.toArray(), []);

  const habits = useMemo(
    () => [...(rawHabits ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [rawHabits],
  );
  const logs = useMemo(() => rawLogs ?? [], [rawLogs]);

  const logsByHabit = useMemo(() => {
    const map = new Map<string, HabitLogItem[]>();
    for (const log of logs) {
      const list = map.get(log.habit_uuid);
      if (list) {
        list.push(log);
      } else {
        map.set(log.habit_uuid, [log]);
      }
    }
    return map;
  }, [logs]);

  const habitSummaries = useMemo(() => {
    return habits.map((habit) => {
      const hLogs = logsByHabit.get(habit.uuid) ?? [];
      const todayLog = hLogs.find((l) => l.log_date === todayIso) ?? null;
      const streak = calculateHabitStreaks(hLogs, todayIso);
      return {
        habit,
        hLogs,
        todayLog,
        todayStatus: todayLog?.status ?? null,
        streak,
      };
    });
  }, [habits, logsByHabit, todayIso]);

  const doneOrRestToday = habitSummaries.filter((item) => item.todayStatus !== null).length;

  const handleAddHabit = async (draft: {
    name: string;
    icon: string;
    target_days_per_week: number;
  }) => {
    const now = new Date().toISOString();
    const newHabit: HabitItem = {
      uuid: safeRandomUuid(),
      name: draft.name,
      icon: draft.icon,
      target_days_per_week: draft.target_days_per_week,
      current_streak: 0,
      longest_streak: 0,
      archived_at: null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    };
    await saveHabitLocal(newHabit);
    toast.success(`Added "${draft.name}"`);
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const upsertTodayHabitLog = async (
    habit: HabitItem,
    status: 'done' | 'rest',
  ): Promise<void> => {
    const existingLogs = logsByHabit.get(habit.uuid) ?? [];
    const existingToday = existingLogs.find((l) => l.log_date === todayIso);
    const nowIso = new Date().toISOString();

    const savedLog: HabitLogItem = await saveHabitLogLocal({
      uuid: existingToday?.uuid ?? safeRandomUuid(),
      habit_uuid: habit.uuid,
      log_date: todayIso,
      status,
      completed_at: nowIso,
      updated_at: nowIso,
    });

    const updatedLogs = [
      ...existingLogs.filter((l) => l.log_date !== todayIso),
      savedLog,
    ];
    const summary = calculateHabitStreaks(updatedLogs, todayIso);
    const nextLongest = Math.max(habit.longest_streak ?? 0, summary.longestStreak);

    if (habit.current_streak !== summary.currentStreak || habit.longest_streak !== nextLongest) {
      await saveHabitLocal({
        ...habit,
        current_streak: summary.currentStreak,
        longest_streak: nextLongest,
      });
    }
  };

  const handleCheckDone = async (habit: HabitItem, event: MouseEvent<HTMLButtonElement>) => {
    const existingToday = (logsByHabit.get(habit.uuid) ?? []).find(
      (l) => l.log_date === todayIso,
    );
    if (existingToday?.status === 'done') {
      toast('Already checked in for today! 🔥');
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const coords = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };

    await upsertTodayHabitLog(habit, 'done');

    const actionRes = await executeGamifiedAction({
      eventType: 'habit_done',
      actionKind: 'habit',
      entityUuid: habit.uuid,
      coords,
      dedupeMode: 'once_per_day',
      logicalDate: todayIso,
    });

    onHabitCheck(actionRes.combo);
    setConfettiBurst((prev) => ({ key: prev.key + 1, active: true }));

    if (!actionRes.alreadyRewarded) {
      setRecentHit({
        xp: actionRes.xpAwarded,
        coins: actionRes.coinsAwarded,
        bossDamage: actionRes.bossDamage,
      });
      window.setTimeout(() => setRecentHit(null), 2400);
    }
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleLogRest = async (habit: HabitItem, event: MouseEvent<HTMLButtonElement>) => {
    const existingToday = (logsByHabit.get(habit.uuid) ?? []).find(
      (l) => l.log_date === todayIso,
    );
    if (existingToday?.status === 'rest') {
      toast('Rest day already logged — your streak & Ape HP are protected!');
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const coords = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };

    await upsertTodayHabitLog(habit, 'rest');

    const actionRes = await executeGamifiedAction({
      eventType: 'habit_rest',
      entityUuid: habit.uuid,
      coords,
      dedupeMode: 'once_per_day',
      logicalDate: todayIso,
    });

    onCoinEarn();
    if (!actionRes.alreadyRewarded) {
      const restRewards = ACTION_REWARDS.habit_rest;
      const hpPart = restRewards.hpHeal > 0 ? `, +${restRewards.hpHeal} HP` : '';
      toast.success(
        `Rest Day logged — streak & Ape HP protected! (+${restRewards.xp} XP, +${restRewards.energyGain} Energy${hpPart})`,
      );
    }
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleUpdateHabit = async (updated: HabitItem) => {
    await saveHabitLocal(updated);
    toast.success('Habit updated');
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const showUndoToast = (uuid: string, name: string, label: string) => {
    toast(
      (t) => (
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span>
            {label} &ldquo;{name}&rdquo;
          </span>
          <button
            type="button"
            onClick={() => {
              void restoreHabitLocal(uuid).then(() => {
                if (getSanctumToken()) void syncWithCloud();
              });
              toast.dismiss(t.id);
              toast.success(`Restored "${name}"`);
            }}
            className="font-extrabold text-emerald-600 dark:text-emerald-400 underline"
          >
            Undo
          </button>
        </div>
      ),
      { duration: 5000 },
    );
  };

  const handleArchiveHabit = async (uuid: string) => {
    const target = habits.find((h) => h.uuid === uuid);
    if (!target) return;
    await saveHabitLocal({
      ...target,
      archived_at: new Date().toISOString(),
    });
    showUndoToast(uuid, target.name, 'Archived');
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleDeleteHabit = async (uuid: string) => {
    const target = habits.find((h) => h.uuid === uuid);
    if (!target) return;
    await saveHabitLocal({
      ...target,
      deleted_at: new Date().toISOString(),
    });
    showUndoToast(uuid, target.name, 'Removed');
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  // Friendly Locked State if navigated directly before Stage 1 unlocks
  if (!habitsUnlocked) {
    const habitsDef = MODULE_MAP.habits;
    const needed = getEffectiveTaskThreshold(habitsDef, powerMode) ?? 2;
    const progressPct = Math.min(100, Math.round((completedTasksCount / Math.max(1, needed)) * 100));

    return (
      <div className="mx-auto max-w-lg py-6">
        <div className="card-tactile p-6 text-center space-y-4">
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-bg-secondary px-3 py-1 text-xs font-extrabold text-text-secondary">
            <Lock className="h-3.5 w-3.5 text-emerald-500" />
            <span>Stage 1 Unlock</span>
          </div>

          <div className="flex justify-center">
            <PlanApeMascot mood="focus" outfit={activeOutfit} size="lg" />
          </div>

          <div>
            <h1 className="text-xl font-extrabold text-text-primary">Daily Habits Unlocks Soon</h1>
            <p className="mt-1 text-sm text-text-secondary">
              Complete {needed} tasks on Today (or type a routine like &ldquo;gym daily&rdquo;) to
              unlock Habits + <span className="font-mono font-bold">+{habitsDef.rewardCoins}🪙</span>!
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-secondary">
              <div
                className="h-full rounded-full bg-accent-primary transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="font-mono text-xs font-bold text-text-muted num-tabular">
              {Math.min(completedTasksCount, needed)} / {needed} tasks finished
            </p>
          </div>

          <Link to="/" className="btn-tactile-primary inline-flex w-full justify-center">
            <span>Go to Today</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const nextUnlock = getNextUnlockProgress(level);

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <ConfettiCanvas
        key={confettiBurst.key}
        active={confettiBurst.active}
        particleCount={48}
        durationMs={1250}
        onComplete={() => setConfettiBurst((prev) => ({ ...prev, active: false }))}
      />

      {/* Habits Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text-primary">
            Daily Habits
          </h1>
          <p className="mt-0.5 text-xs font-medium text-text-muted">
            {habits.length === 0
              ? 'Start with 1 easy daily anchor you can win every day.'
              : `${doneOrRestToday} of ${habits.length} checked in today`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {recentHit && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-300 num-tabular animate-bounce">
              <Swords className="h-3.5 w-3.5" />
              <span>
                +{recentHit.xp} XP · +{recentHit.coins}🪙
                {recentHit.bossDamage > 0 ? ` · -${recentHit.bossDamage} Boss` : ''}
              </span>
            </div>
          )}

          {(scheduleUnlocked || todayPowerUp) && !rpgBattleUnlocked && (
            <button
              type="button"
              onClick={() => toggleTodayPowerUp()}
              aria-pressed={todayPowerUp}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors',
                todayPowerUp
                  ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                  : 'border-border bg-bg-card text-text-secondary hover:text-text-primary',
              )}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{todayPowerUp ? 'Rest & Targets ON' : 'Rest & Targets'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Add Habit */}
      <QuickAddHabitBar
        habitsCount={habits.length}
        tier2Active={tier2Active}
        onAddHabit={handleAddHabit}
      />

      {/* Habits List */}
      <section aria-label="Daily habits checklist" className="space-y-2.5">
        {habitSummaries.length === 0 ? (
          <div className="card-tactile flex flex-col items-center justify-center px-6 py-8 text-center">
            <PlanApeMascot mood="happy" outfit={activeOutfit} size="md" />
            <p className="mt-3 text-sm font-extrabold text-text-primary">
              No habits yet — keep it tiny!
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Pick one starter habit above or type your own to ignite your first streak flame.
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            <div className="space-y-2.5">
              {habitSummaries.map(({ habit, todayStatus, streak }) => (
                <HabitRow
                  key={habit.uuid}
                  habit={habit}
                  todayStatus={todayStatus}
                  streak={streak}
                  tier2Active={tier2Active}
                  onCheckDone={handleCheckDone}
                  onLogRest={handleLogRest}
                  onUpdate={handleUpdateHabit}
                  onArchive={handleArchiveHabit}
                  onDelete={handleDeleteHabit}
                />
              ))}
            </div>
          </AnimatePresence>
        )}
      </section>

      {/* Tier 2 Rest-Day Explanation Tip when active */}
      {tier2Active && habits.length > 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 px-3.5 py-2 text-[11px] font-medium text-text-secondary">
          <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span>
            Need recovery? Tap <strong>Rest Day</strong> to protect your streak &amp; Ape HP without
            breaking momentum.
          </span>
        </div>
      )}

      {/* Stage 3 Tier 2: 12-Week (84-Day) Consistency Heatmap Grid */}
      {rpgBattleUnlocked ? (
        <ConsistencyHeatmap habits={habits} logs={logs} todayIso={todayIso} />
      ) : (
        <div className="card-tactile flex items-center justify-between gap-3 border-dashed px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 text-text-secondary">
            <Flame className="h-4 w-4 shrink-0 text-orange-500" />
            <span>
              <strong>12-Week Consistency Grid &amp; Boss Raids</strong> unlock at Stage 3 (
              {getEffectiveActionThreshold(MODULE_MAP.rpg_battle, powerMode)} actions or Level{' '}
              {MODULE_MAP.rpg_battle.levelThreshold ?? 4}).
            </span>
          </div>
          {nextUnlock.module && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-bg-secondary px-2.5 py-1 font-mono text-[11px] font-bold text-text-primary num-tabular">
              <Sparkles className="h-3 w-3 text-emerald-500" />
              {nextUnlock.current}/{nextUnlock.target}
            </span>
          )}
        </div>
      )}

      {removedHabitsCount > 0 && (
        <div className="flex justify-center pt-1">
          <Link
            to="/settings?tab=data"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-card px-3.5 py-1.5 text-sm font-bold text-text-secondary hover:text-text-primary transition-colors"
          >
            <ArchiveRestore className="h-4 w-4 text-indigo-500" />
            <span>Archived / Removed Habits ({removedHabitsCount})</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export default HabitsPage;
