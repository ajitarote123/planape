import { useState, type FormEvent, type MouseEvent } from 'react';
import { motion } from 'framer-motion';
import { Archive, Check, Moon, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { HabitItem } from '@/types';
import type { HabitStreakSummary } from './habitUtils';

interface HabitRowProps {
  habit: HabitItem;
  todayStatus: 'done' | 'rest' | null;
  streak: HabitStreakSummary;
  tier2Active: boolean;
  onCheckDone: (habit: HabitItem, event: MouseEvent<HTMLButtonElement>) => void;
  onLogRest: (habit: HabitItem, event: MouseEvent<HTMLButtonElement>) => void;
  onUpdate: (updated: HabitItem) => void;
  onArchive?: (uuid: string) => void;
  onDelete: (uuid: string) => void;
}

export function HabitRow({
  habit,
  todayStatus,
  streak,
  tier2Active,
  onCheckDone,
  onLogRest,
  onUpdate,
  onArchive,
  onDelete,
}: HabitRowProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(habit.name);
  const [draftIcon, setDraftIcon] = useState(habit.icon || '✨');
  const [draftTarget, setDraftTarget] = useState(habit.target_days_per_week ?? 7);

  const isDoneToday = todayStatus === 'done';
  const isRestToday = todayStatus === 'rest';
  const targetPerWeek = habit.target_days_per_week ?? 7;

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draftName.trim();
    if (!clean) return;
    onUpdate({
      ...habit,
      name: clean,
      icon: draftIcon.trim() || '✨',
      target_days_per_week: draftTarget,
    });
    setEditing(false);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      className={cn(
        'group card-tactile p-3.5 sm:p-4 transition-all',
        isDoneToday && 'border-emerald-500/40 bg-emerald-500/[0.06]',
        isRestToday && 'border-indigo-500/35 bg-indigo-500/[0.05]',
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Emoji + Name + Streak Flame */}
        <div className="flex min-w-0 flex-1 items-start sm:items-center gap-3">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl transition-transform',
              isDoneToday
                ? 'bg-emerald-500/20 scale-105'
                : isRestToday
                  ? 'bg-indigo-500/15'
                  : 'bg-bg-secondary',
            )}
            aria-hidden="true"
          >
            {habit.icon || '✨'}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-[15px] font-extrabold text-text-primary break-words leading-snug">
                {habit.name}
              </h3>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-extrabold num-tabular',
                  streak.currentStreak > 0
                    ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400'
                    : 'bg-bg-secondary text-text-muted',
                )}
                title={`Best streak: ${streak.longestStreak}d`}
              >
                <span>🔥</span>
                <span>{streak.currentStreak}d</span>
              </span>
            </div>

            {/* Tier 2 / Power-Up Weekly Target & 7-Day Dots */}
            {tier2Active && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1" aria-label="This week progress">
                  {streak.weekDots.map((dot) => (
                    <span
                      key={dot.dateIso}
                      title={`${dot.dateIso}: ${dot.status}`}
                      className={cn(
                        'flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold',
                        dot.status === 'done'
                          ? 'bg-emerald-500 text-white'
                          : dot.status === 'rest'
                            ? 'bg-indigo-500/25 text-indigo-600 dark:text-indigo-300'
                            : dot.isFuture
                              ? 'border border-border/60 text-text-muted/50'
                              : 'bg-bg-secondary text-text-muted',
                      )}
                    >
                      {dot.label}
                    </span>
                  ))}
                </div>
                <span className="font-mono text-[11px] font-bold text-text-muted num-tabular">
                  {streak.doneThisWeek}/{targetPerWeek} wk
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Actions (Rest Day + 1-Tap Check-In) */}
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {tier2Active && !isDoneToday && (
            <button
              type="button"
              onClick={(e) => onLogRest(habit, e)}
              aria-pressed={isRestToday}
              title="Log a planned Rest Day — keeps streak intact & protects Ape HP"
              className={cn(
                'inline-flex items-center gap-1 rounded-2xl border px-3 py-2 text-xs font-bold transition-all active:scale-95',
                isRestToday
                  ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                  : 'border-border bg-bg-secondary/70 text-text-secondary hover:border-indigo-400 hover:text-indigo-600',
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>{isRestToday ? 'Rested' : 'Rest Day'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => onCheckDone(habit, e)}
            aria-label={isDoneToday ? `${habit.name} done today` : `Check in ${habit.name}`}
            aria-pressed={isDoneToday}
            className={cn(
              'btn-tactile px-3.5 py-2 text-xs font-extrabold',
              isDoneToday
                ? 'bg-emerald-500 text-white shadow-[0_3px_0_#047857]'
                : 'btn-tactile-primary',
            )}
          >
            <Check className="h-4 w-4 stroke-[3]" />
            <span>{isDoneToday ? 'Done' : 'Check In'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftName(habit.name);
              setDraftIcon(habit.icon || '✨');
              setDraftTarget(habit.target_days_per_week ?? 7);
              setEditing((prev) => !prev);
            }}
            aria-label={`Edit "${habit.name}"`}
            className="rounded-xl p-2 text-text-muted hover:bg-bg-secondary hover:text-text-primary transition-all"
          >
            <Pencil className="h-4 w-4" />
          </button>

          {onArchive && (
            <button
              type="button"
              onClick={() => onArchive(habit.uuid)}
              aria-label={`Archive "${habit.name}"`}
              title="Archive habit"
              className="rounded-xl p-2 text-text-muted hover:bg-bg-secondary hover:text-indigo-500 transition-all"
            >
              <Archive className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onDelete(habit.uuid)}
            aria-label={`Delete "${habit.name}"`}
            className="rounded-xl p-2 text-text-muted hover:bg-rose-500/10 hover:text-rose-500 transition-all"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Inline Edit Drawer */}
      {editing && (
        <form
          onSubmit={handleSaveEdit}
          className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3"
        >
          <input
            type="text"
            value={draftIcon}
            onChange={(e) => setDraftIcon(e.target.value)}
            maxLength={4}
            aria-label="Edit habit emoji"
            className="w-12 rounded-xl border border-border bg-bg-secondary/60 px-2 py-2 text-center text-base font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
          />
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            aria-label="Edit habit name"
            className="min-w-0 flex-1 rounded-xl border border-border bg-bg-secondary/60 px-3 py-2 text-base sm:text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
          />

          {tier2Active && (
            <select
              value={draftTarget}
              onChange={(e) => setDraftTarget(Number(e.target.value))}
              aria-label="Weekly target days"
              className="rounded-xl border border-border bg-bg-secondary/60 px-2.5 py-1.5 text-xs font-bold text-text-primary focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  {d} days / wk
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-xl px-2.5 py-1.5 text-xs font-bold text-text-muted hover:bg-bg-secondary"
          >
            Cancel
          </button>
          <button type="submit" className="btn-tactile-primary px-3 py-1.5 text-xs">
            Save
          </button>
        </form>
      )}
    </motion.div>
  );
}
