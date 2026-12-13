import { addDays, format, parseISO } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getLocalIsoDate } from '@/lib/format';
import type { TaskItem } from '@/types';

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
  const baseDate = new Date(`${todayIso}T12:00:00`);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const dayDate = addDays(baseDate, i);
    const iso = format(dayDate, 'yyyy-MM-dd');
    const dueCount = tasks.filter((t) => {
      if (t.deleted_at || t.status === 'done' || !t.due_at) return false;
      return getLocalIsoDate(parseISO(t.due_at)) === iso;
    }).length;
    return {
      iso,
      weekday: i === 0 ? 'Today' : format(dayDate, 'EEE'),
      dayNum: format(dayDate, 'd'),
      dueCount,
    };
  });

  return (
    <div className="space-y-2.5">
      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectFilter('today', todayIso)}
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
                'rounded-full px-1.5 py-0.2 font-mono text-[10px] num-tabular',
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
                'rounded-full px-1.5 font-mono text-[10px] num-tabular',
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
          <CalendarDays className="h-3 w-3" />
          <span>All</span>
        </button>
      </div>

      {/* 7-Day Week Strip */}
      <div className="grid grid-cols-7 gap-1.5 rounded-2xl border border-border bg-bg-card p-1.5">
        {weekDays.map((day) => {
          const isSelected =
            (activeFilter === 'day' && selectedDate === day.iso) ||
            (activeFilter === 'today' && day.iso === todayIso);

          return (
            <button
              key={day.iso}
              type="button"
              onClick={() => {
                if (day.iso === todayIso) {
                  onSelectFilter('today', todayIso);
                } else if (activeFilter === 'day' && selectedDate === day.iso) {
                  onSelectFilter('today', todayIso);
                } else {
                  onSelectFilter('day', day.iso);
                }
              }}
              className={cn(
                'flex flex-col items-center justify-center rounded-xl py-1.5 transition-all',
                isSelected
                  ? 'bg-accent-primary text-white shadow-sm'
                  : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary',
              )}
            >
              <span className="text-[10px] font-bold uppercase tracking-wide opacity-85">
                {day.weekday}
              </span>
              <span className="mt-0.5 font-mono text-sm font-extrabold num-tabular">
                {day.dayNum}
              </span>
              <span
                className={cn(
                  'mt-0.5 h-1.5 w-1.5 rounded-full',
                  day.dueCount > 0
                    ? isSelected
                      ? 'bg-white'
                      : 'bg-accent-primary'
                    : 'bg-transparent',
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
