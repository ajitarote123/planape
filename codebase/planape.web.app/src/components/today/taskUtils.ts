import { addDays, addMonths, addWeeks, format, parseISO } from 'date-fns';
import { safeRandomUuid } from '@/lib/crypto';
import { getLocalIsoDate } from '@/lib/format';
import type { TaskItem } from '@/types';

export function isTaskOverdue(task: TaskItem, todayIso = getLocalIsoDate()): boolean {
  if (task.status === 'done' || !task.due_at) return false;
  try {
    const dueDate = parseISO(task.due_at);
    const dueDay = getLocalIsoDate(dueDate);
    if (dueDay < todayIso) return true;
    return false;
  } catch {
    return false;
  }
}

export function getTaskDueIsoDay(task: TaskItem): string | null {
  if (!task.due_at) return null;
  try {
    return getLocalIsoDate(parseISO(task.due_at));
  } catch {
    return null;
  }
}

export function buildNextRecurringTask(task: TaskItem): TaskItem | null {
  if (!task.is_recurring || !task.recurrence_rule) return null;

  const now = new Date();
  const baseDate = task.due_at ? parseISO(task.due_at) : now;
  const effectiveBase = Number.isNaN(baseDate.getTime())
    ? now
    : baseDate.getTime() < now.getTime()
      ? new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          baseDate.getHours(),
          baseDate.getMinutes(),
          0,
          0,
        )
      : baseDate;

  let nextDue: Date;
  switch (task.recurrence_rule) {
    case 'weekdays': {
      nextDue = addDays(effectiveBase, 1);
      while (nextDue.getDay() === 0 || nextDue.getDay() === 6) {
        nextDue = addDays(nextDue, 1);
      }
      break;
    }
    case 'weekly':
      nextDue = addWeeks(effectiveBase, 1);
      break;
    case 'monthly':
      nextDue = addMonths(effectiveBase, 1);
      break;
    case 'daily':
    default:
      nextDue = addDays(effectiveBase, 1);
      break;
  }

  let nextReminderIso: string | null = null;
  if (task.reminder_at) {
    const oldRem = parseISO(task.reminder_at);
    if (!Number.isNaN(oldRem.getTime())) {
      const remDate = new Date(nextDue);
      remDate.setHours(oldRem.getHours(), oldRem.getMinutes(), 0, 0);
      nextReminderIso = remDate.toISOString();
    }
  }

  const stamp = now.toISOString();
  return {
    uuid: safeRandomUuid(),
    title: task.title,
    notes: task.notes,
    status: 'todo',
    priority: task.priority ?? 'normal',
    is_top_focus: false,
    subtasks: (task.subtasks ?? []).map((st) => ({
      ...st,
      id: safeRandomUuid(),
      done: false,
    })),
    due_at: nextDue.toISOString(),
    reminder_at: nextReminderIso,
    reminder_label: task.reminder_label ?? null,
    is_recurring: true,
    recurrence_rule: task.recurrence_rule,
    sort_order: task.sort_order,
    completed_at: null,
    created_at: stamp,
    updated_at: stamp,
    deleted_at: null,
  };
}

export function formatRecurrenceLabel(rule: string | null): string {
  switch (rule) {
    case 'daily':
      return 'Daily';
    case 'weekdays':
      return 'Weekdays';
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    default:
      return 'Repeat';
  }
}

export function extractDateAndTimeInputs(isoString: string | null): {
  dateStr: string;
  timeStr: string;
} {
  if (!isoString) return { dateStr: '', timeStr: '' };
  try {
    const d = parseISO(isoString);
    if (Number.isNaN(d.getTime())) return { dateStr: '', timeStr: '' };
    const dateStr = format(d, 'yyyy-MM-dd');
    const timePart = format(d, 'HH:mm');
    return { dateStr, timeStr: timePart === '00:00' ? '' : timePart };
  } catch {
    return { dateStr: '', timeStr: '' };
  }
}
