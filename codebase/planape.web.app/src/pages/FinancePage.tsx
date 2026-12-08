import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDownLeft, ArrowUpRight, Download, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import { PrivacyAmount } from '@/components/finance/PrivacyAmount';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/constants/categories';
import { db } from '@/lib/db';
import { formatInr } from '@/lib/format';
import { recordGamificationEvent, syncPendingQueue } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useGamificationStore } from '@/store/gamificationStore';
import type { PaymentMethod, TransactionRecord } from '@/types';

const PAYMENT_METHODS: PaymentMethod[] = ['upi', 'bank', 'card', 'cash'];

export function FinancePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isGuest = useAuthStore((s) => s.isGuest);
  const { awardGeneric } = useGamificationStore();

  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [note, setNote] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);

  const [budgetCat, setBudgetCat] = useState<string>(EXPENSE_CATEGORIES[2]);
  const [budgetInr, setBudgetInr] = useState('');
  const currentMonth = format(new Date(), 'yyyy-MM');

  useEffect(() => {
    const prefill = searchParams.get('amount');
    if (prefill) {
      setAmountInput(prefill);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const transactions =
    useLiveQuery(
      () => db.transactions.filter((t) => !t.deletedAt).reverse().sortBy('transactedAt'),
      [],
    ) || [];

  const budgets =
    useLiveQuery(
      () =>
        db.budgets
          .filter((b) => !b.deletedAt && b.monthYear === currentMonth)
          .toArray(),
      [currentMonth],
    ) || [];

  const scheduleSync = () => {
    if (!isGuest) void syncPendingQueue();
  };

  const handleTypeSwitch = (nextType: 'income' | 'expense') => {
    setType(nextType);
    setCategory(nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const rupees = Number(amountInput.replace(/,/g, ''));
    if (Number.isNaN(rupees) || rupees <= 0) {
      toast.error('Enter a valid amount in ₹');
      return;
    }

    const amountPaise = Math.round(rupees * 100);
    const now = new Date().toISOString();
    const txUuid = crypto.randomUUID();

    await db.transactions.put({
      uuid: txUuid,
      type,
      amountPaise,
      category,
      paymentMethod,
      note: note.trim() || null,
      isRecurring,
      recurrenceRule: isRecurring ? 'monthly' : null,
      transactedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    });

    awardGeneric(3, 5, true);
    await recordGamificationEvent('transaction_logged', txUuid);

    if (type === 'expense') {
      const catBudget = budgets.find((b) => b.category === category);
      if (catBudget && catBudget.amountPaise > 0) {
        const spentBefore = transactions
          .filter(
            (t) =>
              t.type === 'expense' &&
              t.category === category &&
              t.transactedAt.startsWith(currentMonth),
          )
          .reduce((sum, t) => sum + t.amountPaise, 0);
        const pct = Math.round(((spentBefore + amountPaise) / catBudget.amountPaise) * 100);
        if (pct >= 80) {
          toast(`⚠️ ${category} budget is at ${pct}% (${formatInr(spentBefore + amountPaise)})`);
        }
      }
    }

    setAmountInput('');
    setNote('');
    setIsRecurring(false);
    toast.success(`Logged ${formatInr(amountPaise)} (+3 🪙)`);
    scheduleSync();
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const rupees = Number(budgetInr);
    if (Number.isNaN(rupees) || rupees <= 0) return;

    const existing = budgets.find((b) => b.category === budgetCat);
    const now = new Date().toISOString();

    await db.budgets.put({
      uuid: existing?.uuid ?? crypto.randomUUID(),
      category: budgetCat,
      amountPaise: Math.round(rupees * 100),
      monthYear: currentMonth,
      updatedAt: now,
      syncStatus: 'pending',
    });

    setBudgetInr('');
    toast.success(`Budget set for ${budgetCat}`);
    scheduleSync();
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Type', 'Category', 'Payment Method', 'Amount (INR)', 'Note'];
    const lines = transactions.map((t) =>
      [
        format(new Date(t.transactedAt), 'yyyy-MM-dd HH:mm'),
        t.type,
        `"${t.category.replace(/"/g, '""')}"`,
        t.paymentMethod || '',
        (t.amountPaise / 100).toFixed(2),
        `"${(t.note || '').replace(/"/g, '""')}"`,
      ].join(','),
    );
    const csv = `\uFEFF${[header.join(','), ...lines].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `planape-cashbook-${currentMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported');
  };

  const deleteTransaction = async (tx: TransactionRecord) => {
    const now = new Date().toISOString();
    await db.transactions.update(tx.uuid, {
      deletedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    });
    scheduleSync();
  };

  const monthTx = transactions.filter((t) => t.transactedAt.startsWith(currentMonth));
  const incomePaise = monthTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amountPaise, 0);
  const expensePaise = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amountPaise, 0);
  const netPaise = incomePaise - expensePaise;
  const savingsRate = incomePaise > 0 ? Math.round((netPaise / incomePaise) * 100) : 0;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Monthly P&L Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-border bg-bg-card p-4">
          <p className="text-xs text-text-muted">Income ({currentMonth})</p>
          <p className="mt-1 text-lg font-extrabold text-emerald-500">
            <PrivacyAmount paise={incomePaise} />
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg-card p-4">
          <p className="text-xs text-text-muted">Expenses</p>
          <p className="mt-1 text-lg font-extrabold text-rose-500">
            <PrivacyAmount paise={expensePaise} />
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg-card p-4">
          <p className="text-xs text-text-muted">Net Cashflow</p>
          <p className="mt-1 text-lg font-extrabold">
            <PrivacyAmount paise={netPaise} />
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg-card p-4">
          <p className="text-xs text-text-muted">Savings Rate</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-accent-primary">
            {savingsRate}%
          </p>
        </div>
      </div>

      {/* 3-Tap Quick Entry */}
      <form
        onSubmit={handleAddTransaction}
        className="space-y-4 rounded-2xl border border-border bg-bg-card p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-border bg-bg-primary p-1">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                type === 'expense' ? 'bg-rose-500 text-white' : 'text-text-secondary'
              }`}
            >
              - Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                type === 'income' ? 'bg-emerald-500 text-white' : 'text-text-secondary'
              }`}
            >
              + Income
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-bg-primary px-3 py-1.5 text-xs font-semibold hover:bg-bg-secondary"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <span className="absolute left-3.5 top-2.5 font-mono text-sm font-bold text-text-muted">
              ₹
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="Amount in INR"
              className="w-full rounded-xl border border-border bg-bg-primary py-2.5 pl-8 pr-3 font-mono text-sm font-bold outline-none focus:border-accent-primary"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-border bg-bg-primary px-3 py-2.5 text-xs font-semibold outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. AWS, Client A)"
            className="rounded-xl border border-border bg-bg-primary px-3.5 py-2.5 text-xs outline-none focus:border-accent-primary"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PAYMENT_METHODS.map((pm) => (
              <button
                key={pm}
                type="button"
                onClick={() => setPaymentMethod(pm)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase ${
                  paymentMethod === pm
                    ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                    : 'border-border bg-bg-primary text-text-secondary'
                }`}
              >
                {pm}
              </button>
            ))}

            <label className="ml-2 flex cursor-pointer items-center gap-1.5 text-xs text-text-secondary">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="rounded accent-accent-primary"
              />
              <span>Monthly recurring</span>
            </label>
          </div>

          <button
            type="submit"
            className="flex items-center gap-1 rounded-xl bg-accent-primary px-5 py-2.5 text-xs font-bold text-white hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>Save Entry</span>
          </button>
        </div>
      </form>

      {/* Monthly Category Budgets */}
      <section className="rounded-2xl border border-border bg-bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Monthly Category Budgets</h2>
          <form onSubmit={handleSaveBudget} className="flex flex-wrap items-center gap-2">
            <select
              value={budgetCat}
              onChange={(e) => setBudgetCat(e.target.value)}
              className="rounded-xl border border-border bg-bg-primary px-2.5 py-1.5 text-xs font-semibold outline-none"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="100"
              value={budgetInr}
              onChange={(e) => setBudgetInr(e.target.value)}
              placeholder="Limit ₹"
              className="w-28 rounded-xl border border-border bg-bg-primary px-2.5 py-1.5 font-mono text-xs outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-bg-secondary px-3 py-1.5 text-xs font-bold hover:opacity-90"
            >
              Set Limit
            </button>
          </form>
        </div>

        {budgets.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {budgets.map((b) => {
              const spent = monthTx
                .filter((t) => t.type === 'expense' && t.category === b.category)
                .reduce((sum, t) => sum + t.amountPaise, 0);
              const pct = b.amountPaise > 0 ? Math.min(100, Math.round((spent / b.amountPaise) * 100)) : 0;
              const barColor =
                pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500';

              return (
                <div key={b.uuid} className="rounded-xl border border-border bg-bg-primary p-3">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{b.category}</span>
                    <span>
                      <PrivacyAmount paise={spent} /> / <PrivacyAmount paise={b.amountPaise} />
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-bg-secondary">
                    <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Transaction Feed */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
          Recent Transactions ({transactions.length})
        </h2>
        {transactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-text-muted">
            Log your first freelance payment or UPI spend above.
          </div>
        ) : (
          transactions.map((tx) => (
            <div
              key={tx.uuid}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg-card px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    tx.type === 'income'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-rose-500/15 text-rose-500'
                  }`}
                >
                  {tx.type === 'income' ? (
                    <ArrowDownLeft className="h-4 w-4" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-bold">{tx.category}</p>
                  <p className="text-[11px] text-text-muted">
                    {format(new Date(tx.transactedAt), 'd MMM, h:mm a')}
                    {tx.paymentMethod ? ` • ${tx.paymentMethod.toUpperCase()}` : ''}
                    {tx.note ? ` • ${tx.note}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <PrivacyAmount
                  paise={tx.amountPaise}
                  className={`text-sm font-extrabold ${
                    tx.type === 'income' ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => deleteTransaction(tx)}
                  className="text-text-muted hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
