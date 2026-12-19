import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, Reorder } from 'framer-motion';
import {
  ArchiveRestore,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Flame,
  HeartCrack,
  LogIn,
  Sparkles,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { PwaInstallBanner } from '@/components/common/PwaInstallBanner';
import { ConfettiCanvas } from '@/components/celebrations/ConfettiCanvas';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { BackupNudgeBanner } from '@/components/today/BackupNudgeBanner';
import { FcmOptInBanner } from '@/components/today/FcmOptInBanner';
import { PowerUpFab } from '@/components/today/PowerUpFab';
import { executeGamifiedAction } from '@/components/today/progressionActions';
import { QuickAddTaskBar, type NewTaskDraft } from '@/components/today/QuickAddTaskBar';
import {
  ScheduleWeekStrip,
  type ScheduleFilter,
} from '@/components/today/ScheduleWeekStrip';
import { ReorderableTaskItem, TaskRow } from '@/components/today/TaskRow';
import { TopFocusSpotlight } from '@/components/today/TopFocusSpotlight';
import {
  buildNextRecurringTask,
  getDateWorkSummary,
  getTaskCompletedIsoDay,
  getTaskDueIsoDay,
  isTaskOverdue,
} from '@/components/today/taskUtils';
import { getEffectiveTaskThreshold, MODULE_MAP } from '@/constants/modules';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { getSanctumToken } from '@/lib/api';
import { syncAppBadgeCount } from '@/lib/appIcon';
import { safeRandomUuid } from '@/lib/crypto';
import {
  db,
  restoreTaskLocal,
  saveTaskLocal,
  seedDayOneStarterTasksIfFresh,
  softDeleteTaskLocal,
} from '@/lib/db';
import { getLocalIsoDate } from '@/lib/format';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useGuideStore } from '@/store/guideStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import type { TaskItem } from '@/types';

