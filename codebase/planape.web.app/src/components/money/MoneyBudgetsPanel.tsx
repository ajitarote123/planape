import { useState, type FormEvent } from 'react';
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { PrivacyAmount } from '@/components/common/PrivacyAmount';
import { CURRENCY_OPTIONS, EXPENSE_CATEGORIES, getCategoryMeta } from '@/constants/categories';
import { cn } from '@/lib/cn';
import { safeRandomUuid } from '@/lib/crypto';
import { restoreBudgetLocal, saveBudgetLocal } from '@/lib/db';
import { parseMajorToPaise } from '@/lib/format';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import type { BudgetItem, TransactionItem } from '@/types';

interface MoneyBudgetsPanelProps {
  monthYear: string;
  budgets: BudgetItem[];
  monthTransactions: TransactionItem[];
}

export function MoneyBudgetsPanel({
  monthYear,
  budgets,
  monthTransactions,
}: MoneyBudgetsPanelProps) {
  const currency = useMoneyStore((s) => s.currency);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const [selectedCategory, setSelectedCategory] = useState<string>(EXPENSE_CATEGORIES[0].id);
  const [limitInput, setLimitInput] = useState('');

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];

  const handleSaveBudget = async (e: FormEvent) => {
    e.preventDefault();
    const limitPaise = parseMajorToPaise(limitInput);
    if (limitPaise <= 0) {
      toast.error('Enter a category limit greater than 0.');
      return;
    }

    try {
      const existing = budgets.find(
        (b) => b.category.toLowerCase() === selectedCategory.toLowerCase() && b.month_year === monthYear,
      );
      const now = new Date().toISOString();
      await saveBudgetLocal({
        uuid: existing?.uuid ?? safeRandomUuid(),
        category: selectedCategory,
        limit_paise: limitPaise,
        month_year: monthYear,
        alert_80_sent_at: null,
        created_at: existing?.created_at ?? now,
        updated_at: now,
        deleted_at: null,
      });
      setLimitInput('');
      toast.success(`Saved ${selectedCategory} budget`);
      if (isCloudBacked) {
        void syncWithCloud();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save budget.');
    }
  };

  const handleDeleteBudget = async (b: BudgetItem) => {
    try {
      await saveBudgetLocal({ ...b, deleted_at: new Date().toISOString() });
      toast(
        (t) => (
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span>Removed {b.category} budget</span>
            <button
              type="button"
              onClick={() => {
                void restoreBudgetLocal(b.uuid).then(() => {
                  if (isCloudBacked) void syncWithCloud();
                });
                toast.dismiss(t.id);
              }}
              className="font-extrabold text-emerald-600 dark:text-emerald-400 underline"
            >
              Undo
            </button>
          </div>
        ),
        { duration: 5000 },
      );
      if (isCloudBacked) {
        void syncWithCloud();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove budget.');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSaveBudget} className="card-tactile p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="text-sm font-extrabold text-text-primary">Set Monthly Category Budget</h3>
          <p className="text-xs text-text-secondary">
            Get an automatic 80% warning badge before a category overshoots.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_150px_auto]">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Budget category"
            className="rounded-2xl border border-border bg-bg-primary px-3 py-2.5 text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.emoji} {cat.label}
              </option>
            ))}
          </select>

          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-text-muted">
              {currencyMeta.symbol}
            </span>
            <input
              type="number"
              min="1"
              step="any"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              placeholder="3000"
              aria-label="Budget cap amount"
              required
              className="w-full rounded-2xl border border-border bg-bg-primary py-2.5 pl-8 pr-3 font-mono text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
            />
          </div>

          <button type="submit" className="btn-tactile-primary px-4 py-2.5 text-xs">
            <Plus className="h-4 w-4" />
            <span>Save Cap</span>
          </button>
        </div>
      </form>

      {budgets.length === 0 ? (
        <div className="card-tactile p-6 text-center text-xs text-text-secondary">
          No category budgets set for {monthYear} yet. Add one above (like Food &amp; Chai or Travel &amp; Metro).
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {budgets.map((budget) => {
            const meta = getCategoryMeta(budget.category);
            const spent = monthTransactions
              .filter(
                (t) =>
                  t.type === 'expense' &&
                  t.category.toLowerCase() === budget.category.toLowerCase(),
              )
              .reduce((sum, t) => sum + t.amount_paise, 0);
            const ratio = budget.limit_paise > 0 ? spent / budget.limit_paise : 0;
            const pct = Math.min(100, Math.round(ratio * 100));
            const isOver = ratio >= 1;
            const isWarning80 = !isOver && ratio >= 0.8;

            return (
              <div key={budget.uuid} className="card-tactile p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-base"
                      style={{ backgroundColor: `${meta.color}20` }}
                    >
                      {meta.emoji}
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-text-primary">{meta.label}</p>
                      <p className="text-xs font-semibold text-text-muted">
                        <PrivacyAmount paise={spent} /> / <PrivacyAmount paise={budget.limit_paise} />
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(isOver || isWarning80) && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold',
                          isOver
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                        )}
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {isOver ? 'Over Budget' : '80%+ Warning'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(budget.category);
                        setLimitInput(String(budget.limit_paise / 100));
                      }}
                      aria-label={`Edit ${meta.label} budget`}
                      className="rounded-lg p-1 text-text-muted hover:text-accent-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteBudget(budget)}
                      aria-label={`Remove ${meta.label} budget`}
                      className="rounded-lg p-1 text-text-muted hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-secondary">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      isOver ? 'bg-rose-500' : isWarning80 ? 'bg-amber-500' : 'bg-accent-primary',
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex justify-between text-[11px] font-bold text-text-muted">
                  <span>{Math.round(ratio * 100)}% used</span>
                  <span>
                    {spent >= budget.limit_paise ? (
                      <>
                        Over by <PrivacyAmount paise={spent - budget.limit_paise} />
                      </>
                    ) : (
                      <>
                        <PrivacyAmount paise={budget.limit_paise - spent} /> left
                      </>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
