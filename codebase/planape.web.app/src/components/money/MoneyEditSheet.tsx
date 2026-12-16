import { useEffect, useState, type FormEvent } from 'react';
import { Repeat, X } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  CURRENCY_OPTIONS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_TAGS,
} from '@/constants/categories';
import { cn } from '@/lib/cn';
import { saveTransactionLocal } from '@/lib/db';
import { parseMajorToPaise } from '@/lib/format';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import type { PaymentMethodTag, TransactionItem } from '@/types';

interface MoneyEditSheetProps {
  transaction: TransactionItem | null;
  isTier2: boolean;
  onClose: () => void;
}

export function MoneyEditSheet({ transaction, isTier2, onClose }: MoneyEditSheetProps) {
  const currency = useMoneyStore((s) => s.currency);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);

  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [category, setCategory] = useState<string>('Food & Chai');
  const [paymentTag, setPaymentTag] = useState<PaymentMethodTag>('upi');
  const [dateInput, setDateInput] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceRule, setRecurrenceRule] = useState<'monthly' | 'weekly'>('monthly');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!transaction) return;
    setTxType(transaction.type);
    setAmountInput(String(transaction.amount_paise / 100));
    setNoteInput(transaction.note ?? '');
    setCategory(transaction.category);
    setPaymentTag(transaction.payment_tag ?? 'upi');
    setDateInput(transaction.transacted_at.slice(0, 10));
    setIsRecurring(Boolean(transaction.is_recurring));
    setRecurrenceRule(
      transaction.recurrence_rule === 'weekly' ? 'weekly' : 'monthly',
    );
  }, [transaction]);

  if (!transaction) return null;

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];
  const categories = txType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const amountPaise = parseMajorToPaise(amountInput);
    if (amountPaise <= 0) {
      toast.error('Enter an amount greater than 0');
      return;
    }

    setSaving(true);
    try {
      const resolvedDate = dateInput || transaction.transacted_at.slice(0, 10);
      await saveTransactionLocal({
        ...transaction,
        type: isTier2 ? txType : transaction.type,
        amount_paise: amountPaise,
        category,
        payment_tag: paymentTag,
        note: noteInput.trim() || undefined,
        is_recurring: isTier2 ? isRecurring : transaction.is_recurring,
        recurrence_rule: isTier2 && isRecurring ? recurrenceRule : null,
        transacted_at: `${resolvedDate}T12:00:00.000Z`,
      });
      toast.success('Cashbook entry updated');
      if (isCloudBacked) {
        void syncWithCloud();
      }
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="sheet-backdrop z-[105]"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Cashbook Entry"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form onSubmit={handleSubmit} className="sheet-panel space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-text-primary">Edit Cashbook Entry</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-xl p-2 text-text-muted hover:bg-bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isTier2 && (
          <div className="inline-flex w-full rounded-xl border border-border bg-bg-secondary p-1">
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                if (!EXPENSE_CATEGORIES.some((c) => c.id === category)) {
                  setCategory(EXPENSE_CATEGORIES[0].id);
                }
              }}
              className={cn(
                'flex-1 rounded-lg py-2 text-sm font-extrabold transition-colors',
                txType === 'expense' ? 'bg-rose-500 text-white' : 'text-text-secondary',
              )}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('income');
                if (!INCOME_CATEGORIES.some((c) => c.id === category)) {
                  setCategory(INCOME_CATEGORIES[0].id);
                }
              }}
              className={cn(
                'flex-1 rounded-lg py-2 text-sm font-extrabold transition-colors',
                txType === 'income' ? 'bg-emerald-500 text-white' : 'text-text-secondary',
              )}
            >
              Income
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-text-muted">Amount</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-text-muted">
                {currencyMeta.symbol}
              </span>
              <input
                type="number"
                step="any"
                min="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
                className="w-full rounded-2xl border border-border bg-bg-primary py-2.5 pl-8 pr-3 font-mono text-base sm:text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-text-muted">Date</label>
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              required
              className="w-full rounded-2xl border border-border bg-bg-primary px-3 py-2.5 text-base sm:text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-text-muted">Note</label>
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="e.g. Metro pass, lunch..."
            maxLength={140}
            className="w-full rounded-2xl border border-border bg-bg-primary px-3.5 py-2.5 text-base sm:text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-text-muted">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-2xl border border-border bg-bg-primary px-3 py-2.5 text-base sm:text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.label}
              </option>
            ))}
          </select>
        </div>

        {isTier2 && (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-text-muted">Payment Method</label>
              <div className="grid grid-cols-4 gap-1.5">
                {PAYMENT_TAGS.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setPaymentTag(tag.id)}
                    className={cn(
                      'rounded-xl border px-2 py-2 text-xs font-extrabold transition-colors',
                      paymentTag === tag.id
                        ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                        : 'border-border bg-bg-secondary text-text-secondary',
                    )}
                  >
                    {tag.emoji} {tag.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsRecurring((r) => !r)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold',
                  isRecurring
                    ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                    : 'border-border bg-bg-secondary text-text-secondary',
                )}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>Recurring</span>
              </button>

              {isRecurring && (
                <select
                  value={recurrenceRule}
                  onChange={(e) =>
                    setRecurrenceRule(e.target.value === 'weekly' ? 'weekly' : 'monthly')
                  }
                  className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm font-bold text-text-primary"
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              )}
            </div>
          </>
        )}

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile-secondary flex-1 py-3 text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-tactile-primary flex-1 py-3 text-sm"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
