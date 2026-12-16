import { useEffect, useState } from 'react';
import { addDays, format, parseISO, startOfDay } from 'date-fns';
import { Calendar, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getLocalIsoDate } from '@/lib/format';
import type { TaskItem } from '@/types';
import { getDateWorkSummary } from './taskUtils';

export type ScheduleFilter = 'today' | 'overdue' | 'upcoming' | 'all' | 'day';

interface ScheduleWeekStripProps {
  tasks: TaskItem[];
  activeFilter: ScheduleFilter;
  selectedDate: string;
  overdueCount: number;
  upcomingCount: number;
  onSelectFilter: (filter: ScheduleFilter, dateIso?: string) => void;
}

export function ScheduleWeekStrip({
  tasks,
  activeFilter,
  selectedDate,
  overdueCount,
  upcomingCount,
  onSelectFilter,
}: ScheduleWeekStripProps) {
  const todayIso = getLocalIsoDate();
  const [anchorIso, setAnchorIso] = useState<string>(todayIso);

  useEffect(() => {
    if (activeFilter === 'day' && selectedDate) {
      const anchorMs = new Date(`${anchorIso}T12:00:00`).getTime();
      const selMs = new Date(`${selectedDate}T12:00:00`).getTime();
      const diffDays = Math.round((selMs - anchorMs) / 86_400_000);
      if (diffDays < 0 || diffDays > 6) {
        setAnchorIso(selectedDate);
      }
    }
  }, [activeFilter, selectedDate, anchorIso]);

  const baseDate = startOfDay(new Date(`${anchorIso}T12:00:00`));

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const dayDate = addDays(baseDate, i);
    const iso = format(dayDate, 'yyyy-MM-dd');
    const summary = getDateWorkSummary(tasks, iso, todayIso);
    return {
      iso,
      weekday: iso === todayIso ? 'Today' : format(dayDate, 'EEE'),
      dayNum: format(dayDate, 'd'),
      summary,
    };
  });

  const shiftWeek = (deltaDays: number) => {
    const next = format(addDays(baseDate, deltaDays), 'yyyy-MM-dd');
    setAnchorIso(next);
  };

  return (
    <div className="space-y-2.5">
      {/* Filter Pills + Jump to Any Date */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAnchorIso(todayIso);
              onSelectFilter('today', todayIso);
            }}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-bold transition-colors',
              activeFilter === 'today'
                ? 'border-accent-primary bg-accent-primary text-white shadow-sm'
                : 'border-border bg-bg-card text-text-secondary hover:text-text-primary',
            )}
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => onSelectFilter('overdue')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors',
              activeFilter === 'overdue'
                ? 'border-rose-500 bg-rose-500 text-white shadow-sm'
                : 'border-border bg-bg-card text-text-secondary hover:text-text-primary',
            )}
          >
            <span>Overdue</span>
            {overdueCount > 0 && (
              <span
                className={cn(
                  'rounded-full px-1.5 font-mono text-[11px] num-tabular',
                  activeFilter === 'overdue'
                    ? 'bg-white/25 text-white'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
                )}
              >
                {overdueCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectFilter('upcoming')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors',
              activeFilter === 'upcoming'
                ? 'border-accent-primary bg-accent-primary text-white shadow-sm'
                : 'border-border bg-bg-card text-text-secondary hover:text-text-primary',
            )}
          >
            <span>Upcoming</span>
            {upcomingCount > 0 && (
              <span
                className={cn(
                  'rounded-full px-1.5 font-mono text-[11px] num-tabular',
                  activeFilter === 'upcoming'
                    ? 'bg-white/25 text-white'
                    : 'bg-bg-secondary text-text-muted',
                )}
              >
                {upcomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectFilter('all')}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition-colors',
              activeFilter === 'all'
                ? 'border-accent-primary bg-accent-primary text-white shadow-sm'
                : 'border-border bg-bg-card text-text-secondary hover:text-text-primary',
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>All</span>
          </button>
        </div>

        {/* Direct Date Jump */}
        <label className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-card px-2.5 py-1 text-xs font-bold text-text-secondary">
          <Calendar className="h-3.5 w-3.5 text-accent-primary" />
          <input
            type="date"
            value={activeFilter === 'day' ? selectedDate : todayIso}
            onChange={(e) => {
              const picked = e.target.value;
              if (!picked) return;
              setAnchorIso(picked);
              if (picked === todayIso) {
                onSelectFilter('today', todayIso);
              } else {
                onSelectFilter('day', picked);
              }
            }}
            aria-label="Jump to date"
            className="bg-transparent text-xs font-bold text-text-primary focus:outline-none"
          />
        </label>
      </div>

      {/* 7-Day Strip with Past/Future Navigation */}
      <div className="flex items-center gap-1 rounded-2xl border border-border bg-bg-card p-1.5">
        <button
          type="button"
          onClick={() => shiftWeek(-7)}
          aria-label="Previous 7 days"
          className="rounded-xl p-1.5 text-text-muted hover:bg-bg-secondary hover:text-text-primary transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="grid flex-1 grid-cols-7 gap-1">
          {weekDays.map((day) => {
            const isSelected =
              (activeFilter === 'day' && selectedDate === day.iso) ||
              (activeFilter === 'today' && day.iso === todayIso);
            const { totalCount, completedCount, pendingCount } = day.summary;
            const allDone = totalCount > 0 && pendingCount === 0;

            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => {
                  if (day.iso === todayIso) {
                    onSelectFilter('today', todayIso);
                  } else {
                    onSelectFilter('day', day.iso);
                  }
                }}
                title={`${format(parseISO(day.iso), 'EEE, d MMM')}: ${completedCount}/${totalCount} done (${day.summary.percent}%)`}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl py-1.5 transition-all',
                  isSelected
                    ? 'bg-accent-primary text-white shadow-sm'
                    : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary',
                )}
              >
                <span className="text-[11px] font-bold uppercase tracking-wide opacity-90">
                  {day.weekday}
                </span>
                <span className="mt-0.5 font-mono text-sm font-extrabold num-tabular">
                  {day.dayNum}
                </span>
                <span
                  className={cn(
                    'mt-0.5 h-1.5 w-1.5 rounded-full',
                    totalCount === 0
                      ? 'bg-transparent'
                      : isSelected
                        ? 'bg-white'
                        : allDone
                          ? 'bg-emerald-500'
                          : 'bg-amber-500',
                  )}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => shiftWeek(7)}
          aria-label="Next 7 days"
          className="rounded-xl p-1.5 text-text-muted hover:bg-bg-secondary hover:text-text-primary transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
