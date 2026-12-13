import { useMemo, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { CalendarRange, Flame, Moon, Trophy } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { HabitItem, HabitLogItem } from '@/types';
import { build84DayHeatmapColumns, calculateHabitStreaks, type HeatmapCell } from './habitUtils';

interface ConsistencyHeatmapProps {
  habits: HabitItem[];
  logs: HabitLogItem[];
  todayIso: string;
}

function getCellColorClass(cell: HeatmapCell): string {
  if (cell.isPadding || cell.isFuture) return 'bg-transparent border-transparent';
  if (cell.isRestOnly) return 'bg-indigo-400/50 dark:bg-indigo-500/45 border-indigo-400/40';
  if (cell.ratio <= 0) return 'bg-bg-secondary border-border/70';
  if (cell.ratio < 0.45) return 'bg-emerald-300/75 dark:bg-emerald-800/70 border-emerald-400/40';
  if (cell.ratio < 0.85) return 'bg-emerald-400 dark:bg-emerald-600 border-emerald-500/50';
  return 'bg-emerald-500 dark:bg-emerald-400 border-emerald-600/50';
}

export function ConsistencyHeatmap({ habits, logs, todayIso }: ConsistencyHeatmapProps) {
  const [selectedHabit, setSelectedHabit] = useState<string | 'all'>('all');
  const [activeCell, setActiveCell] = useState<HeatmapCell | null>(null);

  const columns = useMemo(
    () => build84DayHeatmapColumns(habits, logs, selectedHabit, todayIso),
    [habits, logs, selectedHabit, todayIso],
  );

  const perHabitSummaries = useMemo(() => {
    const start84Iso = format(addDays(parseISO(`${todayIso}T12:00:00`), -83), 'yyyy-MM-dd');

    return habits.map((habit) => {
      const hLogs = logs.filter((l) => l.habit_uuid === habit.uuid);
      const streak = calculateHabitStreaks(hLogs, todayIso);
      const windowLogs = hLogs.filter((l) => l.log_date >= start84Iso && l.log_date <= todayIso);
      const done84 = windowLogs.filter((l) => l.status === 'done').length;
      const rest84 = windowLogs.filter((l) => l.status === 'rest').length;
      const rate84 = Math.min(100, Math.round((done84 / Math.max(1, 84 - rest84)) * 100));

      return {
        habit,
        currentStreak: streak.currentStreak,
        longestStreak: Math.max(habit.longest_streak ?? 0, streak.longestStreak),
        done84,
        rest84,
        rate84,
      };
    });
  }, [habits, logs, todayIso]);

  return (
    <section aria-label="12-Week Consistency Grid" className="card-tactile p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-accent-primary" />
          <h2 className="text-sm font-extrabold text-text-primary">
            12-Week Consistency Grid (84 Days)
          </h2>
        </div>

        {/* Habit Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedHabit('all')}
            className={cn(
              'rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors',
              selectedHabit === 'all'
                ? 'border-accent-primary bg-accent-primary text-white'
                : 'border-border bg-bg-secondary text-text-secondary hover:text-text-primary',
            )}
          >
            All Habits
          </button>
          {habits.map((h) => (
            <button
              key={h.uuid}
              type="button"
              onClick={() => setSelectedHabit(h.uuid)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors',
                selectedHabit === h.uuid
                  ? 'border-accent-primary bg-accent-primary text-white'
                  : 'border-border bg-bg-secondary text-text-secondary hover:text-text-primary',
              )}
            >
              <span>{h.icon || '✨'}</span>
              <span className="max-w-[90px] truncate">{h.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* GitHub-Style 12-Week Matrix */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-start gap-2">
          {/* Weekday Labels */}
          <div className="grid grid-rows-7 gap-1 pt-0.5 text-[10px] font-bold text-text-muted">
            <span className="h-3.5 leading-[14px]">Mon</span>
            <span className="h-3.5" aria-hidden="true" />
            <span className="h-3.5 leading-[14px]">Wed</span>
            <span className="h-3.5" aria-hidden="true" />
            <span className="h-3.5 leading-[14px]">Fri</span>
            <span className="h-3.5" aria-hidden="true" />
            <span className="h-3.5 leading-[14px]">Sun</span>
          </div>

          <div className="flex gap-1">
            {columns.map((col, colIdx) => (
              <div key={colIdx} className="grid grid-rows-7 gap-1">
                {col.map((cell) => {
                  const interactive = !cell.isPadding && !cell.isFuture;
                  const titleText = interactive
                    ? `${cell.label}: ${cell.doneCount}/${cell.totalHabits} done${cell.restCount > 0 ? `, ${cell.restCount} rest` : ''}`
                    : '';

                  return (
                    <button
                      key={cell.dateIso}
                      type="button"
                      disabled={!interactive}
                      onMouseEnter={() => interactive && setActiveCell(cell)}
                      onFocus={() => interactive && setActiveCell(cell)}
                      onClick={() => interactive && setActiveCell(cell)}
                      title={titleText}
                      aria-label={titleText || undefined}
                      className={cn(
                        'h-3.5 w-3.5 rounded-[4px] border transition-transform',
                        interactive && 'hover:scale-125 focus:scale-125',
                        getCellColorClass(cell),
                        activeCell?.dateIso === cell.dateIso && 'ring-2 ring-accent-primary',
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Active Cell Readout + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
        <span className="font-semibold text-text-secondary">
          {activeCell
            ? `${activeCell.label}: ${activeCell.doneCount}/${activeCell.totalHabits} done${
                activeCell.restCount > 0 ? ` · ${activeCell.restCount} rest day` : ''
              }`
            : 'Tap or hover any square to inspect daily consistency'}
        </span>

        <div className="flex items-center gap-1.5">
          <span>Rest</span>
          <span className="h-3 w-3 rounded-[3px] border border-indigo-400/40 bg-indigo-400/50" />
          <span className="ml-1">Less</span>
          <span className="h-3 w-3 rounded-[3px] border border-border/70 bg-bg-secondary" />
          <span className="h-3 w-3 rounded-[3px] bg-emerald-300/75 dark:bg-emerald-800/70" />
          <span className="h-3 w-3 rounded-[3px] bg-emerald-400 dark:bg-emerald-600" />
          <span className="h-3 w-3 rounded-[3px] bg-emerald-500 dark:bg-emerald-400" />
          <span>More</span>
        </div>
      </div>

      {/* Per-Habit Streak Summary */}
      {perHabitSummaries.length > 0 && (
        <div className="space-y-2 border-t border-border/70 pt-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
            Per-Habit Streak Summary
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {perHabitSummaries.map((item) => (
              <div
                key={item.habit.uuid}
                className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-bg-secondary/50 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-base">{item.habit.icon || '✨'}</span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-text-primary">
                      {item.habit.name}
                    </p>
                    <p className="text-[11px] font-medium text-text-muted num-tabular">
                      {item.done84} check-ins
                      {item.rest84 > 0 ? ` · ${item.rest84} rest` : ''} · {item.rate84}%
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] font-bold num-tabular">
                  <span className="inline-flex items-center gap-0.5 text-orange-600 dark:text-orange-400">
                    <Flame className="h-3 w-3" />
                    {item.currentStreak}d
                  </span>
                  <span
                    className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400"
                    title="Best streak"
                  >
                    <Trophy className="h-3 w-3" />
                    {item.longestStreak}d
                  </span>
                  {item.rest84 > 0 && (
                    <span
                      className="inline-flex items-center gap-0.5 text-indigo-500"
                      title="Rest days protected Ape HP"
                    >
                      <Moon className="h-3 w-3" />
                      {item.rest84}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
