import { useState, type FormEvent, type MouseEvent } from 'react';
import { motion, Reorder, useDragControls, type DragControls } from 'framer-motion';
import {
  Bell,
  Calendar,
  Check,
  Clock,
  GripVertical,
  ListChecks,
  Pencil,
  Plus,
  Repeat,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { safeRandomUuid } from '@/lib/crypto';
import { formatDueLabel } from '@/lib/format';
import type { TaskItem, TaskPriority, TaskSubtask } from '@/types';
import {
  extractDateAndTimeInputs,
  formatRecurrenceLabel,
  formatTimeSlotLabel,
  isTaskOverdue,
} from './taskUtils';

interface TaskRowProps {
  task: TaskItem;
  scheduleUnlocked: boolean;
  powerUpActive: boolean;
  canAddFocus: boolean;
  dragControls?: DragControls;
  onToggleDone: (task: TaskItem, event: MouseEvent<HTMLButtonElement>) => void;
  onDelete: (uuid: string) => void;
  onUpdate: (updated: TaskItem) => void;
  onToggleTopFocus: (task: TaskItem) => void;
  onToggleSubtask: (task: TaskItem, subtaskId: string) => void;
}

const PRIORITY_BADGES: Record<TaskPriority, { label: string; badgeClass: string }> = {
  normal: {
    label: 'Normal',
    badgeClass: 'border-border bg-bg-secondary text-text-secondary',
  },
  important: {
    label: 'Important',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  urgent: {
    label: 'Urgent',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
};

export function TaskRow({
  task,
  powerUpActive,
  canAddFocus,
  dragControls,
  onToggleDone,
  onDelete,
  onUpdate,
  onToggleTopFocus,
  onToggleSubtask,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  const overdue = isTaskOverdue(task);
  const dueText = formatDueLabel(task.due_at);
  const slotText = formatTimeSlotLabel(task.start_time, task.end_time);
  const subtasks = task.subtasks ?? [];
  const completedSteps = subtasks.filter((s) => s.done).length;
  const priority = task.priority ?? 'normal';

  const [editing, setEditing] = useState(false);
  const [subtasksOpen, setSubtasksOpen] = useState(false);
  const [newStepTitle, setNewStepTitle] = useState('');

  // Inline edit state
  const initialDateParts = extractDateAndTimeInputs(task.due_at);
  const initialRemParts = extractDateAndTimeInputs(task.reminder_at);
  const [draftTitle, setDraftTitle] = useState(task.title);
  const [draftDate, setDraftDate] = useState(initialDateParts.dateStr);
  const [draftStartTime, setDraftStartTime] = useState(task.start_time ?? '');
  const [draftEndTime, setDraftEndTime] = useState(task.end_time ?? '');
  const [draftReminderTime, setDraftReminderTime] = useState(initialRemParts.timeStr);
  const [draftRecurrence, setDraftRecurrence] = useState(task.recurrence_rule ?? '');
  const [draftPriority, setDraftPriority] = useState<TaskPriority>(priority);

  const openEditor = () => {
    const dParts = extractDateAndTimeInputs(task.due_at);
    const rParts = extractDateAndTimeInputs(task.reminder_at);
    setDraftTitle(task.title);
    setDraftDate(dParts.dateStr);
    setDraftStartTime(task.start_time ?? '');
    setDraftEndTime(task.end_time ?? '');
    setDraftReminderTime(rParts.timeStr);
    setDraftRecurrence(task.recurrence_rule ?? '');
    setDraftPriority(task.priority ?? 'normal');
    setEditing(true);
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draftTitle.trim();
    if (!clean) return;

    let dueAtIso: string | null = null;
    let remAtIso: string | null = null;
    if (draftDate) {
      const t = draftReminderTime || draftStartTime || '09:00';
      const parsed = new Date(`${draftDate}T${t}:00`);
      if (!Number.isNaN(parsed.getTime())) {
        dueAtIso = parsed.toISOString();
        if (draftReminderTime) remAtIso = parsed.toISOString();
      }
    }

    onUpdate({
      ...task,
      title: clean,
      due_at: dueAtIso,
      start_time: draftStartTime || null,
      end_time: draftEndTime || null,
      reminder_at: remAtIso,
      is_recurring: Boolean(draftRecurrence),
      recurrence_rule: draftRecurrence || null,
      priority: draftPriority,
    });
    setEditing(false);
  };

  const handleAddSubtask = (e: FormEvent) => {
    e.preventDefault();
    const clean = newStepTitle.trim();
    if (!clean) return;
    const nextSubtask: TaskSubtask = {
      id: safeRandomUuid(),
      title: clean,
      done: false,
    };
    onUpdate({
      ...task,
      subtasks: [...subtasks, nextSubtask],
    });
    setNewStepTitle('');
  };

  const handleRemoveSubtask = (id: string) => {
    onUpdate({
      ...task,
      subtasks: subtasks.filter((s) => s.id !== id),
    });
  };

  const handlePriorityChange = (nextPriority: TaskPriority) => {
    onUpdate({
      ...task,
      priority: nextPriority,
    });
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      className={cn(
        'group card-tactile px-3.5 py-3 transition-all',
        powerUpActive && task.is_top_focus && !isDone && 'border-amber-500/45 bg-amber-500/[0.04]',
        overdue && !isDone && 'border-rose-500/40',
        isDone && 'opacity-75 bg-bg-secondary/50',
      )}
    >
      <div className="flex items-start gap-2.5">
        {powerUpActive && dragControls && !isDone && (
          <button
            type="button"
            onPointerDown={(e) => dragControls.start(e)}
            aria-label={`Reorder "${task.title}"`}
            className="mt-0.5 touch-none cursor-grab active:cursor-grabbing rounded-lg p-1 text-text-muted hover:bg-bg-secondary hover:text-text-primary"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={(e) => onToggleDone(task, e)}
          aria-label={isDone ? `Mark "${task.title}" as to-do` : `Complete "${task.title}"`}
          className={cn(
            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90',
            isDone
              ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm'
              : priority === 'urgent' && powerUpActive
                ? 'border-rose-500 hover:bg-rose-500/10'
                : priority === 'important' && powerUpActive
                  ? 'border-amber-500 hover:bg-amber-500/10'
                  : 'border-border-strong bg-bg-card hover:border-accent-primary',
          )}
        >
          {isDone && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p
              className={cn(
                'text-base sm:text-[15px] font-semibold leading-snug break-words',
                isDone ? 'line-through text-text-muted' : 'text-text-primary',
              )}
            >
              {task.title}
            </p>

            {/* Quick Row Actions (Edit enabled on ALL tasks!) */}
            <div className="flex shrink-0 items-center gap-0.5">
              {powerUpActive && !isDone && (
                <button
                  type="button"
                  onClick={() => onToggleTopFocus(task)}
                  disabled={!task.is_top_focus && !canAddFocus}
                  aria-label={task.is_top_focus ? 'Remove from Top 3 Focus' : 'Add to Top 3 Focus'}
                  title={
                    task.is_top_focus
                      ? 'In Top 3 Focus'
                      : canAddFocus
                        ? 'Star for Top 3 Focus'
                        : 'Max 3 Focus tasks active'
                  }
                  className={cn(
                    'rounded-xl p-1.5 transition-colors disabled:opacity-40',
                    task.is_top_focus
                      ? 'text-amber-500 hover:bg-amber-500/10'
                      : 'text-text-muted hover:bg-bg-secondary hover:text-amber-500',
                  )}
                >
                  <Star className={cn('h-4 w-4', task.is_top_focus && 'fill-amber-400')} />
                </button>
              )}

              {powerUpActive && !isDone && (
                <button
                  type="button"
                  onClick={() => setSubtasksOpen((prev) => !prev)}
                  aria-label="Toggle simple steps"
                  aria-expanded={subtasksOpen}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-xl px-1.5 py-1 text-xs font-bold transition-colors',
                    subtasksOpen || subtasks.length > 0
                      ? 'text-accent-primary hover:bg-accent-primary/10'
                      : 'text-text-muted hover:bg-bg-secondary hover:text-text-primary',
                  )}
                  title="Simple subtasks"
                >
                  <ListChecks className="h-4 w-4" />
                  {subtasks.length > 0 && (
                    <span className="font-mono num-tabular">
                      {completedSteps}/{subtasks.length}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => (editing ? setEditing(false) : openEditor())}
                aria-label={`Edit "${task.title}"`}
                className={cn(
                  'rounded-xl p-1.5 transition-colors',
                  editing
                    ? 'bg-accent-primary/10 text-accent-primary'
                    : 'text-text-muted hover:bg-bg-secondary hover:text-text-primary',
                )}
              >
                <Pencil className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onDelete(task.uuid)}
                aria-label={`Delete "${task.title}"`}
                className="rounded-xl p-1.5 text-text-muted hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Meta Chips (Due Date, Time Slot, Reminder, Recurring, Priority) */}
          {(dueText || slotText || task.is_recurring || (powerUpActive && priority !== 'normal')) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {dueText && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold',
                    overdue && !isDone
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-bg-secondary text-text-secondary',
                  )}
                >
                  <Calendar className="h-3 w-3" />
                  <span>{overdue && !isDone ? `Overdue · ${dueText}` : dueText}</span>
                </span>
              )}

              {slotText && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <Clock className="h-3 w-3" />
                  <span>{slotText}</span>
                </span>
              )}

              {task.reminder_at && (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-xs font-bold text-indigo-600 dark:text-indigo-300">
                  <Bell className="h-3 w-3" />
                  <span>Reminder</span>
                </span>
              )}

              {task.is_recurring && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <Repeat className="h-3 w-3" />
                  <span>{formatRecurrenceLabel(task.recurrence_rule)}</span>
                </span>
              )}

              {powerUpActive && priority !== 'normal' && (
                <span
                  className={cn(
                    'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold',
                    PRIORITY_BADGES[priority].badgeClass,
                  )}
                >
                  {PRIORITY_BADGES[priority].label}
                </span>
              )}
            </div>
          )}

          {/* Power-Up Inline Priority Pills */}
          {powerUpActive && !isDone && !editing && (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {(['normal', 'important', 'urgent'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePriorityChange(p)}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-xs font-bold transition-colors',
                    priority === p
                      ? PRIORITY_BADGES[p].badgeClass
                      : 'border-transparent bg-transparent text-text-muted hover:bg-bg-secondary hover:text-text-secondary',
                  )}
                >
                  {PRIORITY_BADGES[p].label}
                </button>
              ))}
            </div>
          )}

          {/* 1-Level Simple Subtasks */}
          {powerUpActive && (subtasksOpen || (subtasks.length > 0 && !isDone)) && (
            <div className="mt-2.5 space-y-1.5 border-l-2 border-border pl-3">
              {subtasks.map((st) => (
                <div key={st.id} className="flex items-center gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => onToggleSubtask(task, st.id)}
                    aria-label={st.done ? `Uncheck step "${st.title}"` : `Complete step "${st.title}"`}
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors',
                      st.done
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-border-strong bg-bg-card hover:border-accent-primary',
                    )}
                  >
                    {st.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </button>
                  <span
                    className={cn(
                      'min-w-0 flex-1 break-words font-medium',
                      st.done ? 'line-through text-text-muted' : 'text-text-secondary',
                    )}
                  >
                    {st.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSubtask(st.id)}
                    aria-label={`Remove step "${st.title}"`}
                    className="rounded p-0.5 text-text-muted hover:text-rose-500"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              {subtasksOpen && !isDone && (
                <form onSubmit={handleAddSubtask} className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newStepTitle}
                    onChange={(e) => setNewStepTitle(e.target.value)}
                    placeholder="Add a quick step..."
                    maxLength={100}
                    className="min-w-0 flex-1 rounded-xl border border-border bg-bg-secondary/60 px-2.5 py-1.5 text-base sm:text-xs text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!newStepTitle.trim()}
                    className="inline-flex items-center gap-1 rounded-xl bg-accent-primary px-3 py-1.5 text-xs font-bold text-white disabled:opacity-45"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Step</span>
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Inline Schedule, Time Slot & Task Editor */}
          {editing && (
            <form
              onSubmit={handleSaveEdit}
              className="mt-3 space-y-2.5 rounded-2xl border border-border bg-bg-secondary/60 p-3"
            >
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                aria-label="Edit task title"
                className="w-full rounded-xl border border-border bg-bg-card px-3 py-2 text-base sm:text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
              />

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-text-secondary">
                  <Calendar className="h-3.5 w-3.5" />
                  <input
                    type="date"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    aria-label="Edit due date"
                    className="bg-transparent text-xs font-semibold text-text-primary focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-text-secondary">
                  <Clock className="h-3.5 w-3.5 text-accent-primary" />
                  <span>From</span>
                  <input
                    type="time"
                    value={draftStartTime}
                    onChange={(e) => setDraftStartTime(e.target.value)}
                    aria-label="Edit slot start time"
                    className="bg-transparent text-xs font-semibold text-text-primary focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-text-secondary">
                  <span>To</span>
                  <input
                    type="time"
                    value={draftEndTime}
                    onChange={(e) => setDraftEndTime(e.target.value)}
                    aria-label="Edit slot end time"
                    className="bg-transparent text-xs font-semibold text-text-primary focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-text-secondary">
                  <Bell className="h-3.5 w-3.5 text-indigo-500" />
                  <input
                    type="time"
                    value={draftReminderTime}
                    onChange={(e) => setDraftReminderTime(e.target.value)}
                    aria-label="Edit reminder time"
                    className="bg-transparent text-xs font-semibold text-text-primary focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-text-secondary">
                  <Repeat className="h-3.5 w-3.5 text-emerald-500" />
                  <select
                    value={draftRecurrence}
                    onChange={(e) => setDraftRecurrence(e.target.value)}
                    aria-label="Edit repeat schedule"
                    className="bg-transparent text-xs font-bold text-text-primary focus:outline-none"
                  >
                    <option value="">No repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </label>
              </div>

              {powerUpActive && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['normal', 'important', 'urgent'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDraftPriority(p)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-bold transition-colors',
                        draftPriority === p
                          ? PRIORITY_BADGES[p].badgeClass
                          : 'border-border bg-bg-card text-text-muted',
                      )}
                    >
                      {PRIORITY_BADGES[p].label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                {draftDate || draftStartTime || draftEndTime ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftDate('');
                      setDraftStartTime('');
                      setDraftEndTime('');
                      setDraftReminderTime('');
                    }}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-bold text-text-muted hover:bg-bg-card"
                  >
                    Clear date/slot
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl px-3 py-1.5 text-xs font-bold text-text-muted hover:bg-bg-card"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-tactile-primary px-3.5 py-1.5 text-xs">
                    Save
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface ReorderableTaskItemProps extends Omit<TaskRowProps, 'dragControls'> {
  onDragEnd: () => void;
}

export function ReorderableTaskItem({ onDragEnd, ...props }: ReorderableTaskItemProps) {
  const dragControls = useDragControls();
  return (
    <Reorder.Item
      value={props.task}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragEnd}
      className="list-none"
    >
      <TaskRow {...props} dragControls={dragControls} />
    </Reorder.Item>
  );
}
