import { format, subMonths } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PrivacyAmount } from '@/components/finance/PrivacyAmount';
import { db } from '@/lib/db';
import { useModuleStore } from '@/store/moduleStore';
import { useThemeStore } from '@/store/themeStore';

const PIE_COLORS = ['#10B981', '#F59E0B', '#F43F5E', '#6366F1', '#06B6D4', '#8B5CF6'];

export function DashboardPage() {
  const unlocked = useModuleStore((s) => s.unlocked);
  const privacyBlur = useThemeStore((s) => s.privacyBlur);

  const tasks = useLiveQuery(() => db.tasks.filter((t) => !t.deletedAt).toArray(), []) || [];
  const habits = useLiveQuery(() => db.habits.filter((h) => !h.deletedAt).toArray(), []) || [];
  const habitLogs =
    useLiveQuery(() => db.habitLogs.filter((l) => !l.deletedAt).toArray(), []) || [];
  const transactions =
    useLiveQuery(() => db.transactions.filter((t) => !t.deletedAt).toArray(), []) || [];

  const currentMonth = format(new Date(), 'yyyy-MM');
  const monthTx = transactions.filter((t) => t.transactedAt.startsWith(currentMonth));
  const incomePaise = monthTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amountPaise, 0);
  const expensePaise = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amountPaise, 0);
  const savingsRate =
    incomePaise > 0 ? Math.round(((incomePaise - expensePaise) / incomePaise) * 100) : 0;

  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const taskCompletionPct =
    tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

  // 6-Month Bar & Savings Rate Series
  const sixMonths = Array.from({ length: 6 }, (_, i) => {
    const d = subMonths(new Date(), 5 - i);
    const key = format(d, 'yyyy-MM');
    const label = format(d, 'MMM');
    const items = transactions.filter((t) => t.transactedAt.startsWith(key));
    const inc = Math.round(
      items.filter((t) => t.type === 'income').reduce((s, t) => s + t.amountPaise, 0) / 100,
    );
    const exp = Math.round(
      items.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amountPaise, 0) / 100,
    );
    const rate = inc > 0 ? Math.round(((inc - exp) / inc) * 100) : 0;
    return { month: label, income: inc, expense: exp, savingsRate: rate };
  });

  // Expense Category Donut Data
  const categoryMap = new Map<string, number>();
  for (const tx of monthTx.filter((t) => t.type === 'expense')) {
    categoryMap.set(tx.category, (categoryMap.get(tx.category) ?? 0) + tx.amountPaise / 100);
  }
  const donutData = Array.from(categoryMap.entries())
    .map(([name, value]) => ({ name, value: Math.round(value) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const showFinanceCharts = unlocked.includes('finance');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold">Analytics Dashboard</h1>
        <p className="text-xs text-text-secondary">
          Live graphical overview computed straight from your local + synced records.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-bg-card p-4">
          <p className="text-xs text-text-muted">Tasks Completed</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-accent-primary">
            {completedTasks}/{tasks.length}
          </p>
          <p className="mt-1 text-[11px] text-text-secondary">{taskCompletionPct}% completion rate</p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-card p-4">
          <p className="text-xs text-text-muted">Active Habits</p>
          <p className="mt-1 font-mono text-2xl font-extrabold">{habits.length}</p>
          <p className="mt-1 text-[11px] text-text-secondary">{habitLogs.length} total check-ins</p>
        </div>

        {showFinanceCharts && (
          <>
            <div className="rounded-2xl border border-border bg-bg-card p-4">
              <p className="text-xs text-text-muted">This Month Income</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-500">
                <PrivacyAmount paise={incomePaise} />
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-bg-card p-4">
              <p className="text-xs text-text-muted">Savings Rate</p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-accent-gold">
                {savingsRate}%
              </p>
            </div>
          </>
        )}
      </div>

      {showFinanceCharts && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* 6-Month Grouped Bar */}
          <div className="rounded-2xl border border-border bg-bg-card p-5">
            <h2 className="text-sm font-bold">Income vs. Expense (Last 6 Months)</h2>
            <div className={`mt-4 h-64 w-full ${privacyBlur ? 'privacy-blur' : ''}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sixMonths}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="income" name="Income (₹)" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Expense (₹)" fill="#F43F5E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Expense Breakdown Donut */}
          <div className="rounded-2xl border border-border bg-bg-card p-5">
            <h2 className="text-sm font-bold">Expense Breakdown ({currentMonth})</h2>
            {donutData.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-xs text-text-muted">
                Log expenses in Finance to see your category pie chart.
              </div>
            ) : (
              <div className={`mt-4 h-64 w-full ${privacyBlur ? 'privacy-blur' : ''}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {donutData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Savings Trend Line */}
          <div className="rounded-2xl border border-border bg-bg-card p-5 lg:col-span-2">
            <h2 className="text-sm font-bold">Savings Rate Trend (%)</h2>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sixMonths}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} unit="%" />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="savingsRate"
                    name="Savings %"
                    stroke="#F59E0B"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
