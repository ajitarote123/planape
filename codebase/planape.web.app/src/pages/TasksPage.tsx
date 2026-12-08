import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, Reorder } from 'framer-motion';
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Plus,
  Sparkles,
  Star,
  Tag,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { FLASHY_LABELS } from '@/constants/skins';
import { useSmartTrigger } from '@/hooks/useSmartTrigger';
import { db } from '@/lib/db';
import { recordGamificationEvent, syncPendingQueue } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useGamificationStore } from '@/store/gamificationStore';
import { useModuleStore } from '@/store/moduleStore';
import type { Priority, SubtaskRecord, TaskRecord } from '@/types';

const PRIORITY_DOT: Record<Priority, string> = {
  p1: 'bg-rose-500',
  p2: 'bg-amber-500',
  p3: 'bg-emerald-500',
};

const QUICK_TAGS = ['Work', 'Client', 'Personal', 'Urgent'] as const;

export function TasksPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('p2');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [filterTab, setFilterTab] = useState<'all' | 'mit' | 'done'>('all');
  const [expandedTaskUuid, setExpandedTaskUuid] = useState<string | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  const { unlocked, unlockModule } = useModuleStore();
  const { ownedLabels, awardTaskCompletion, awardModuleUnlock } = useGamificationStore();
  const isGuest = useAuthStore((s) => s.isGuest);

  const tasks =
    useLiveQuery(
      () => db.tasks.filter((task) => !task.deletedAt).sortBy('sortOrder'),
      [],
    ) || [];

  const subtasks =
    useLiveQuery(
      () => db.subtasks.filter((sub) => !sub.deletedAt).sortBy('sortOrder'),
      [],
    ) || [];

  const smartSuggestion = useSmartTrigger(title, unlocked);

  const scheduleSync = () => {
    if (!isGuest) void syncPendingQueue();
  };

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
      tags: selectedTag ? [selectedTag] : [],
      flairLabel: null,
      isRecurring: false,
      sortOrder: tasks.length,
      updatedAt: now,
      syncStatus: 'pending',
    };

    await db.tasks.put(record);
    setTitle('');
    toast.success('Task saved');
    scheduleSync();
  };

  const handleSmartUnlock = async () => {
    if (!smartSuggestion) return;
    const newlyUnlocked = unlockModule(smartSuggestion.module);
    if (newlyUnlocked) {
      awardModuleUnlock();
      await recordGamificationEvent('module_unlocked');
      toast.success(`${smartSuggestion.module} unlocked! +15 🪙 +1 💎`);
    }
    const route =
      smartSuggestion.module === 'finance'
        ? `/finance${smartSuggestion.extractedAmountInr ? `?amount=${smartSuggestion.extractedAmountInr}` : ''}`
        : smartSuggestion.module === 'habits'
          ? '/habits'
          : '/planner';
    scheduleSync();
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
      await recordGamificationEvent(task.priority === 'p1' ? 'task_done_p1' : 'task_done', task.uuid);
      toast.success(`+${coinsAdded} 🪙 Task completed!`);
    }
    scheduleSync();
  };

  const toggleMit = async (task: TaskRecord) => {
    const activeMitCount = tasks.filter((t) => t.isMit && t.status === 'todo').length;
    if (!task.isMit && activeMitCount >= 3) {
      toast('Max 3 Daily MIT focus tasks at once');
      return;
    }
    const now = new Date().toISOString();
    await db.tasks.update(task.uuid, {
      isMit: !task.isMit,
      mitDate: !task.isMit ? now.slice(0, 10) : null,
      updatedAt: now,
      syncStatus: 'pending',
    });
    scheduleSync();
  };

  const setFlair = async (task: TaskRecord, labelSlug: string | null) => {
    await db.tasks.update(task.uuid, {
      flairLabel: labelSlug,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    });
    scheduleSync();
  };

  const setDueQuick = async (task: TaskRecord, dueIso: string | null) => {
    await db.tasks.update(task.uuid, {
      dueAt: dueIso,
      reminderAt: dueIso,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    });
    if (dueIso && !unlocked.includes('scheduler')) {
      unlockModule('scheduler');
      awardModuleUnlock();
      toast.success('Planner unlocked! +15 🪙');
    }
    scheduleSync();
  };

  const handleReorder = async (reordered: TaskRecord[]) => {
    const now = new Date().toISOString();
    await db.transaction('rw', db.tasks, async () => {
      for (let idx = 0; idx < reordered.length; idx++) {
        await db.tasks.update(reordered[idx].uuid, {
          sortOrder: idx,
          updatedAt: now,
          syncStatus: 'pending',
        });
      }
    });
    scheduleSync();
  };

  const handleAddSubtask = async (taskUuid: string) => {
    const cleaned = newSubtaskTitle.trim();
    if (!cleaned) return;
    const now = new Date().toISOString();
    const taskSubs = subtasks.filter((s) => s.taskUuid === taskUuid);
    await db.subtasks.put({
      uuid: crypto.randomUUID(),
      taskUuid,
      title: cleaned,
      isDone: false,
      sortOrder: taskSubs.length,
      updatedAt: now,
      syncStatus: 'pending',
    });
    setNewSubtaskTitle('');
    scheduleSync();
  };

  const toggleSubtask = async (sub: SubtaskRecord) => {
    await db.subtasks.update(sub.uuid, {
      isDone: !sub.isDone,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    });
    scheduleSync();
  };

  const deleteSubtask = async (sub: SubtaskRecord) => {
    await db.subtasks.update(sub.uuid, {
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    });
    scheduleSync();
  };

  const deleteTask = async (task: TaskRecord) => {
    const now = new Date().toISOString();
    await db.tasks.update(task.uuid, {
      deletedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    });
    scheduleSync();
  };

  const mitTasks = tasks.filter((t) => t.isMit && t.status === 'todo');
  const todoTasks = tasks.filter((t) => t.status === 'todo' && !t.isMit);
  const doneTasks = tasks.filter((t) => t.status === 'done');

  const ownedFlairDefs = FLASHY_LABELS.filter((f) => ownedLabels.includes(f.slug));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className="rounded-2xl border border-border bg-bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Today&apos;s Checklist</h1>
            <p className="mt-0.5 text-xs text-text-secondary">
              Offline-ready task pad. Pin up to 3 MIT focus tasks or drag to reorder.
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
              placeholder='Add task (try "Call client 4pm" or "Paid ₹450 Swiggy")...'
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

          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-text-muted" />
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag((prev) => (prev === tag ? '' : tag))}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  selectedTag === tag
                    ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                    : 'border-border bg-bg-primary text-text-secondary hover:text-text-primary'
                }`}
              >
                {tag}
              </button>
            ))}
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

      <div className="flex items-center gap-2 text-xs font-semibold">
        {(['all', 'mit', 'done'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterTab(tab)}
            className={`rounded-lg px-3 py-1.5 capitalize transition ${
              filterTab === tab
                ? 'bg-accent-primary text-white'
                : 'border border-border bg-bg-card text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab === 'mit' ? `MIT (${mitTasks.length})` : tab === 'done' ? `Done (${doneTasks.length})` : 'All Active'}
          </button>
        ))}
      </div>

      {filterTab !== 'done' && mitTasks.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-accent-gold">
            ⭐ Today&apos;s MIT Focus ({mitTasks.length}/3)
          </h2>
          {mitTasks.map((task) => (
            <TaskRow
              key={task.uuid}
              task={task}
              subtasks={subtasks.filter((s) => s.taskUuid === task.uuid)}
              isExpanded={expandedTaskUuid === task.uuid}
              onToggleExpand={() =>
                setExpandedTaskUuid((prev) => (prev === task.uuid ? null : task.uuid))
              }
              newSubtaskTitle={newSubtaskTitle}
              onNewSubtaskChange={setNewSubtaskTitle}
              onAddSubtask={() => handleAddSubtask(task.uuid)}
              onToggleSubtask={toggleSubtask}
              onDeleteSubtask={deleteSubtask}
              ownedFlairs={ownedFlairDefs}
              onSetFlair={setFlair}
              onSetDue={setDueQuick}
              onToggleDone={toggleDone}
              onToggleMit={toggleMit}
              onDelete={deleteTask}
            />
          ))}
        </section>
      )}

      {filterTab === 'all' && (
        <section className="space-y-2">
          {todoTasks.length === 0 && mitTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-bg-card/50 p-8 text-center">
              <p className="text-sm font-semibold">Zero pending tasks — clear mind.</p>
              <p className="mt-1 text-xs text-text-muted">
                Add your first task above, or open Feature Lab to activate Planner, Habits &amp; Finance.
              </p>
            </div>
          ) : (
            <Reorder.Group axis="y" values={todoTasks} onReorder={handleReorder} className="space-y-2">
              {todoTasks.map((task) => (
                <Reorder.Item key={task.uuid} value={task}>
                  <TaskRow
                    task={task}
                    draggable
                    subtasks={subtasks.filter((s) => s.taskUuid === task.uuid)}
                    isExpanded={expandedTaskUuid === task.uuid}
                    onToggleExpand={() =>
                      setExpandedTaskUuid((prev) => (prev === task.uuid ? null : task.uuid))
                    }
                    newSubtaskTitle={newSubtaskTitle}
                    onNewSubtaskChange={setNewSubtaskTitle}
                    onAddSubtask={() => handleAddSubtask(task.uuid)}
                    onToggleSubtask={toggleSubtask}
                    onDeleteSubtask={deleteSubtask}
                    ownedFlairs={ownedFlairDefs}
                    onSetFlair={setFlair}
                    onSetDue={setDueQuick}
                    onToggleDone={toggleDone}
                    onToggleMit={toggleMit}
                    onDelete={deleteTask}
                  />
                </Reorder.Item>
              ))}
            </Reorder.Group>
          )}
        </section>
      )}

      {(filterTab === 'done' || filterTab === 'all') && doneTasks.length > 0 && (
        <section className="space-y-2 pt-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Completed ({doneTasks.length})
          </h2>
          {doneTasks.map((task) => (
            <TaskRow
              key={task.uuid}
              task={task}
              subtasks={subtasks.filter((s) => s.taskUuid === task.uuid)}
              isExpanded={expandedTaskUuid === task.uuid}
              onToggleExpand={() =>
                setExpandedTaskUuid((prev) => (prev === task.uuid ? null : task.uuid))
              }
              newSubtaskTitle={newSubtaskTitle}
              onNewSubtaskChange={setNewSubtaskTitle}
              onAddSubtask={() => handleAddSubtask(task.uuid)}
              onToggleSubtask={toggleSubtask}
              onDeleteSubtask={deleteSubtask}
              ownedFlairs={ownedFlairDefs}
              onSetFlair={setFlair}
              onSetDue={setDueQuick}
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
  draggable = false,
  subtasks,
  isExpanded,
  onToggleExpand,
  newSubtaskTitle,
  onNewSubtaskChange,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  ownedFlairs,
  onSetFlair,
  onSetDue,
  onToggleDone,
  onToggleMit,
  onDelete,
}: {
  task: TaskRecord;
  draggable?: boolean;
  subtasks: SubtaskRecord[];
  isExpanded: boolean;
  onToggleExpand: () => void;
  newSubtaskTitle: string;
  onNewSubtaskChange: (v: string) => void;
  onAddSubtask: () => void;
  onToggleSubtask: (sub: SubtaskRecord) => void;
  onDeleteSubtask: (sub: SubtaskRecord) => void;
  ownedFlairs: ReadonlyArray<(typeof FLASHY_LABELS)[number]>;
  onSetFlair: (t: TaskRecord, slug: string | null) => void;
  onSetDue: (t: TaskRecord, dueIso: string | null) => void;
  onToggleDone: (t: TaskRecord) => void;
  onToggleMit: (t: TaskRecord) => void;
  onDelete: (t: TaskRecord) => void;
}) {
  const isDone = task.status === 'done';
  const activeFlair = FLASHY_LABELS.find((f) => f.slug === task.flairLabel);
  const doneSubCount = subtasks.filter((s) => s.isDone).length;

  return (
    <div className="rounded-xl border border-border bg-bg-card px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {draggable && <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-text-muted" />}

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

          <button type="button" onClick={onToggleExpand} className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <span className={`truncate text-sm font-medium ${isDone ? 'line-through text-text-muted' : ''}`}>
              {task.title}
            </span>
            {activeFlair && (
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${activeFlair.colorClass}`}>
                {activeFlair.label}
              </span>
            )}
            {task.tags?.map((tag) => (
              <span
                key={tag}
                className="hidden sm:inline shrink-0 rounded-md bg-bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary"
              >
                {tag}
              </span>
            ))}
            {subtasks.length > 0 && (
              <span className="shrink-0 text-[11px] text-text-muted">
                ({doneSubCount}/{subtasks.length})
              </span>
            )}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleExpand}
            className="rounded-lg p-1 text-text-muted hover:text-text-primary"
            aria-label="Expand task details"
          >
            {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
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
      </div>

      {isExpanded && (
        <div className="mt-3 space-y-3 border-t border-border pt-3 pl-7">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(10, 0, 0, 0);
                onSetDue(task, task.dueAt ? null : tomorrow.toISOString());
              }}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                task.dueAt
                  ? 'border-accent-primary bg-accent-primary/10 text-accent-primary'
                  : 'border-border bg-bg-primary text-text-secondary'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>
                {task.dueAt ? `Due ${new Date(task.dueAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}` : 'Set Reminder (Tmrw 10am)'}
              </span>
            </button>

            {ownedFlairs.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {ownedFlairs.map((flair) => (
                  <button
                    key={flair.slug}
                    type="button"
                    onClick={() =>
                      onSetFlair(task, task.flairLabel === flair.slug ? null : flair.slug)
                    }
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      task.flairLabel === flair.slug ? flair.colorClass : 'border-border text-text-muted'
                    }`}
                  >
                    {flair.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            {subtasks.map((sub) => (
              <div key={sub.uuid} className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onToggleSubtask(sub)}
                  className="flex items-center gap-2 text-left"
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      sub.isDone ? 'border-accent-primary bg-accent-primary text-white' : 'border-border'
                    }`}
                  >
                    {sub.isDone && <Check className="h-3 w-3" />}
                  </span>
                  <span className={sub.isDone ? 'line-through text-text-muted' : ''}>{sub.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSubtask(sub)}
                  className="text-text-muted hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => onNewSubtaskChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onAddSubtask();
                  }
                }}
                placeholder="Add subtask..."
                className="flex-1 rounded-lg border border-border bg-bg-primary px-2.5 py-1.5 text-xs outline-none focus:border-accent-primary"
              />
              <button
                type="button"
                onClick={onAddSubtask}
                className="rounded-lg bg-bg-secondary px-2.5 py-1.5 text-xs font-bold hover:opacity-90"
              >
                + Subtask
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
