import { useState } from 'react';
import { format, subDays } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Flame, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { db } from '@/lib/db';
import { recordGamificationEvent, syncPendingQueue } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useGamificationStore } from '@/store/gamificationStore';
import type { HabitLogRecord, HabitRecord } from '@/types';

const HABIT_CATEGORIES = ['Health', 'Learning', 'Work', 'Finance'] as const;

export function HabitsPage() {
  const isGuest = useAuthStore((s) => s.isGuest);
  const { awardGeneric } = useGamificationStore();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Health');

  const habits =
    useLiveQuery(() => db.habits.filter((h) => !h.deletedAt).toArray(), []) || [];
  const logs =
    useLiveQuery(() => db.habitLogs.filter((l) => !l.deletedAt).toArray(), []) || [];

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const scheduleSync = () => {
    if (!isGuest) void syncPendingQueue();
  };

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) return;
    const now = new Date().toISOString();
    await db.habits.put({
      uuid: crypto.randomUUID(),
      name: cleaned,
      category,
      targetFrequency: 'daily',
      currentStreak: 0,
      longestStreak: 0,
      updatedAt: now,
      syncStatus: 'pending',
    });
    setName('');
    toast.success('Habit added');
    scheduleSync();
  };

  const computeStreak = (habitUuid: string, activeLogs: HabitLogRecord[]): number => {
    const dates = new Set(activeLogs.filter((l) => l.habitUuid === habitUuid).map((l) => l.logDate));
    let streak = 0;
    let cursor = new Date();
    if (!dates.has(format(cursor, 'yyyy-MM-dd'))) {
      cursor = subDays(cursor, 1);
    }
    while (dates.has(format(cursor, 'yyyy-MM-dd'))) {
      streak++;
      cursor = subDays(cursor, 1);
    }
    return streak;
  };

  const toggleToday = async (habit: HabitRecord) => {
    const existing = logs.find((l) => l.habitUuid === habit.uuid && l.logDate === todayStr);
    const now = new Date().toISOString();

    if (existing) {
      await db.habitLogs.update(existing.uuid, {
        deletedAt: now,
        updatedAt: now,
        syncStatus: 'pending',
      });
      const remaining = logs.filter((l) => l.uuid !== existing.uuid);
      await db.habits.update(habit.uuid, {
        currentStreak: computeStreak(habit.uuid, remaining),
        updatedAt: now,
        syncStatus: 'pending',
      });
    } else {
      const logUuid = crypto.randomUUID();
      const newLog: HabitLogRecord = {
        uuid: logUuid,
        habitUuid: habit.uuid,
        logDate: todayStr,
        completedAt: now,
        updatedAt: now,
        syncStatus: 'pending',
      };
      await db.habitLogs.put(newLog);
      const nextStreak = computeStreak(habit.uuid, [...logs, newLog]);
      await db.habits.update(habit.uuid, {
        currentStreak: nextStreak,
        longestStreak: Math.max(habit.longestStreak, nextStreak),
        updatedAt: now,
        syncStatus: 'pending',
      });
      awardGeneric(5, 8, true);
      await recordGamificationEvent('habit_checkin', habit.uuid);
      toast.success('+5 🪙 Habit checked in!');
    }
    scheduleSync();
  };

  const deleteHabit = async (habit: HabitRecord) => {
    const now = new Date().toISOString();
    await db.habits.update(habit.uuid, {
      deletedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    });
    scheduleSync();
  };

  // Build last 84 days (12 weeks) for GitHub-style heatmap
  const heatmapDays = Array.from({ length: 84 }, (_, idx) => {
    const d = subDays(new Date(), 83 - idx);
    const dateKey = format(d, 'yyyy-MM-dd');
    const count = logs.filter((l) => l.logDate === dateKey).length;
    return { dateKey, label: format(d, 'd MMM'), count };
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <section className="rounded-2xl border border-border bg-bg-card p-5">
        <h1 className="text-xl font-extrabold">Habit Tracker</h1>
        <p className="mt-0.5 text-xs text-text-secondary">
          One-tap daily routines that build consistency and fuel your streak.
        </p>

        <form onSubmit={handleAddHabit} className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. LeetCode 45 mins, Morning workout, Read 20 pages..."
            className="min-w-[200px] flex-1 rounded-xl border border-border bg-bg-primary px-3.5 py-2.5 text-sm outline-none focus:border-accent-primary"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-xs font-semibold outline-none"
          >
            {HABIT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="flex items-center gap-1 rounded-xl bg-accent-primary px-4 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Add Habit</span>
          </button>
        </form>
      </section>

      <section className="space-y-2.5">
        {habits.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-text-muted">
            No habits yet. Create your first daily habit above!
          </div>
        ) : (
          habits.map((habit) => {
            const doneToday = logs.some(
              (l) => l.habitUuid === habit.uuid && l.logDate === todayStr,
            );
            const liveStreak = computeStreak(habit.uuid, logs);

            return (
              <div
                key={habit.uuid}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg-card px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleToday(habit)}
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                      doneToday
                        ? 'border-accent-primary bg-accent-primary text-white'
                        : 'border-border hover:border-accent-primary'
                    }`}
                  >
                    {doneToday && <Check className="h-4 w-4" />}
                  </button>
                  <div>
                    <p className="text-sm font-bold">{habit.name}</p>
                    <p className="text-[11px] text-text-muted">{habit.category}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 rounded-full bg-bg-secondary px-2.5 py-1 text-xs font-bold">
                    <Flame className="h-3.5 w-3.5 text-accent-fire" />
                    {liveStreak}d
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteHabit(habit)}
                    className="rounded-lg p-1.5 text-text-muted hover:text-rose-500"
                    title="Delete habit"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="rounded-2xl border border-border bg-bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">12-Week Consistency Heatmap</h2>
          <span className="text-[11px] text-text-muted">Last 84 days</span>
        </div>
        <div className="mt-4 grid grid-cols-12 gap-1.5">
          {heatmapDays.map((cell) => {
            const intensity =
              cell.count === 0
                ? 'bg-bg-secondary'
                : cell.count === 1
                  ? 'bg-emerald-500/40'
                  : cell.count === 2
                    ? 'bg-emerald-500/70'
                    : 'bg-emerald-500';
            return (
              <div
                key={cell.dateKey}
                title={`${cell.label}: ${cell.count} habit(s)`}
                className={`h-4 w-full rounded ${intensity}`}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
