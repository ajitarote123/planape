import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArchiveRestore, CheckCircle2, Flame, IndianRupee, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { PrivacyAmount } from '@/components/common/PrivacyAmount';
import { getCategoryMeta } from '@/constants/categories';
import { cn } from '@/lib/cn';
import {
  db,
  restoreBudgetLocal,
  restoreHabitLocal,
  restoreSavingsJarLocal,
  restoreTaskLocal,
  restoreTransactionLocal,
} from '@/lib/db';
import { formatRelativeTime } from '@/lib/format';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';

type ArchiveFilter = 'all' | 'tasks' | 'habits' | 'money';

export function ArchivePanel() {
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const [filter, setFilter] = useState<ArchiveFilter>('all');
  const [busyUuid, setBusyUuid] = useState<string | null>(null);

  const deletedTasks = useLiveQuery(
    () => db.tasks.filter((t) => Boolean(t.deleted_at)).toArray(),
    [],
    [],
  );
  const removedHabits = useLiveQuery(
    () => db.habits.filter((h) => Boolean(h.deleted_at || h.archived_at)).toArray(),
    [],
    [],
  );
  const deletedTxs = useLiveQuery(
    () => db.transactions.filter((t) => Boolean(t.deleted_at)).toArray(),
    [],
    [],
  );
  const deletedBudgets = useLiveQuery(
    () => db.budgets.filter((b) => Boolean(b.deleted_at)).toArray(),
    [],
    [],
  );
  const deletedJars = useLiveQuery(
    () => db.savings_jars.filter((j) => Boolean(j.deleted_at)).toArray(),
    [],
    [],
  );

  const totalCount =
    deletedTasks.length +
    removedHabits.length +
    deletedTxs.length +
    deletedBudgets.length +
    deletedJars.length;

  const sortedTasks = useMemo(
    () =>
      [...deletedTasks].sort((a, b) =>
        (b.deleted_at ?? '').localeCompare(a.deleted_at ?? ''),
      ),
    [deletedTasks],
  );
  const sortedHabits = useMemo(
    () =>
      [...removedHabits].sort((a, b) =>
        (b.deleted_at ?? b.archived_at ?? '').localeCompare(a.deleted_at ?? a.archived_at ?? ''),
      ),
    [removedHabits],
  );
  const sortedTxs = useMemo(
    () =>
      [...deletedTxs].sort((a, b) =>
        (b.deleted_at ?? '').localeCompare(a.deleted_at ?? ''),
      ),
    [deletedTxs],
  );

  const handleRestore = async (
    kind: 'task' | 'habit' | 'tx' | 'budget' | 'jar',
    uuid: string,
    label: string,
  ) => {
    if (busyUuid) return;
    setBusyUuid(uuid);
    try {
      if (kind === 'task') await restoreTaskLocal(uuid);
      if (kind === 'habit') await restoreHabitLocal(uuid);
      if (kind === 'tx') await restoreTransactionLocal(uuid);
      if (kind === 'budget') await restoreBudgetLocal(uuid);
      if (kind === 'jar') await restoreSavingsJarLocal(uuid);
      toast.success(`Restored "${label}"`);
      if (isCloudBacked) {
        void syncWithCloud();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not restore item.');
    } finally {
      setBusyUuid(null);
    }
  };

  return (
    <section className="card-tactile p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
            <ArchiveRestore className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-text-primary">
              Archive &amp; Recently Removed ({totalCount})
            </h2>
            <p className="text-sm text-text-secondary">
              Recover deleted tasks, habits, or cashbook entries in 1 tap.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: `All (${totalCount})` },
            { id: 'tasks', label: `Tasks (${deletedTasks.length})` },
            { id: 'habits', label: `Habits (${removedHabits.length})` },
            {
              id: 'money',
              label: `Money (${deletedTxs.length + deletedBudgets.length + deletedJars.length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-extrabold transition-colors',
              filter === tab.id
                ? 'border-accent-primary bg-accent-primary text-white'
                : 'border-border bg-bg-secondary text-text-secondary hover:text-text-primary',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {totalCount === 0 ? (
        <div className="rounded-2xl border border-border bg-bg-secondary/50 p-6 text-center text-sm text-text-secondary">
          Archive is empty. Anything you remove or archive will appear here safely for 1-tap restore.
        </div>
      ) : (
        <div className="space-y-2.5">
          {(filter === 'all' || filter === 'tasks') &&
            sortedTasks.map((task) => (
              <div
                key={`task-${task.uuid}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/40 px-3.5 py-3"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-1" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-primary break-words">{task.title}</p>
                    <p className="text-xs text-text-muted">
                      Task · Removed {formatRelativeTime(task.deleted_at)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyUuid === task.uuid}
                  onClick={() => void handleRestore('task', task.uuid, task.title)}
                  className="btn-tactile-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </button>
              </div>
            ))}

          {(filter === 'all' || filter === 'habits') &&
            sortedHabits.map((habit) => (
              <div
                key={`habit-${habit.uuid}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/40 px-3.5 py-3"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <Flame className="h-4 w-4 shrink-0 text-orange-500 mt-1" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-primary break-words">
                      {habit.icon || '✨'} {habit.name}
                    </p>
                    <p className="text-xs text-text-muted">
                      Habit · {habit.archived_at && !habit.deleted_at ? 'Archived' : 'Removed'}{' '}
                      {formatRelativeTime(habit.deleted_at ?? habit.archived_at)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyUuid === habit.uuid}
                  onClick={() => void handleRestore('habit', habit.uuid, habit.name)}
                  className="btn-tactile-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </button>
              </div>
            ))}

          {(filter === 'all' || filter === 'money') && (
            <>
              {sortedTxs.map((tx) => {
                const cat = getCategoryMeta(tx.category);
                return (
                  <div
                    key={`tx-${tx.uuid}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/40 px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <IndianRupee className="h-4 w-4 shrink-0 text-amber-500 mt-1" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-text-primary break-words">
                          {cat.emoji} {tx.note || cat.label} ·{' '}
                          <PrivacyAmount paise={tx.amount_paise} showPlus={tx.type === 'income'} />
                        </p>
                        <p className="text-xs text-text-muted">
                          Cashbook · Removed {formatRelativeTime(tx.deleted_at)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyUuid === tx.uuid}
                      onClick={() => void handleRestore('tx', tx.uuid, tx.note || cat.label)}
                      className="btn-tactile-secondary shrink-0 px-3 py-1.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore</span>
                    </button>
                  </div>
                );
              })}

              {deletedBudgets.map((b) => (
                <div
                  key={`budget-${b.uuid}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/40 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-primary break-words">
                      Budget: {b.category} ({b.month_year})
                    </p>
                    <p className="text-xs text-text-muted">
                      Removed {formatRelativeTime(b.deleted_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyUuid === b.uuid}
                    onClick={() => void handleRestore('budget', b.uuid, `${b.category} budget`)}
                    className="btn-tactile-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restore</span>
                  </button>
                </div>
              ))}

              {deletedJars.map((jar) => (
                <div
                  key={`jar-${jar.uuid}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/40 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-primary break-words">
                      {jar.icon || '🏺'} {jar.name} Jar
                    </p>
                    <p className="text-xs text-text-muted">
                      Removed {formatRelativeTime(jar.deleted_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyUuid === jar.uuid}
                    onClick={() => void handleRestore('jar', jar.uuid, jar.name)}
                    className="btn-tactile-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restore</span>
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  );
}
