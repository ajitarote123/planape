import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Sparkles, Star, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useSmartTrigger } from '@/hooks/useSmartTrigger';
import { db } from '@/lib/db';
import { useGamificationStore } from '@/store/gamificationStore';
import { useModuleStore } from '@/store/moduleStore';
import type { Priority, TaskRecord } from '@/types';

const PRIORITY_DOT: Record<Priority, string> = {
  p1: 'bg-rose-500',
  p2: 'bg-amber-500',
  p3: 'bg-emerald-500',
};

export function TasksPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('p2');
  const { unlocked, unlockModule } = useModuleStore();
  const { awardTaskCompletion, awardModuleUnlock } = useGamificationStore();

  const tasks =
    useLiveQuery(
      () => db.tasks.filter((task) => !task.deletedAt).sortBy('sortOrder'),
      [],
    ) || [];

  const smartSuggestion = useSmartTrigger(title, unlocked);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;

    const now = new Date().toISOString();
    const uuid = crypto.randomUUID();
    const record: TaskRecord = {
      uuid,
      title: cleaned,
      priority,
      status: 'todo',
      isMit: false,
      tags: [],
      isRecurring: false,
      sortOrder: tasks.length,
      updatedAt: now,
      syncStatus: 'pending',
    };

    await db.tasks.put(record);
    await db.syncQueue.add({
      entityType: 'task',
      entityUuid: uuid,
      action: 'upsert',
      payload: record as unknown as Record<string, unknown>,
      createdAt: now,
    });

    setTitle('');
    toast.success('Task saved offline');
  };

  const handleSmartUnlock = async () => {
    if (!smartSuggestion) return;
    const unlockedNow = unlockModule(smartSuggestion.module);
    if (unlockedNow) {
      awardModuleUnlock();
      toast.success(`${smartSuggestion.module} unlocked! +15 coins`);
    }
    const route = smartSuggestion.module === 'finance' ? '/finance' : smartSuggestion.module === 'habits' ? '/habits' : '/planner';
    navigate(route);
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
      toast.success(`+${coinsAdded} 🪙 Task completed!`);
    }
  };

  const toggleMit = async (task: TaskRecord) => {
    const currentMitCount = tasks.filter((t) => t.isMit && t.status === 'todo').length;
    if (!task.isMit && currentMitCount >= 3) {
      toast('Max 3 Daily MIT focus tasks at once');
      return;
    }
    await db.tasks.update(task.uuid, {
      isMit: !task.isMit,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    });
  };

  const deleteTask = async (task: TaskRecord) => {
    const now = new Date().toISOString();
    await db.tasks.update(task.uuid, {
      deletedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    });
  };

  const mitTasks = tasks.filter((t) => t.isMit && t.status === 'todo');
  const todoTasks = tasks.filter((t) => t.status === 'todo' && !t.isMit);
  const doneTasks = tasks.filter((t) => t.status === 'done');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="rounded-2xl border border-border bg-bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Today&apos;s Checklist</h1>
            <p className="mt-0.5 text-xs text-text-secondary">
              Runs locally offline first. Sign in anytime to sync across devices.
            </p>
          </div>
          <span className="rounded-full bg-bg-secondary px-3 py-1 text-xs font-semibold text-text-secondary">
            {doneTasks.length}/{tasks.length} done
          </span>
        </div>

        <form onSubmit={handleAddTask} className="mt-4 space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='Add a task (try "Call client 4pm" or "Paid ₹450 Swiggy")...'
              className="flex-1 rounded-xl border border-border bg-bg-primary px-3.5 py-2.5 text-sm outline-none focus:border-accent-primary"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="rounded-xl border border-border bg-bg-primary px-2.5 text-xs font-bold uppercase outline-none"
              aria-label="Priority"
            >
              <option value="p1">P1</option>
              <option value="p2">P2</option>
              <option value="p3">P3</option>
            </select>
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-accent-primary px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>

          {smartSuggestion && (
            <motion.button
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              type="button"
              onClick={handleSmartUnlock}
              className="flex w-full items-center justify-between rounded-xl border border-accent-primary/40 bg-accent-primary/10 px-3.5 py-2 text-left text-xs font-semibold text-accent-primary hover:bg-accent-primary/15"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                {smartSuggestion.label}
              </span>
              <span className="underline">Unlock</span>
            </motion.button>
          )}
        </form>
      </section>

      {mitTasks.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-accent-gold">
            ⭐ Today&apos;s MIT Focus ({mitTasks.length}/3)
          </h2>
          {mitTasks.map((task) => (
            <TaskRow
              key={task.uuid}
              task={task}
              onToggleDone={toggleDone}
              onToggleMit={toggleMit}
              onDelete={deleteTask}
            />
          ))}
        </section>
      )}

      <section className="space-y-2">
        {todoTasks.length === 0 && mitTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-bg-card/50 p-8 text-center">
            <p className="text-sm font-semibold">Zero pending tasks — clear mind.</p>
            <p className="mt-1 text-xs text-text-muted">
              Add your first task above, or check Feature Lab to explore Planner, Habits, and Finance.
            </p>
          </div>
        ) : (
          <AnimatePresence>
            {todoTasks.map((task) => (
              <TaskRow
                key={task.uuid}
                task={task}
                onToggleDone={toggleDone}
                onToggleMit={toggleMit}
                onDelete={deleteTask}
              />
            ))}
          </AnimatePresence>
        )}
      </section>

      {doneTasks.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Completed ({doneTasks.length})
          </h2>
          {doneTasks.map((task) => (
            <TaskRow
              key={task.uuid}
              task={task}
              onToggleDone={toggleDone}
              onToggleMit={toggleMit}
              onDelete={deleteTask}
            />
          ))}
        </section>
      )}
    </div>
  );
}

function TaskRow({
  task,
  onToggleDone,
  onToggleMit,
  onDelete,
}: {
  task: TaskRecord;
  onToggleDone: (t: TaskRecord) => void;
  onToggleMit: (t: TaskRecord) => void;
  onDelete: (t: TaskRecord) => void;
}) {
  const isDone = task.status === 'done';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg-card px-3.5 py-3"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={() => onToggleDone(task)}
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
            isDone
              ? 'border-accent-primary bg-accent-primary text-white'
              : 'border-border hover:border-accent-primary'
          }`}
          aria-label="Toggle task completion"
        >
          {isDone && <Check className="h-3.5 w-3.5" />}
        </button>

        <span className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`} />

        <span
          className={`truncate text-sm font-medium ${isDone ? 'line-through text-text-muted' : ''}`}
        >
          {task.title}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {!isDone && (
          <button
            type="button"
            onClick={() => onToggleMit(task)}
            className={`rounded-lg p-1.5 transition ${
              task.isMit ? 'text-accent-gold' : 'text-text-muted hover:text-text-primary'
            }`}
            title="Pin as Today's MIT"
          >
            <Star className="h-4 w-4" fill={task.isMit ? 'currentColor' : 'none'} />
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(task)}
          className="rounded-lg p-1.5 text-text-muted hover:text-rose-500"
          title="Delete task"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
}