export function TodayPage() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const powerMode = useProgressionStore((s) => s.powerMode);
  const todayPowerUp = useProgressionStore((s) => s.todayPowerUp);
  const backupPromptDismissed = useProgressionStore((s) => s.backupPromptDismissed);
  const scheduleUnlocked = isUnlocked('schedule');
  const habitsUnlocked = isUnlocked('habits');

  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const hasSeenGuide = useGuideStore((s) => s.hasSeenGuide);
  const day1HintDismissed = useGuideStore((s) => s.day1HintDismissed);
  const openGuide = useGuideStore((s) => s.openGuide);
  const dismissDay1Hint = useGuideStore((s) => s.dismissDay1Hint);

  const comboCount = useRpgStore((s) => s.comboCount);
  const isExhausted = useRpgStore((s) => s.isExhausted);
  const exhaustedRecoveryCount = useRpgStore((s) => s.exhaustedRecoveryCount);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const { onTaskComplete } = useSoundEffects();

  const todayIso = getLocalIsoDate();
  const [filter, setFilter] = useState<ScheduleFilter>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [showDateBar, setShowDateBar] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [confettiBurst, setConfettiBurst] = useState<{ key: number; active: boolean }>({
    key: 0,
    active: false,
  });
  const [comboToast, setComboToast] = useState<{ combo: number; xp: number; coins: number } | null>(
    null,
  );
  const [dragOrderIds, setDragOrderIds] = useState<string[] | null>(null);

  useEffect(() => {
    void seedDayOneStarterTasksIfFresh();
  }, []);

  useEffect(() => {
    if (!comboToast) return;
    const timer = window.setTimeout(() => setComboToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [comboToast]);

  const rawTasks = useLiveQuery(
    () => db.tasks.filter((t) => !t.deleted_at).toArray(),
    [],
  );
  const deletedTasksCount = useLiveQuery(
    () => db.tasks.filter((t) => Boolean(t.deleted_at)).count(),
    [],
    0,
  );
  const allTasks = useMemo(() => rawTasks ?? [], [rawTasks]);

  const sortedTasks = useMemo(() => {
    return [...allTasks].sort((a, b) => {
      const slotDiff = (a.start_time ?? '99:99').localeCompare(b.start_time ?? '99:99');
      const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      if (slotDiff !== 0) return slotDiff;
      return a.created_at.localeCompare(b.created_at);
    });
  }, [allTasks]);

  const overdueTasks = useMemo(
    () => sortedTasks.filter((t) => isTaskOverdue(t, todayIso)),
    [sortedTasks, todayIso],
  );

  const upcomingTasks = useMemo(
    () =>
      sortedTasks.filter((t) => {
        if (t.status === 'done' || !t.due_at) return false;
        const dueDay = getTaskDueIsoDay(t);
        return Boolean(dueDay && dueDay > todayIso);
      }),
    [sortedTasks, todayIso],
  );

  const activeFocusTasks = useMemo(
    () => sortedTasks.filter((t) => t.status === 'todo' && Boolean(t.is_top_focus)),
    [sortedTasks],
  );

  const completedFocusToday = useMemo(
    () =>
      sortedTasks.filter(
        (t) => t.status === 'done' && Boolean(t.is_top_focus) && getTaskCompletedIsoDay(t) === todayIso,
      ).length,
    [sortedTasks, todayIso],
  );

  const filteredTodoTasks = useMemo(() => {
    const todos = sortedTasks.filter((t) => t.status === 'todo');

    if (filter === 'overdue') {
      return todos.filter((t) => isTaskOverdue(t, todayIso));
    }
    if (filter === 'upcoming') {
      return todos.filter((t) => {
        const dueDay = getTaskDueIsoDay(t);
        return Boolean(dueDay && dueDay > todayIso);
      });
    }
    if (filter === 'day') {
      return todos.filter((t) => getTaskDueIsoDay(t) === selectedDate);
    }
    if (filter === 'all') {
      return todos;
    }

    // Default 'today': unscheduled tasks + due today + overdue tasks so nothing slips silently
    return todos.filter((t) => {
      const dueDay = getTaskDueIsoDay(t);
      return !dueDay || dueDay <= todayIso;
    });
  }, [sortedTasks, filter, selectedDate, todayIso]);

  const orderedTodoTasks = useMemo(() => {
    if (!dragOrderIds || !todayPowerUp) return filteredTodoTasks;
    const byId = new Map(filteredTodoTasks.map((t) => [t.uuid, t]));
    const ordered: TaskItem[] = [];
    for (const id of dragOrderIds) {
      const found = byId.get(id);
      if (found) {
        ordered.push(found);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      ordered.push(remaining);
    }
    return ordered;
  }, [filteredTodoTasks, dragOrderIds, todayPowerUp]);

  const activeDateIso = filter === 'day' ? selectedDate : todayIso;

  const completedTasks = useMemo(() => {
    const done = sortedTasks.filter((t) => t.status === 'done');
    if (filter === 'day') {
      return done
        .filter(
          (t) =>
            getTaskCompletedIsoDay(t) === selectedDate ||
            (!t.completed_at && getTaskDueIsoDay(t) === selectedDate),
        )
        .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
    }
    if (filter === 'today') {
      return done
        .filter((t) => getTaskCompletedIsoDay(t) === todayIso)
        .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
    }
    return done.sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
  }, [sortedTasks, filter, selectedDate, todayIso]);

  const dateSummary = useMemo(
    () => getDateWorkSummary(sortedTasks, activeDateIso, todayIso),
    [sortedTasks, activeDateIso, todayIso],
  );

  useEffect(() => {
    const remainingToday = sortedTasks.filter(
      (t) => t.status === 'todo' && (!getTaskDueIsoDay(t) || (getTaskDueIsoDay(t) ?? '') <= todayIso),
    ).length;
    syncAppBadgeCount(remainingToday);
  }, [sortedTasks, todayIso]);

  const handleAddTask = async (draft: NewTaskDraft) => {
    const now = new Date().toISOString();
    const maxOrder = allTasks.reduce((max, t) => Math.max(max, t.sort_order ?? 0), 0);
    const newTask: TaskItem = {
      uuid: safeRandomUuid(),
      title: draft.title,
      status: 'todo',
      priority: draft.priority,
      is_top_focus: draft.is_top_focus,
      subtasks: [],
      due_at: draft.due_at,
      start_time: draft.start_time,
      end_time: draft.end_time,
      reminder_at: draft.reminder_at,
      reminder_label: null,
      is_recurring: draft.is_recurring,
      recurrence_rule: draft.recurrence_rule,
      sort_order: maxOrder + 1,
      completed_at: null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
    };

    await saveTaskLocal(newTask);
    if (draft.due_at) {
      const dueDay = getTaskDueIsoDay(newTask);
      if (dueDay && dueDay > todayIso && filter === 'today') {
        toast.success(`Scheduled for ${format(new Date(draft.due_at), 'd MMM')}`);
      }
    }
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleToggleDone = async (task: TaskItem, event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const coords = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };

    if (task.status === 'done') {
      await saveTaskLocal({
        ...task,
        status: 'todo',
        completed_at: null,
      });
      if (getSanctumToken()) {
        void syncWithCloud();
      }
      return;
    }

    const nowIso = new Date().toISOString();
    await saveTaskLocal({
      ...task,
      status: 'done',
      completed_at: nowIso,
    });

    if (task.is_recurring && task.recurrence_rule) {
      const nextOccurrence = buildNextRecurringTask(task);
      if (nextOccurrence) {
        await saveTaskLocal(nextOccurrence);
        toast.success('Recurring task scheduled for next cycle!');
      }
    }

    const actionRes = await executeGamifiedAction({
      eventType: 'task_complete',
      actionKind: 'task',
      entityUuid: task.uuid,
      coords,
      dedupeMode: 'once_ever',
    });

    onTaskComplete(actionRes.combo);
    setConfettiBurst((prev) => ({ key: prev.key + 1, active: true }));

    if (!actionRes.alreadyRewarded && (actionRes.xpAwarded > 0 || actionRes.coinsAwarded > 0)) {
      setComboToast({
        combo: actionRes.combo,
        xp: actionRes.xpAwarded,
        coins: actionRes.coinsAwarded,
      });
    }
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleDeleteTask = async (uuid: string) => {
    const target = allTasks.find((t) => t.uuid === uuid);
    await softDeleteTaskLocal(uuid);
    toast(
      (t) => (
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span>Removed task</span>
          <button
            type="button"
            onClick={() => {
              void restoreTaskLocal(uuid).then(() => {
                if (getSanctumToken()) void syncWithCloud();
              });
              toast.dismiss(t.id);
              toast.success(target ? `Restored "${target.title}"` : 'Restored task');
            }}
            className="font-extrabold text-emerald-600 dark:text-emerald-400 underline"
          >
            Undo
          </button>
        </div>
      ),
      { duration: 5000 },
    );
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleUpdateTask = async (updated: TaskItem) => {
    await saveTaskLocal(updated);
    toast.success('Task updated');
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleToggleTopFocus = async (task: TaskItem) => {
    const nextVal = !task.is_top_focus;
    if (nextVal && activeFocusTasks.length >= 3) {
      toast('Max 3 Top Focus tasks at once — finish or unstar one first!');
      return;
    }
    await saveTaskLocal({
      ...task,
      is_top_focus: nextVal,
    });
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleToggleSubtask = async (task: TaskItem, subtaskId: string) => {
    const nextSubtasks = (task.subtasks ?? []).map((st) =>
      st.id === subtaskId ? { ...st, done: !st.done } : st,
    );
    const toggledStep = nextSubtasks.find((s) => s.id === subtaskId);
    if (toggledStep?.done) {
      onTaskComplete(1);
    }
    await saveTaskLocal({
      ...task,
      subtasks: nextSubtasks,
    });
    if (getSanctumToken()) {
      void syncWithCloud();
    }
  };

  const handleReorder = (nextOrder: TaskItem[]) => {
    setDragOrderIds(nextOrder.map((t) => t.uuid));
  };

  const handleDragEnd = async () => {
    if (!dragOrderIds) return;
    const byId = new Map(filteredTodoTasks.map((t) => [t.uuid, t]));
    const updates: Array<Promise<TaskItem>> = [];
    dragOrderIds.forEach((uuid, idx) => {
      const task = byId.get(uuid);
      const nextSort = idx + 1;
      if (task && task.sort_order !== nextSort) {
        updates.push(saveTaskLocal({ ...task, sort_order: nextSort }));
      }
    });
    setDragOrderIds(null);
    if (updates.length > 0) {
      await Promise.all(updates);
      if (getSanctumToken()) {
        void syncWithCloud();
      }
    }
  };

  const handleSelectFilter = (nextFilter: ScheduleFilter, dateIso?: string) => {
    setFilter(nextFilter);
    if (dateIso) setSelectedDate(dateIso);
  };

  const dateHeading = format(new Date(`${activeDateIso}T12:00:00`), 'EEE, d MMM');
  const backupNudgeVisible = habitsUnlocked && !isCloudBacked && !backupPromptDismissed;
  const dateStripVisible = scheduleUnlocked || showDateBar || filter !== 'today';

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-16">
      <ConfettiCanvas
        key={confettiBurst.key}
        active={confettiBurst.active}
        particleCount={48}
        durationMs={1250}
        onComplete={() => setConfettiBurst((prev) => ({ ...prev, active: false }))}
      />

      {/* Crisp Today Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-text-primary">
              {filter === 'day' && selectedDate !== todayIso ? dateHeading : 'Today'}
            </h1>
            <button
              type="button"
              onClick={() => setShowDateBar((v) => !v)}
              aria-expanded={dateStripVisible}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-secondary px-3 py-1 text-xs font-bold text-text-secondary hover:text-text-primary transition-colors"
            >
              <CalendarDays className="h-3.5 w-3.5 text-accent-primary" />
              <span>{filter === 'day' && selectedDate !== todayIso ? 'Change Date' : dateHeading}</span>
            </button>
          </div>
          <p className="mt-1 text-sm font-medium text-text-secondary">
            {dateSummary.totalCount === 0
              ? 'One calm win at a time.'
              : `${dateSummary.completedCount} of ${dateSummary.totalCount} done (${dateSummary.percent}%)`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {comboToast ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-700 dark:text-amber-300 animate-bounce">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              <span className="font-mono num-tabular">
                {comboToast.combo >= 2 ? `${comboToast.combo}x Combo · ` : ''}+{comboToast.xp} XP
                {comboToast.coins > 0 ? ` · +${comboToast.coins}🪙` : ''}
              </span>
            </div>
          ) : comboCount >= 2 ? (
            <div className="pill-stat font-mono text-xs text-orange-600 dark:text-orange-400">
              <Flame className="h-3.5 w-3.5" />
              <span>{comboCount}x</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Daily Progress % Bar (visible whenever tasks exist on selected day) */}
      {(filter === 'today' || filter === 'day') && dateSummary.totalCount > 0 && (
        <div className="rounded-2xl border border-border bg-bg-card px-3.5 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-text-secondary">
            <span>
              {filter === 'day' && selectedDate !== todayIso
                ? `Work done on ${dateHeading}`
                : "Today's completion"}
            </span>
            <span className="font-mono font-extrabold text-accent-primary num-tabular">
              {dateSummary.completedCount}/{dateSummary.totalCount} ({dateSummary.percent}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-bg-secondary">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${dateSummary.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Exhausted Ape Recovery Strip */}
      {isExhausted && (
        <div className="card-tactile flex items-center gap-3 border-rose-500/40 bg-rose-500/10 px-4 py-3">
          <HeartCrack className="h-5 w-5 shrink-0 text-rose-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
              Your PlanApe is Exhausted (0 HP)
            </p>
            <p className="text-sm text-text-secondary">
              Check off {Math.max(1, 2 - exhaustedRecoveryCount)} more task or habit to bounce back
              above 25 HP!
            </p>
          </div>
        </div>
      )}

      {/* Non-obstructive Day-1 Welcome / Tour / Returning User Strip */}
      {!habitsUnlocked && !hasSeenGuide && !day1HintDismissed && (
        <div className="card-tactile relative border-accent-primary/30 bg-accent-primary/[0.06] px-3.5 py-3">
          <button
            type="button"
            onClick={dismissDay1Hint}
            aria-label="Dismiss welcome tip"
            className="absolute right-2 top-2 rounded-xl p-1.5 text-text-muted hover:bg-bg-card"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex flex-wrap items-center justify-between gap-2.5 pr-7">
            <div className="flex items-center gap-2.5">
              <Compass className="h-5 w-5 shrink-0 text-accent-primary" />
              <p className="text-sm font-bold text-text-primary">
                New here? Take a quick 30-second visual tour.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openGuide(0)}
                className="btn-tactile-primary px-3.5 py-1.5 text-xs"
              >
                Quick Tour
              </button>
              {!isCloudBacked && (
                <Link
                  to="/login"
                  className="btn-tactile-secondary px-3 py-1.5 text-xs"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Returning User</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Show at most ONE nudge banner at a time on mobile */}
      {backupNudgeVisible ? <BackupNudgeBanner /> : <FcmOptInBanner />}
      {!backupNudgeVisible && <PwaInstallBanner />}

      {/* 1-Tap Quick Add + Date / Time Slot Picker + Smart Intent */}
      <QuickAddTaskBar
        activeFocusCount={activeFocusTasks.length}
        defaultDueDate={filter === 'day' ? selectedDate : todayIso}
        onAddTask={handleAddTask}
      />

      {/* Schedule Filter, Date Jump & 7-Day History/Upcoming Strip */}
      {dateStripVisible && (
        <ScheduleWeekStrip
          tasks={allTasks}
          activeFilter={filter}
          selectedDate={selectedDate}
          overdueCount={overdueTasks.length}
          upcomingCount={upcomingTasks.length}
          onSelectFilter={handleSelectFilter}
        />
      )}

      {/* Everyday Power-Up Top 3 Focus Banner */}
      {todayPowerUp && (
        <TopFocusSpotlight
          activeFocusCount={activeFocusTasks.length}
          completedFocusCount={completedFocusToday}
        />
      )}

      {/* Active To-Do List */}
      <section aria-label="Tasks to complete" className="space-y-2.5">
        {orderedTodoTasks.length === 0 ? (
          <div className="card-tactile flex flex-col items-center justify-center px-6 py-8 text-center">
            <PlanApeMascot
              mood={completedTasks.length > 0 ? 'cheering' : 'happy'}
              outfit={activeOutfit}
              size="md"
            />
            <p className="mt-3 text-base font-extrabold text-text-primary">
              {filter === 'overdue'
                ? 'Zero overdue tasks — all caught up!'
                : filter === 'upcoming'
                  ? 'Nothing scheduled later yet.'
                  : filter === 'day'
                    ? `No pending tasks for ${dateHeading}`
                    : completedTasks.length > 0
                      ? 'All clear for today! Amazing focus.'
                      : 'Ready for your first win today'}
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              {completedTasks.length > 0
                ? 'Enjoy your momentum or drop one more quick task above.'
                : 'Type one small thing above and tap + Add.'}
            </p>
          </div>
        ) : todayPowerUp ? (
          <Reorder.Group
            axis="y"
            values={orderedTodoTasks}
            onReorder={handleReorder}
            className="space-y-2"
          >
            {orderedTodoTasks.map((task) => (
              <ReorderableTaskItem
                key={task.uuid}
                task={task}
                scheduleUnlocked={scheduleUnlocked}
                powerUpActive={todayPowerUp}
                canAddFocus={activeFocusTasks.length < 3}
                onToggleDone={handleToggleDone}
                onDelete={handleDeleteTask}
                onUpdate={handleUpdateTask}
                onToggleTopFocus={handleToggleTopFocus}
                onToggleSubtask={handleToggleSubtask}
                onDragEnd={() => void handleDragEnd()}
              />
            ))}
          </Reorder.Group>
        ) : (
          <AnimatePresence initial={false}>
            <div className="space-y-2">
              {orderedTodoTasks.map((task) => (
                <TaskRow
                  key={task.uuid}
                  task={task}
                  scheduleUnlocked={scheduleUnlocked}
                  powerUpActive={false}
                  canAddFocus={false}
                  onToggleDone={handleToggleDone}
                  onDelete={handleDeleteTask}
                  onUpdate={handleUpdateTask}
                  onToggleTopFocus={handleToggleTopFocus}
                  onToggleSubtask={handleToggleSubtask}
                />
              ))}
            </div>
          </AnimatePresence>
        )}
      </section>

      {/* Completed Tasks Section (scoped to selected date when viewing Today or a specific day) */}
      {completedTasks.length > 0 && (
        <section aria-label="Completed tasks" className="pt-2">
          <button
            type="button"
            onClick={() => setShowCompleted((prev) => !prev)}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-text-muted hover:text-text-primary transition-colors"
          >
            {showCompleted ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span>
              Completed {filter === 'day' ? `on ${dateHeading}` : filter === 'today' ? 'Today' : ''} ({completedTasks.length})
            </span>
          </button>

          {showCompleted && (
            <div className="space-y-2">
              {completedTasks.map((task) => (
                <TaskRow
                  key={task.uuid}
                  task={task}
                  scheduleUnlocked={scheduleUnlocked}
                  powerUpActive={todayPowerUp}
                  canAddFocus={false}
                  onToggleDone={handleToggleDone}
                  onDelete={handleDeleteTask}
                  onUpdate={handleUpdateTask}
                  onToggleTopFocus={handleToggleTopFocus}
                  onToggleSubtask={handleToggleSubtask}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Subtle Day-1 Footer Links */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-center">
        {!habitsUnlocked && (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-muted">
            <Sparkles className="h-4 w-4 text-emerald-500" />
            <span>
              Finish {getEffectiveTaskThreshold(MODULE_MAP.habits, powerMode) ?? 2} tasks to unlock
              Habits &amp; +{MODULE_MAP.habits.rewardCoins}🪙
            </span>
          </span>
        )}

        {deletedTasksCount > 0 && (
          <Link
            to="/settings?tab=data"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-card px-3.5 py-1.5 text-sm font-bold text-text-secondary hover:text-text-primary transition-colors"
          >
            <ArchiveRestore className="h-4 w-4 text-indigo-500" />
            <span>Removed Tasks ({deletedTasksCount})</span>
          </Link>
        )}
      </div>

      {/* Prominent Floating Hideable Power-Up Button */}
      <PowerUpFab />
    </div>
  );
}

export default TodayPage;
