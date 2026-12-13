import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import type { HabitItem, HabitLogItem } from '@/types';

export interface WeekDot {
  dateIso: string;
  label: string;
  status: 'done' | 'rest' | 'none';
  isFuture: boolean;
}

export interface HabitStreakSummary {
  currentStreak: number;
  longestStreak: number;
  doneThisWeek: number;
  restThisWeek: number;
  weekDots: WeekDot[];
}

function shiftDateIso(dateIso: string, deltaDays: number): string {
  const base = parseISO(`${dateIso}T12:00:00`);
  return format(addDays(base, deltaDays), 'yyyy-MM-dd');
}

export function calculateHabitStreaks(
  logsForHabit: HabitLogItem[],
  todayIso: string,
): HabitStreakSummary {
  const byDate = new Map<string, 'done' | 'rest'>();
  for (const log of logsForHabit) {
    byDate.set(log.log_date, log.status);
  }

  // Current streak: start from today if logged, otherwise yesterday (grace before end-of-day)
  let currentStreak = 0;
  let cursor = byDate.has(todayIso) ? todayIso : shiftDateIso(todayIso, -1);

  while (byDate.has(cursor)) {
    const status = byDate.get(cursor);
    if (status === 'done') {
      currentStreak += 1;
    }
    // status === 'rest' preserves the streak chain without breaking it
    cursor = shiftDateIso(cursor, -1);
  }

  // Longest streak across chronological history
  const sortedDates = Array.from(byDate.keys()).sort();
  let longestStreak = 0;
  let run = 0;
  let prevIso: string | null = null;

  for (const dIso of sortedDates) {
    const status = byDate.get(dIso);
    if (!prevIso) {
      run = status === 'done' ? 1 : 0;
    } else {
      const expectedNext = shiftDateIso(prevIso, 1);
      if (dIso === expectedNext) {
        if (status === 'done') run += 1;
      } else {
        run = status === 'done' ? 1 : 0;
      }
    }
    if (run > longestStreak) longestStreak = run;
    prevIso = dIso;
  }
  longestStreak = Math.max(longestStreak, currentStreak);

  // Mon-Sun current week breakdown
  const todayDate = parseISO(`${todayIso}T12:00:00`);
  const weekStart = startOfWeek(todayDate, { weekStartsOn: 1 });
  const weekDots: WeekDot[] = [];
  let doneThisWeek = 0;
  let restThisWeek = 0;

  for (let i = 0; i < 7; i += 1) {
    const d = addDays(weekStart, i);
    const iso = format(d, 'yyyy-MM-dd');
    const st = byDate.get(iso) ?? 'none';
    if (st === 'done') doneThisWeek += 1;
    if (st === 'rest') restThisWeek += 1;
    weekDots.push({
      dateIso: iso,
      label: format(d, 'EEEEE'),
      status: st,
      isFuture: iso > todayIso,
    });
  }

  return {
    currentStreak,
    longestStreak,
    doneThisWeek,
    restThisWeek,
    weekDots,
  };
}

export interface HeatmapCell {
  dateIso: string;
  label: string;
  doneCount: number;
  restCount: number;
  totalHabits: number;
  ratio: number; // 0..1
  isRestOnly: boolean;
  isPadding: boolean;
  isFuture: boolean;
}

export function build84DayHeatmapColumns(
  habits: HabitItem[],
  logs: HabitLogItem[],
  selectedHabitUuid: string | 'all',
  todayIso: string,
): HeatmapCell[][] {
  const activeHabits =
    selectedHabitUuid === 'all'
      ? habits
      : habits.filter((h) => h.uuid === selectedHabitUuid);
  const activeIds = new Set(activeHabits.map((h) => h.uuid));
  const totalCount = Math.max(1, activeHabits.length);

  const logsByDate = new Map<string, { done: number; rest: number }>();
  for (const log of logs) {
    if (!activeIds.has(log.habit_uuid)) continue;
    const entry = logsByDate.get(log.log_date) ?? { done: 0, rest: 0 };
    if (log.status === 'done') entry.done += 1;
    if (log.status === 'rest') entry.rest += 1;
    logsByDate.set(log.log_date, entry);
  }

  const end = parseISO(`${todayIso}T12:00:00`);
  const start84 = addDays(end, -83);
  const gridStart = startOfWeek(start84, { weekStartsOn: 1 });

  const columns: HeatmapCell[][] = [];
  let cursor = gridStart;

  // Build full Mon-Sun columns covering the entire 84-day window through today
  while (format(cursor, 'yyyy-MM-dd') <= todayIso || columns.length < 12) {
    const col: HeatmapCell[] = [];
    for (let row = 0; row < 7; row += 1) {
      const cellDate = addDays(cursor, row);
      const iso = format(cellDate, 'yyyy-MM-dd');
      const isPadding = iso < format(start84, 'yyyy-MM-dd');
      const isFuture = iso > todayIso;
      const stats = logsByDate.get(iso) ?? { done: 0, rest: 0 };
      const ratio = activeHabits.length > 0 ? Math.min(1, stats.done / totalCount) : 0;

      col.push({
        dateIso: iso,
        label: format(cellDate, 'EEE, d MMM'),
        doneCount: stats.done,
        restCount: stats.rest,
        totalHabits: activeHabits.length,
        ratio,
        isRestOnly: stats.done === 0 && stats.rest > 0,
        isPadding,
        isFuture,
      });
    }
    columns.push(col);
    cursor = addDays(cursor, 7);
    if (format(cursor, 'yyyy-MM-dd') > todayIso) break;
  }

  return columns;
}
