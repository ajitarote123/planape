import { useState } from 'react';
import { addDays, format, isSameDay, startOfDay } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, Calendar, Check, Plus, Repeat } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { requestFcmPushToken } from '@/lib/firebase';
import { recordGamificationEvent, syncPendingQueue } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useGamificationStore } from '@/store/gamificationStore';
import type { RecurrenceRule, TaskRecord } from '@/types';

export function PlannerPage() {
  const isGuest = useAuthStore((s) => s.isGuest);
  const { awardTaskCompletion } = useGamificationStore();
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
  const [title, setTitle] = useState('');
  const [timeStr, setTimeStr] = useState('10:00');
  const [recurrence, setRecurrence] = useState<RecurrenceRule | ''>('');

  const tasks =
    useLiveQuery(
      () => db.tasks.filter((t) => !t.deletedAt).sortBy('dueAt'),
      [],
    ) || [];

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startOfDay(new Date()), i));

  const scheduleSync = () => {
    if (!isGuest) void syncPendingQueue();
  };

  const handleEnablePush = async () => {
    try {
      const token = await requestFcmPushToken();
      if (!token) {
        toast.error('Notifications blocked or unsupported in this browser.');
        return;
      }
      await api.post('/user/fcm-token', { token });
      toast.success('FCM push reminders active!');
    } catch {
      toast.error('Could not enable push notifications.');
    }
  };

  const handleCreateScheduled = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;

    const [hh, mm] = timeStr.split(':').map(Number);
    const due = new Date(selectedDate);
    due.setHours(hh || 10, mm || 0, 0, 0);

    const now = new Date().toISOString();
    await db.tasks.put({
      uuid: crypto.randomUUID(),
      title: cleaned,
      priority: 'p2',
      status: 'todo',
      isMit: false,
      tags: ['Scheduled'],
      dueAt: due.toISOString(),
      reminderAt: due.toISOString(),
      isRecurring: Boolean(recurrence),
      recurrenceRule: recurrence || null,
      sortOrder: tasks.length,
      updatedAt: now,
      syncStatus: 'pending',
    });

    setTitle('');
    setRecurrence('');
    toast.success(`Scheduled for ${format(due, 'EEE d MMM, h:mm a')}`);
    scheduleSync();
  };

  const toggleDone = async (task: TaskRecord) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    const now = new Date().toISOString();
    await db.tasks.update(task.uuid, {
      status: nextStatus,
      completedAt: nextStatus === 'done' ? now : null,
      updatedAt: now,
      syncStatus: 'pending',
    });

    if (nextStatus === 'done') {
      const { coinsAdded } = awardTaskCompletion(task.priority);
      await recordGamificationEvent(task.priority === 'p1' ? 'task_done_p1' : 'task_done', task.uuid);
      toast.success(`+${coinsAdded} 🪙 Done!`);
    }
    scheduleSync();
  };

  const dayTasks = tasks.filter((t) => t.dueAt && isSameDay(new Date(t.dueAt), selectedDate));
  const overdueTasks = tasks.filter(
    (t) => t.status === 'todo' && t.dueAt && new Date(t.dueAt) < startOfDay(new Date()),
  );
  const unscheduledTasks = tasks.filter((t) => t.status === 'todo' && !t.dueAt);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-bg-card p-5">
        <div>
          <h1 className="text-xl font-extrabold">Planner &amp; Reminders</h1>
          <p className="text-xs text-text-secondary">
            Schedule tasks on your week strip with recurring rules and FCM push alerts.
          </p>
        </div>
        {isGuest ? (
          <Link
            to="/login"
            className="flex items-center gap-1.5 rounded-xl bg-accent-primary px-3.5 py-2 text-xs font-bold text-white"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Sign in for Push Alerts</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleEnablePush}
            className="flex items-center gap-1.5 rounded-xl border border-accent-primary/40 bg-accent-primary/10 px-3.5 py-2 text-xs font-bold text-accent-primary"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Enable Push Alerts</span>
          </button>
        )}
      </div>

      {/* 7-Day Week Strip */}
      <div className="grid grid-cols-7 gap-1.5">
        {weekDays.map((day) => {
          const active = isSameDay(day, selectedDate);
          const count = tasks.filter(
            (t) => t.status === 'todo' && t.dueAt && isSameDay(new Date(t.dueAt), day),
          ).length;

          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => setSelectedDate(day)}
              className={`flex flex-col items-center rounded-xl border p-2.5 transition ${
                active
                  ? 'border-accent-primary bg-accent-primary text-white'
                  : 'border-border bg-bg-card text-text-secondary hover:text-text-primary'
              }`}
            >
              <span className="text-[10px] font-bold uppercase">{format(day, 'EEE')}</span>
              <span className="mt-0.5 text-base font-extrabold">{format(day, 'd')}</span>
              {count > 0 && (
                <span
                  className={`mt-1 rounded-full px-1.5 text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-bg-secondary text-accent-primary'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Schedule Form */}
      <form
        onSubmit={handleCreateScheduled}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-bg-card p-4"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`Schedule on ${format(selectedDate, 'EEE, d MMM')}...`}
          className="min-w-[200px] flex-1 rounded-xl border border-border bg-bg-primary px-3.5 py-2 text-sm outline-none focus:border-accent-primary"
        />
        <input
          type="time"
          value={timeStr}
          onChange={(e) => setTimeStr(e.target.value)}
          className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-xs font-semibold outline-none"
        />
        <select
          value={recurrence}
          onChange={(e) => setRecurrence(e.target.value as RecurrenceRule | '')}
          className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-xs font-semibold outline-none"
        >
          <option value="">One-time</option>
          <option value="daily">Daily</option>
          <option value="weekdays">Weekdays</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </select>
        <button
          type="submit"
          className="flex items-center gap-1 rounded-xl bg-accent-primary px-4 py-2 text-xs font-bold text-white"
        >
          <Plus className="h-4 w-4" />
          <span>Schedule</span>
        </button>
      </form>

      {overdueTasks.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-rose-500">
            Overdue ({overdueTasks.length})
          </h2>
          {overdueTasks.map((task) => (
            <PlannerTaskRow key={task.uuid} task={task} onToggleDone={toggleDone} />
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-secondary">
          <Calendar className="h-3.5 w-3.5" />
          <span>Agenda for {format(selectedDate, 'EEEE, d MMMM')}</span>
        </h2>
        {dayTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-text-muted">
            Nothing scheduled for this day yet.
          </div>
        ) : (
          dayTasks.map((task) => (
            <PlannerTaskRow key={task.uuid} task={task} onToggleDone={toggleDone} />
          ))
        )}
      </section>

      {unscheduledTasks.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Unscheduled Backlog ({unscheduledTasks.length})
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {unscheduledTasks.slice(0, 6).map((task) => (
              <div
                key={task.uuid}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-bg-card px-3 py-2 text-xs"
              >
                <span className="truncate font-medium">{task.title}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const due = new Date(selectedDate);
                    due.setHours(10, 0, 0, 0);
                    await db.tasks.update(task.uuid, {
                      dueAt: due.toISOString(),
                      reminderAt: due.toISOString(),
                      updatedAt: new Date().toISOString(),
                      syncStatus: 'pending',
                    });
                    scheduleSync();
                  }}
                  className="shrink-0 rounded-lg bg-bg-secondary px-2 py-1 font-bold text-accent-primary"
                >
                  + Move Here
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PlannerTaskRow({
  task,
  onToggleDone,
}: {
  task: TaskRecord;
  onToggleDone: (t: TaskRecord) => void;
}) {
  const isDone = task.status === 'done';

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg-card px-3.5 py-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onToggleDone(task)}
          className={`flex h-5 w-5 items-center justify-center rounded-md border ${
            isDone ? 'border-accent-primary bg-accent-primary text-white' : 'border-border'
          }`}
        >
          {isDone && <Check className="h-3.5 w-3.5" />}
        </button>
        <div>
          <p className={`text-sm font-semibold ${isDone ? 'line-through text-text-muted' : ''}`}>
            {task.title}
          </p>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-text-muted">
            {task.dueAt && <span>{format(new Date(task.dueAt), 'h:mm a')}</span>}
            {task.isRecurring && task.recurrenceRule && (
              <span className="flex items-center gap-1 text-accent-primary">
                <Repeat className="h-3 w-3" />
                {task.recurrenceRule}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
