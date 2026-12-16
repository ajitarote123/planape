import { useState } from 'react';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import { Pencil, Repeat, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { PrivacyAmount } from '@/components/common/PrivacyAmount';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { MoneyEditSheet } from '@/components/money/MoneyEditSheet';
import { getCategoryMeta, PAYMENT_TAGS } from '@/constants/categories';
import { cn } from '@/lib/cn';
import { restoreTransactionLocal, softDeleteTransactionLocal } from '@/lib/db';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import type { TransactionItem } from '@/types';

interface MoneyTransactionListProps {
  transactions: TransactionItem[];
  isTier2: boolean;
}

function formatDayHeading(isoString: string): string {
  try {
    const parsed = parseISO(isoString);
    if (isToday(parsed)) return 'Today';
    if (isYesterday(parsed)) return 'Yesterday';
    return format(parsed, 'EEE, d MMM');
  } catch {
    return isoString.slice(0, 10);
  }
}

export function MoneyTransactionList({ transactions, isTier2 }: MoneyTransactionListProps) {
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);

  const handleDelete = async (tx: TransactionItem) => {
    await softDeleteTransactionLocal(tx.uuid);
    const label = tx.note || getCategoryMeta(tx.category).label;
    toast(
      (t) => (
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span>Removed &ldquo;{label}&rdquo;</span>
          <button
            type="button"
            onClick={() => {
              void restoreTransactionLocal(tx.uuid).then(() => {
                if (isCloudBacked) void syncWithCloud();
              });
              toast.dismiss(t.id);
              toast.success('Restored entry');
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
  };

  if (transactions.length === 0) {
    return (
      <div className="card-tactile p-8 text-center">
        <div className="mx-auto mb-3 flex justify-center">
          <PlanApeMascot mood="happy" outfit={activeOutfit} size="md" />
        </div>
        <h3 className="text-base font-extrabold text-text-primary">No entries yet this month</h3>
        <p className="mt-1 text-sm text-text-secondary">
          Log a chai, metro pass, or income entry above — every log stays AES-256 encrypted on your device.
        </p>
      </div>
    );
  }

  const grouped = new Map<string, TransactionItem[]>();
  const sorted = transactions
    .slice()
    .sort((a, b) => b.transacted_at.localeCompare(a.transacted_at) || b.created_at.localeCompare(a.created_at));

  for (const tx of sorted) {
    const dayKey = tx.transacted_at.slice(0, 10);
    const list = grouped.get(dayKey) ?? [];
    list.push(tx);
    grouped.set(dayKey, list);
  }

  return (
    <div className="space-y-4">
      {Array.from(grouped.entries()).map(([dayKey, items]) => {
        const dayExpense = items
          .filter((t) => t.type === 'expense')
          .reduce((sum, t) => sum + t.amount_paise, 0);

        return (
          <div key={dayKey} className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                {formatDayHeading(items[0].transacted_at)}
              </span>
              {dayExpense > 0 && (
                <span className="text-xs font-bold text-text-muted">
                  Spent <PrivacyAmount paise={dayExpense} />
                </span>
              )}
            </div>

            <div className="card-tactile divide-y divide-border overflow-hidden">
              {items.map((tx) => {
                const cat = getCategoryMeta(tx.category);
                const tag = PAYMENT_TAGS.find((p) => p.id === tx.payment_tag) ?? PAYMENT_TAGS[0];
                const isIncome = tx.type === 'income';

                return (
                  <div
                    key={tx.uuid}
                    className="flex items-center justify-between gap-2.5 px-3.5 sm:px-4 py-3 transition-colors hover:bg-bg-secondary/40"
                  >
                    <button
                      type="button"
                      onClick={() => setEditingTx(tx)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg"
                        style={{ backgroundColor: `${cat.color}20` }}
                      >
                        {cat.emoji}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-text-primary break-words leading-snug">
                          {tx.note || cat.label}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-text-muted">
                          <span>{cat.label}</span>
                          {isTier2 && (
                            <span className="rounded-md bg-bg-secondary px-1.5 py-0.5 text-[11px] font-extrabold text-text-secondary">
                              {tag.emoji} {tag.label}
                            </span>
                          )}
                          {tx.is_recurring && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                              <Repeat className="h-3 w-3" />
                              {tx.recurrence_rule ?? 'monthly'}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <PrivacyAmount
                        paise={tx.amount_paise}
                        showPlus={isIncome}
                        className={cn(
                          'text-sm font-extrabold mr-1',
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-text-primary',
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setEditingTx(tx)}
                        aria-label={`Edit ${tx.note || cat.label}`}
                        className="rounded-lg p-1.5 text-text-muted hover:bg-bg-secondary hover:text-accent-primary transition-colors"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(tx)}
                        aria-label={`Delete ${tx.note || cat.label}`}
                        className="rounded-lg p-1.5 text-text-muted hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <MoneyEditSheet
        transaction={editingTx}
        isTier2={isTier2}
        onClose={() => setEditingTx(null)}
      />
    </div>
  );
}
