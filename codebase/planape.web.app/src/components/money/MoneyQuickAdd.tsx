import { useState, type FormEvent } from 'react';
import { Plus, Repeat } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  CURRENCY_OPTIONS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  inferExpenseCategory,
  PAYMENT_TAGS,
} from '@/constants/categories';
import { MODULE_MAP } from '@/constants/modules';
import { getLevelFromXp } from '@/constants/rpg';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { cn } from '@/lib/cn';
import { safeRandomUuid } from '@/lib/crypto';
import { db, saveBudgetLocal, saveTransactionLocal } from '@/lib/db';
import { getCurrentMonthYear, getLocalIsoDate, parseMajorToPaise } from '@/lib/format';
import { syncModuleUnlock, syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import type { PaymentMethodTag, TransactionItem } from '@/types';

interface MoneyQuickAddProps {
  isTier2: boolean;
}

export function MoneyQuickAdd({ isTier2 }: MoneyQuickAddProps) {
  const currency = useMoneyStore((s) => s.currency);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const awardAction = useRpgStore((s) => s.awardAction);
  const level = useRpgStore((s) => s.level);
  const pushCelebration = useRpgStore((s) => s.pushCelebration);
  const recordAction = useProgressionStore((s) => s.recordAction);
  const pushNotification = useNotificationStore((s) => s.pushNotification);
  const { onCoinEarn, onUnlock, onError } = useSoundEffects();

  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [category, setCategory] = useState<string>('Food & Chai');
  const [paymentTag, setPaymentTag] = useState<PaymentMethodTag>('upi');
  const [dateInput, setDateInput] = useState<string>(() => getLocalIsoDate());
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceRule, setRecurrenceRule] = useState<'monthly' | 'weekly'>('monthly');
  const [submitting, setSubmitting] = useState(false);

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];
  const categories = txType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeSwitch = (nextType: 'expense' | 'income') => {
    setTxType(nextType);
    setCategory(nextType === 'expense' ? EXPENSE_CATEGORIES[0].id : INCOME_CATEGORIES[0].id);
  };

  const checkCategoryBudgetAlert = async (tx: TransactionItem) => {
    if (tx.type !== 'expense') return;
    const monthYear = tx.transacted_at.slice(0, 7) || getCurrentMonthYear();
    const budgets = await db.budgets
      .where('month_year')
      .equals(monthYear)
      .filter((b) => !b.deleted_at && b.category.toLowerCase() === tx.category.toLowerCase())
      .toArray();

    if (!budgets.length) return;
    const budget = budgets[0];
    const monthTxs = await db.transactions
      .filter(
        (t) =>
          !t.deleted_at &&
          t.type === 'expense' &&
          t.transacted_at.startsWith(monthYear) &&
          t.category.toLowerCase() === tx.category.toLowerCase(),
      )
      .toArray();
    const spent = monthTxs.reduce((sum, t) => sum + t.amount_paise, 0);
    if (budget.limit_paise > 0 && spent >= budget.limit_paise * 0.8 && !budget.alert_80_sent_at) {
      const nowIso = new Date().toISOString();
      await saveBudgetLocal({ ...budget, alert_80_sent_at: nowIso });
      const pct = Math.round((spent / budget.limit_paise) * 100);
      toast(`Heads up: ${tx.category} is at ${pct}% of its monthly budget!`, { icon: '⚠️' });
      pushNotification({
        title: `${tx.category} reached ${pct}%`,
        body: 'Monthly category budget crossed the 80% warning mark.',
        kind: 'budget',
        actionRoute: '/money',
      });
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const amountPaise = parseMajorToPaise(amountInput);
    if (amountPaise <= 0) {
      onError();
      toast.error('Enter an amount greater than 0');
      return;
    }

    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    const rect = submitBtn?.getBoundingClientRect();
    const coords = rect
      ? { x: rect.left + rect.width * 0.5, y: rect.top }
      : { x: window.innerWidth * 0.5, y: 180 };

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const trimmedNote = noteInput.trim();
      const resolvedCategory = isTier2
        ? category
        : trimmedNote
          ? inferExpenseCategory(trimmedNote)
          : 'Other';
      const resolvedType = isTier2 ? txType : 'expense';
      const resolvedDate = isTier2 && dateInput ? dateInput : getLocalIsoDate();

      const tx: TransactionItem = {
        uuid: safeRandomUuid(),
        type: resolvedType,
        amount_paise: amountPaise,
        category: resolvedCategory,
        payment_tag: isTier2 ? paymentTag : 'upi',
        note: trimmedNote || undefined,
        is_recurring: isTier2 ? isRecurring : false,
        recurrence_rule: isTier2 && isRecurring ? recurrenceRule : null,
        transacted_at: `${resolvedDate}T12:00:00.000Z`,
        created_at: nowIso,
        updated_at: nowIso,
        deleted_at: null,
      };

      await saveTransactionLocal(tx);
      await checkCategoryBudgetAlert(tx);

      const reward = awardAction('expense_log', tx.uuid, coords);
      onCoinEarn();

      const newlyUnlocked = recordAction('expense', reward.leveledUpTo ?? level);
      if (newlyUnlocked.length > 0) {
        onUnlock();
        for (const slug of newlyUnlocked) {
          const def = MODULE_MAP[slug];
          pushCelebration({
            kind: 'unlock',
            title: `${def.title} Unlocked!`,
            subtitle: def.description,
            unlockedModule: slug,
            rewardCoins: def.rewardCoins,
            rewardXp: def.rewardXp,
          });
          if (isCloudBacked) {
            void syncModuleUnlock({ slug, unlocked_via: 'milestone' });
          } else if (def.rewardCoins > 0 || def.rewardXp > 0) {
            const cur = useRpgStore.getState();
            const nextXp = cur.xp + def.rewardXp;
            useRpgStore.getState().hydrateRpgStats({
              coins: cur.coins + def.rewardCoins,
              xp: nextXp,
              level: getLevelFromXp(nextXp),
            });
          }
        }
      }

      if (isCloudBacked) {
        void syncWithCloud();
      }

      setAmountInput('');
      setNoteInput('');
      setIsRecurring(false);
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not save cashbook entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card-tactile p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-text-primary">
          {isTier2 ? 'Log Cashbook Entry' : 'Quick Daily Expense'}
        </h2>

        {isTier2 && (
          <div className="inline-flex rounded-xl border border-border bg-bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-extrabold transition-colors',
                txType === 'expense'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-extrabold transition-colors',
                txType === 'income'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              Income
            </button>
          </div>
        )}
      </div>

      {/* Primary Amount + Note Row */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[160px_1fr]">
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-extrabold text-text-muted">
            {currencyMeta.symbol}
          </span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="0"
            aria-label="Amount"
            required
            className="w-full rounded-2xl border border-border bg-bg-primary py-3 pl-9 pr-3 font-mono text-lg font-extrabold num-tabular text-text-primary placeholder:text-text-muted/60 focus:border-accent-primary focus:outline-none"
          />
        </div>

        <input
          type="text"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder={
            isTier2
              ? txType === 'expense'
                ? 'Chai & samosa, metro pass, Zepto order...'
                : 'Salary, freelance invoice, cashback...'
              : 'What was this for? (e.g. Chai ₹40, auto ride)'
          }
          aria-label="Transaction note"
          className="w-full rounded-2xl border border-border bg-bg-primary px-4 py-3 text-sm font-semibold text-text-primary placeholder:text-text-muted/70 focus:border-accent-primary focus:outline-none"
        />
      </div>

      {/* Tier 2 Rich Metadata Controls */}
      {isTier2 && (
        <div className="space-y-3 pt-1">
          {/* Categories */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-text-muted">
              Category
            </p>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const selected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all',
                      selected
                        ? 'border-accent-primary bg-accent-primary/15 text-accent-primary shadow-sm'
                        : 'border-border bg-bg-secondary/70 text-text-secondary hover:text-text-primary',
                    )}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Tag + Date + Recurring */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {PAYMENT_TAGS.map((tag) => {
                const selected = paymentTag === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setPaymentTag(tag.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors',
                      selected
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-border bg-bg-secondary/60 text-text-secondary hover:text-text-primary',
                    )}
                  >
                    <span>{tag.emoji}</span>
                    <span>{tag.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                aria-label="Transaction date"
                className="rounded-xl border border-border bg-bg-primary px-2.5 py-1 text-xs font-bold text-text-secondary focus:border-accent-primary focus:outline-none"
              />

              <button
                type="button"
                onClick={() => setIsRecurring((r) => !r)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors',
                  isRecurring
                    ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                    : 'border-border bg-bg-secondary/60 text-text-secondary hover:text-text-primary',
                )}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>Recurring</span>
              </button>

              {isRecurring && (
                <select
                  value={recurrenceRule}
                  onChange={(e) => setRecurrenceRule(e.target.value as 'monthly' | 'weekly')}
                  aria-label="Recurrence interval"
                  className="rounded-xl border border-border bg-bg-primary px-2 py-1 text-xs font-bold text-text-primary"
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="text-[11px] font-semibold text-text-muted">
          +10 XP &amp; +5 🪙 on log
        </span>
        <button
          type="submit"
          disabled={submitting}
          className="btn-tactile-primary px-5 py-2.5 text-sm"
        >
          <Plus className="h-4 w-4" />
          <span>{isTier2 ? (txType === 'income' ? 'Add Income' : 'Log Expense') : 'Log Spend'}</span>
        </button>
      </div>
    </form>
  );
}
