import { useState, type FormEvent } from 'react';
import { Bell, Calendar, Plus, Repeat, Sparkles, Star, X } from 'lucide-react';
import { addDays, format } from 'date-fns';
import toast from 'react-hot-toast';
import { useSmartTrigger } from '@/hooks/useSmartTrigger';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { cn } from '@/lib/cn';
import { getLocalIsoDate } from '@/lib/format';
import { syncModuleUnlock } from '@/lib/sync';
import { useProgressionStore } from '@/store/progressionStore';
import type { TaskPriority } from '@/types';
import { creditOfflineUnlockRewards } from './progressionActions';

export interface NewTaskDraft {
  title: string;
  due_at: string | null;
  reminder_at: string | null;
  is_recurring: boolean;
  recurrence_rule: string | null;
  priority: TaskPriority;
  is_top_focus: boolean;
}

interface QuickAddTaskBarProps {
  activeFocusCount: number;
  defaultDueDate?: string | null;
  onAddTask: (draft: NewTaskDraft) => Promise<void> | void;
}

const RECURRENCE_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
] as const;

const PRIORITY_OPTIONS: Array<{ value: TaskPriority; label: string; activeClass: string }> = [
  {
    value: 'normal',
    label: 'Normal',
    activeClass: 'border-border-strong bg-bg-secondary text-text-primary',
  },
  {
    value: 'important',
    label: 'Important',
    activeClass: 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  {
    value: 'urgent',
    label: 'Urgent',
    activeClass: 'border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
];

export function QuickAddTaskBar({
  activeFocusCount,
  defaultDueDate,
  onAddTask,
}: QuickAddTaskBarProps) {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const todayPowerUp = useProgressionStore((s) => s.todayPowerUp);
  const scheduleUnlocked = isUnlocked('schedule');

  const { match, analyze, acceptTrigger, dismissTrigger, clearMatch } = useSmartTrigger();
  const { onUnlock } = useSoundEffects();

  const [title, setTitle] = useState('');
  const [showScheduleControls, setShowScheduleControls] = useState(false);
  const [dueDate, setDueDate] = useState<string>('');
  const [reminderTime, setReminderTime] = useState<string>('');
  const [recurrenceRule, setRecurrenceRule] = useState<string>('');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [isTopFocus, setIsTopFocus] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const todayIso = getLocalIsoDate();
  const tomorrowIso = format(addDays(new Date(), 1), 'yyyy-MM-dd');

  const handleTitleChange = (nextVal: string) => {
    setTitle(nextVal);
    analyze(nextVal);
  };

  const handleAcceptSmartIntent = () => {
    const def = acceptTrigger();
    if (!def) return;
    onUnlock();
    creditOfflineUnlockRewards(def.slug);
    void syncModuleUnlock({ slug: def.slug, unlocked_via: 'smart_intent' });
    if (def.slug === 'schedule') {
      setShowScheduleControls(true);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean || submitting) return;

    setSubmitting(true);
    try {
      const effectiveDate = dueDate || (reminderTime ? defaultDueDate || todayIso : '');
      let dueAtIso: string | null = null;
      let reminderAtIso: string | null = null;

      if (effectiveDate) {
        const timePart = reminderTime || '09:00';
        const localDateObj = new Date(`${effectiveDate}T${timePart}:00`);
        if (!Number.isNaN(localDateObj.getTime())) {
          dueAtIso = localDateObj.toISOString();
          if (reminderTime) {
            reminderAtIso = localDateObj.toISOString();
          }
        }
      }

      await onAddTask({
        title: clean,
        due_at: dueAtIso,
        reminder_at: reminderAtIso,
        is_recurring: Boolean(recurrenceRule),
        recurrence_rule: recurrenceRule || null,
        priority: todayPowerUp ? priority : 'normal',
        is_top_focus: todayPowerUp ? isTopFocus && activeFocusCount < 3 : false,
      });

      setTitle('');
      setDueDate('');
      setReminderTime('');
      setRecurrenceRule('');
      setPriority('normal');
      setIsTopFocus(false);
      clearMatch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save task.');
    } finally {
      setSubmitting(false);
    }
  };

  const canStarMore = activeFocusCount < 3 || isTopFocus;

  return (
    <div className="space-y-2">
      <form
        onSubmit={handleSubmit}
        className="card-tactile p-2.5 sm:p-3 transition-shadow focus-within:ring-2 focus-within:ring-accent-primary/30"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder={
              scheduleUnlocked
                ? 'Add a task (e.g. Call Priya at 4pm, Pay electricity bill)...'
                : 'Add one thing to get done today...'
            }
            aria-label="Quick add task"
            maxLength={180}
            className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm sm:text-base font-medium text-text-primary placeholder:text-text-muted focus:outline-none"
          />

          {scheduleUnlocked && (
            <button
              type="button"
              onClick={() => setShowScheduleControls((prev) => !prev)}
              aria-label="Toggle date and reminder options"
              aria-expanded={showScheduleControls}
              className={cn(
                'rounded-xl border p-2 transition-colors',
                showScheduleControls || dueDate || reminderTime || recurrenceRule
                  ? 'border-accent-primary/40 bg-accent-primary/10 text-accent-primary'
                  : 'border-border bg-bg-secondary/60 text-text-secondary hover:text-text-primary',
              )}
              title="Due date, reminder & repeat"
            >
              <Calendar className="h-4 w-4" />
            </button>
          )}

          <button
            type="submit"
            disabled={!title.trim() || submitting}
            className="btn-tactile-primary shrink-0 px-4 py-2 text-xs sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </div>

        {/* Progressive Stage 2 Schedule & Power-Up Quick Chips */}
        {(scheduleUnlocked && showScheduleControls) || todayPowerUp ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5">
            {scheduleUnlocked && showScheduleControls && (
              <>
                <button
                  type="button"
                  onClick={() => setDueDate((d) => (d === todayIso ? '' : todayIso))}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
                    dueDate === todayIso
                      ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                      : 'border-border bg-bg-secondary/70 text-text-secondary hover:text-text-primary',
                  )}
                >
                  <Calendar className="h-3 w-3" />
                  <span>Today</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDueDate((d) => (d === tomorrowIso ? '' : tomorrowIso))}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
                    dueDate === tomorrowIso
                      ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                      : 'border-border bg-bg-secondary/70 text-text-secondary hover:text-text-primary',
                  )}
                >
                  <span>Tomorrow</span>
                </button>

                <label className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-secondary/70 px-2.5 py-1 text-[11px] font-bold text-text-secondary">
                  <span>Date</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    aria-label="Due date"
                    className="bg-transparent text-[11px] font-semibold text-text-primary focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-secondary/70 px-2.5 py-1 text-[11px] font-bold text-text-secondary">
                  <Bell className="h-3 w-3 text-indigo-500" />
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => {
                      setReminderTime(e.target.value);
                      if (!dueDate && e.target.value) setDueDate(todayIso);
                    }}
                    aria-label="Reminder time"
                    className="bg-transparent text-[11px] font-semibold text-text-primary focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-secondary/70 px-2.5 py-1 text-[11px] font-bold text-text-secondary">
                  <Repeat className="h-3 w-3 text-emerald-500" />
                  <select
                    value={recurrenceRule}
                    onChange={(e) => {
                      setRecurrenceRule(e.target.value);
                      if (!dueDate && e.target.value) setDueDate(todayIso);
                    }}
                    aria-label="Repeat schedule"
                    className="bg-transparent text-[11px] font-bold text-text-primary focus:outline-none"
                  >
                    <option value="">No repeat</option>
                    {RECURRENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {todayPowerUp && (
              <>
                <button
                  type="button"
                  disabled={!canStarMore}
                  onClick={() => setIsTopFocus((prev) => !prev)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-45',
                    isTopFocus
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      : 'border-border bg-bg-secondary/70 text-text-secondary hover:text-text-primary',
                  )}
                  title={
                    canStarMore
                      ? 'Pin to Top 3 Focus'
                      : 'Already 3 Top Focus tasks active'
                  }
                >
                  <Star className={cn('h-3 w-3', isTopFocus && 'fill-amber-400 text-amber-500')} />
                  <span>Focus</span>
                </button>

                <div className="inline-flex items-center gap-1" role="group" aria-label="Task priority">
                  {PRIORITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPriority(opt.value)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
                        priority === opt.value
                          ? opt.activeClass
                          : 'border-border bg-bg-card text-text-muted hover:text-text-primary',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : null}
      </form>

      {/* Subtle 1-tap Smart Intent Pill */}
      {match && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
          <button
            type="button"
            onClick={handleAcceptSmartIntent}
            className="flex min-w-0 flex-1 items-center gap-2 text-left font-bold text-emerald-700 dark:text-emerald-300 hover:opacity-90"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-500" />
            <span className="truncate">
              {match.title}{' '}
              <span className="underline decoration-emerald-500/60 underline-offset-2">
                {match.ctaLabel}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={dismissTrigger}
            aria-label="Dismiss suggestion"
            className="rounded-lg p-1 text-text-muted hover:bg-bg-card/70 hover:text-text-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
