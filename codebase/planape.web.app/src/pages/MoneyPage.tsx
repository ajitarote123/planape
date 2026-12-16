import { useMemo, useState } from 'react';
import { addMonths, format, parseISO, subMonths } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  PiggyBank,
  ReceiptText,
  Sparkles,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { PrivacyAmount } from '@/components/common/PrivacyAmount';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { MoneyBudgetsPanel } from '@/components/money/MoneyBudgetsPanel';
import { exportTransactionsCsv } from '@/components/money/moneyCsv';
import { MoneyMonthlyCapBar } from '@/components/money/MoneyMonthlyCapBar';
import { MoneyQuickAdd } from '@/components/money/MoneyQuickAdd';
import { MoneySavingsJarsPanel } from '@/components/money/MoneySavingsJarsPanel';
import { MoneyTransactionList } from '@/components/money/MoneyTransactionList';
import { PAYMENT_TAGS } from '@/constants/categories';
import { getEffectiveActionThreshold, MODULE_MAP } from '@/constants/modules';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { userApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { db } from '@/lib/db';
import { getCurrentMonthYear } from '@/lib/format';
import { markSettingsDirty } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useThemeStore } from '@/store/themeStore';
import type { PaymentMethodTag } from '@/types';

type CashbookTab = 'ledger' | 'budgets' | 'jars';

export function MoneyPage() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const powerMode = useProgressionStore((s) => s.powerMode);
  const totalActionsCount = useProgressionStore((s) => s.totalActionsCount);
  const moneyTier = useMoneyStore((s) => s.moneyTier);
  const setMoneyTier = useMoneyStore((s) => s.setMoneyTier);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const { onUnlock } = useSoundEffects();

  const [monthYear, setMonthYear] = useState<string>(() => getCurrentMonthYear());
  const [activeTab, setActiveTab] = useState<CashbookTab>('ledger');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [tagFilter, setTagFilter] = useState<'all' | PaymentMethodTag>('all');

  const moneyUnlocked = isUnlocked('money');
  const stage5Unlocked = isUnlocked('community');
  const isTier2 = moneyTier === 2 || stage5Unlocked;

  const allTransactions = useLiveQuery(
    () => db.transactions.filter((t) => !t.deleted_at).toArray(),
    [],
    [],
  );
  const allBudgets = useLiveQuery(
    () => db.budgets.filter((b) => !b.deleted_at).toArray(),
    [],
    [],
  );
  const allJars = useLiveQuery(
    () => db.savings_jars.filter((j) => !j.deleted_at).toArray(),
    [],
    [],
  );
  const removedMoneyCount = useLiveQuery(
    async () => {
      const [txs, buds, jars] = await Promise.all([
        db.transactions.filter((t) => Boolean(t.deleted_at)).count(),
        db.budgets.filter((b) => Boolean(b.deleted_at)).count(),
        db.savings_jars.filter((j) => Boolean(j.deleted_at)).count(),
      ]);
      return txs + buds + jars;
    },
    [],
    0,
  );

  const monthTransactions = useMemo(
    () => allTransactions.filter((t) => t.transacted_at.startsWith(monthYear)),
    [allTransactions, monthYear],
  );

  const monthBudgets = useMemo(
    () => allBudgets.filter((b) => b.month_year === monthYear),
    [allBudgets, monthYear],
  );

  const filteredTransactions = useMemo(() => {
    return monthTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (tagFilter !== 'all' && tx.payment_tag !== tagFilter) return false;
      return true;
    });
  }, [monthTransactions, typeFilter, tagFilter]);

  const { totalIncomePaise, totalExpensePaise, netPaise } = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of monthTransactions) {
      if (tx.type === 'income') income += tx.amount_paise;
      else expense += tx.amount_paise;
    }
    return {
      totalIncomePaise: income,
      totalExpensePaise: expense,
      netPaise: income - expense,
    };
  }, [monthTransactions]);

  const monthLabel = useMemo(() => {
    try {
      return format(parseISO(`${monthYear}-01`), 'MMMM yyyy');
    } catch {
      return monthYear;
    }
  }, [monthYear]);

  const shiftMonth = (delta: number) => {
    const parsed = parseISO(`${monthYear}-01`);
    const next = delta > 0 ? addMonths(parsed, delta) : subMonths(parsed, Math.abs(delta));
    setMonthYear(format(next, 'yyyy-MM'));
  };

  const handleUpgradeToCashbook = () => {
    setMoneyTier(2);
    onUnlock();
    toast.success('Full Everyday Cashbook unlocked!');
    if (isCloudBacked) {
      void userApi.updateProfile({ money_tier: 2 }).catch(() => {
        markSettingsDirty();
      });
    } else {
      markSettingsDirty();
    }
  };

  const handleExportCsv = () => {
    const rows = isTier2 ? filteredTransactions : monthTransactions;
    if (!rows.length) {
      toast.error('No transactions in this view to export.');
      return;
    }
    exportTransactionsCsv(rows, `planape-${monthYear}`);
    toast.success(`Exported ${rows.length} entries as UTF-8 CSV`);
  };

  if (!moneyUnlocked) {
    const def = MODULE_MAP.money;
    const target = Math.max(1, getEffectiveActionThreshold(def, powerMode));
    const current = Math.min(totalActionsCount, target);
    const pct = Math.min(100, Math.round((current / target) * 100));

    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="card-tactile p-6 text-center space-y-4">
          <div className="mx-auto flex justify-center">
            <PlanApeMascot mood="focus" outfit={activeOutfit} size="lg" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-700 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            Stage {def.stage} Locked
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-text-primary">{def.title}</h1>
            <p className="mt-1 text-sm text-text-secondary">{def.description}</p>
          </div>

          <div className="rounded-2xl border border-border bg-bg-secondary/60 p-4 text-left space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="text-text-secondary">Unlock Milestone: {def.unlockHint}</span>
              <span className="font-mono text-accent-primary">
                {current}/{target} actions
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-card">
              <div
                className="h-full rounded-full bg-accent-primary transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[11px] font-semibold text-text-muted">
              Tip: Type an expense like &ldquo;₹250 lunch&rdquo; in Today to trigger a 1-tap Smart Unlock!
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link to="/" className="btn-tactile-primary flex-1">
              <span>Complete Tasks on Today</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/settings" className="btn-tactile-secondary flex-1">
              <span>Power Mode in Settings</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-text-primary">Money</h1>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-extrabold',
                isTier2
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-bg-secondary text-text-secondary',
              )}
            >
              {isTier2 ? 'Full Cashbook' : 'Simple Expense Log'}
            </span>
          </div>
          <p className="text-xs font-semibold text-text-muted">
            {isTier2
              ? 'Income, expenses, UPI/Cash tags, 80% category budgets, Savings Jars & CSV.'
              : 'Ultra-minimal daily expense log with private monthly cap.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Month Switcher */}
          <div className="inline-flex items-center gap-1 rounded-2xl border border-border bg-bg-card px-2 py-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="rounded-lg p-1 text-text-secondary hover:bg-bg-secondary"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[92px] text-center font-mono text-xs font-extrabold text-text-primary">
              {monthYear}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="rounded-lg p-1 text-text-secondary hover:bg-bg-secondary"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {isTier2 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-tactile-secondary px-3 py-2 text-xs"
              title="Export UTF-8 CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV Export</span>
            </button>
          )}
        </div>
      </div>

      {/* Monthly Spend Limit Bar + Privacy Blur */}
      <MoneyMonthlyCapBar spentPaise={totalExpensePaise} monthLabel={monthLabel} />

      {/* Tier 1 -> Tier 2 Upgrade Banner */}
      {!isTier2 && (
        <div className="card-tactile border-amber-500/35 bg-amber-500/5 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-text-primary">
                Ready for Income, Budgets &amp; Savings Jars?
              </p>
              <p className="text-xs text-text-secondary">
                Upgrade anytime (or automatically at Stage 5) for UPI/Cash/Card/Bank tags, 80% budget alerts &amp; CSV export.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleUpgradeToCashbook}
            className="btn-tactile-gold shrink-0 px-4 py-2.5 text-xs"
          >
            <Sparkles className="h-4 w-4" />
            <span>Upgrade to Full Cashbook</span>
          </button>
        </div>
      )}

      {/* Tier 2 Net Cashflow Strip & Sub-tabs */}
      {isTier2 && (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="card-tactile p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Income
              </p>
              <PrivacyAmount
                paise={totalIncomePaise}
                showPlus
                className="mt-1 block text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400"
              />
            </div>
            <div className="card-tactile p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Expenses
              </p>
              <PrivacyAmount
                paise={totalExpensePaise}
                className="mt-1 block text-base sm:text-lg font-extrabold text-rose-600 dark:text-rose-400"
              />
            </div>
            <div className="card-tactile p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                Net Cashflow
              </p>
              <PrivacyAmount
                paise={netPaise}
                showPlus={netPaise > 0}
                className={cn(
                  'mt-1 block text-base sm:text-lg font-extrabold',
                  netPaise >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400',
                )}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-2xl border border-border bg-bg-card p-1">
              {(
                [
                  { id: 'ledger', label: 'Cashbook Ledger', icon: ReceiptText },
                  { id: 'budgets', label: 'Category Budgets', icon: Wallet },
                  { id: 'jars', label: 'Savings Jars', icon: PiggyBank },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all',
                      active
                        ? 'bg-accent-primary text-white shadow-sm'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Main Content */}
      {(!isTier2 || activeTab === 'ledger') && (
        <div className="space-y-4">
          <MoneyQuickAdd isTier2={isTier2} />

          {isTier2 && monthTransactions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'expense', 'income'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setTypeFilter(kind)}
                    className={cn(
                      'rounded-xl border px-2.5 py-1 text-xs font-bold capitalize transition-colors',
                      typeFilter === kind
                        ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                        : 'border-border bg-bg-card text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {kind}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTagFilter('all')}
                  className={cn(
                    'rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors',
                    tagFilter === 'all'
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'border-border bg-bg-card text-text-secondary',
                  )}
                >
                  All Tags
                </button>
                {PAYMENT_TAGS.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setTagFilter(tag.id)}
                    className={cn(
                      'rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors',
                      tagFilter === tag.id
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-border bg-bg-card text-text-secondary',
                    )}
                  >
                    {tag.emoji} {tag.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <MoneyTransactionList
            transactions={isTier2 ? filteredTransactions : monthTransactions}
            isTier2={isTier2}
          />
        </div>
      )}

      {isTier2 && activeTab === 'budgets' && (
        <MoneyBudgetsPanel
          monthYear={monthYear}
          budgets={monthBudgets}
          monthTransactions={monthTransactions}
        />
      )}

      {isTier2 && activeTab === 'jars' && <MoneySavingsJarsPanel jars={allJars} />}

      {removedMoneyCount > 0 && (
        <div className="flex justify-center pt-1">
          <Link
            to="/settings?tab=data"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-card px-3.5 py-1.5 text-sm font-bold text-text-secondary hover:text-text-primary transition-colors"
          >
            <ArchiveRestore className="h-4 w-4 text-indigo-500" />
            <span>Removed Cashbook Entries ({removedMoneyCount})</span>
          </Link>
        </div>
      )}
    </div>
  );
}
