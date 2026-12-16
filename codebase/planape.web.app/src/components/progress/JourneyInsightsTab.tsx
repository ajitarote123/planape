import { useMemo } from 'react';
import { format, subDays } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  Award,
  Check,
  Lock,
  Palette,
  PiggyBank,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PrivacyAmount } from '@/components/common/PrivacyAmount';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { getDateWorkSummary, getTaskCompletedIsoDay } from '@/components/today/taskUtils';
import { CURRENCY_OPTIONS, getCategoryMeta } from '@/constants/categories';
import { getEffectiveActionThreshold, MODULE_MAP, MODULE_STAGES } from '@/constants/modules';
import { APE_OUTFITS, EARNED_SKINS } from '@/constants/rpg';
import { userApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { db } from '@/lib/db';
import { getCurrentMonthYear } from '@/lib/format';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import type { OutfitId, SkinId } from '@/types';

export function JourneyInsightsTab() {
  const modules = useProgressionStore((s) => s.modules);
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const powerMode = useProgressionStore((s) => s.powerMode);
  const totalActionsCount = useProgressionStore((s) => s.totalActionsCount);
  const level = useRpgStore((s) => s.level);

  const activeSkin = useThemeStore((s) => s.activeSkin);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const unlockedSkins = useThemeStore((s) => s.unlockedSkins);
  const unlockedOutfits = useThemeStore((s) => s.unlockedOutfits);
  const setActiveSkin = useThemeStore((s) => s.setActiveSkin);
  const setActiveOutfit = useThemeStore((s) => s.setActiveOutfit);

  const currency = useMoneyStore((s) => s.currency);
  const privacyBlur = useMoneyStore((s) => s.privacyBlur);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);

  const insightsUnlocked = isUnlocked('insights');
  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];

  const tasks = useLiveQuery(() => db.tasks.filter((t) => !t.deleted_at).toArray(), [], []);
  const habitLogs = useLiveQuery(() => db.habit_logs.toArray(), [], []);
  const transactions = useLiveQuery(
    () => db.transactions.filter((t) => !t.deleted_at).toArray(),
    [],
    [],
  );
  const savingsJars = useLiveQuery(
    () => db.savings_jars.filter((j) => !j.deleted_at).toArray(),
    [],
    [],
  );

  const velocityData = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, idx) => {
      const date = subDays(new Date(), 13 - idx);
      const iso = format(date, 'yyyy-MM-dd');
      const summary = getDateWorkSummary(tasks, iso);
      return {
        iso,
        label: format(date, 'd MMM'),
        tasks: 0,
        habits: 0,
        completedCount: summary.completedCount,
        totalCount: summary.totalCount,
        percent: summary.percent,
      };
    });
    const byDate = new Map(days.map((d) => [d.iso, d]));
    for (const task of tasks) {
      const completedDay = getTaskCompletedIsoDay(task);
      if (completedDay) {
        const slot = byDate.get(completedDay);
        if (slot) slot.tasks += 1;
      }
    }
    for (const log of habitLogs) {
      if (log.status === 'done') {
        const slot = byDate.get(log.log_date);
        if (slot) slot.habits += 1;
      }
    }
    return days;
  }, [tasks, habitLogs]);

  const cashflowMonthsData = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    for (const tx of transactions) {
      const mKey = tx.transacted_at.slice(0, 7);
      if (!mKey) continue;
      const entry = map.get(mKey) ?? { month: mKey, income: 0, expense: 0 };
      const major = Math.round(tx.amount_paise / 100);
      if (tx.type === 'income') entry.income += major;
      else entry.expense += major;
      map.set(mKey, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [transactions]);

  const categorySpendData = useMemo(() => {
    const monthPrefix = getCurrentMonthYear();
    const totals = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.transacted_at.startsWith(monthPrefix)) {
        totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount_paise);
      }
    }
    return Array.from(totals.entries())
      .map(([cat, paise]) => {
        const meta = getCategoryMeta(cat);
        return {
          name: meta.label,
          emoji: meta.emoji,
          paise,
          major: Math.round(paise / 100),
          color: meta.color,
        };
      })
      .sort((a, b) => b.paise - a.paise);
  }, [transactions]);

  const handleEquipSkin = async (skinId: SkinId) => {
    const prevSkin = activeSkin;
    setActiveSkin(skinId);
    toast.success('Skin equipped!');
    if (isCloudBacked) {
      try {
        await userApi.updateProfile({ active_skin: skinId });
      } catch {
        // Sync first in case newly earned skin hasn't been synced to server yet
        await syncWithCloud();
        try {
          await userApi.updateProfile({ active_skin: skinId });
        } catch (err) {
          setActiveSkin(prevSkin);
          toast.error(err instanceof Error ? err.message : 'Could not equip skin on server.');
        }
      }
    }
  };

  const handleEquipOutfit = async (outfitId: OutfitId) => {
    const prevOutfit = activeOutfit;
    setActiveOutfit(outfitId);
    toast.success('Ape outfit equipped!');
    if (isCloudBacked) {
      try {
        await userApi.updateProfile({ active_outfit: outfitId });
      } catch {
        await syncWithCloud();
        try {
          await userApi.updateProfile({ active_outfit: outfitId });
        } catch (err) {
          setActiveOutfit(prevOutfit);
          toast.error(err instanceof Error ? err.message : 'Could not equip outfit on server.');
        }
      }
    }
  };

  const insightsDef = MODULE_MAP.insights;
  const insightsTarget = Math.max(1, getEffectiveActionThreshold(insightsDef, powerMode));
  const insightsCurrent = Math.min(totalActionsCount, insightsTarget);
  const insightsPct = Math.min(100, Math.round((insightsCurrent / insightsTarget) * 100));

  return (
    <div className="space-y-6">
      {/* 6-Stage Unlock Roadmap */}
      <section className="card-tactile p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-primary" />
              <span>6-Stage Unlock Roadmap</span>
            </h2>
            <p className="text-xs text-text-secondary">
              Calm on Day 1, deeper tools open naturally as you build momentum.
            </p>
          </div>
          <span className="pill-stat font-mono text-xs text-accent-primary">
            {Object.values(modules).filter((m) => m.unlocked).length}/{MODULE_STAGES.length} Open
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {MODULE_STAGES.map((stageDef) => {
            const state = modules[stageDef.slug];
            const unlocked = Boolean(state?.unlocked);
            const effTarget = getEffectiveActionThreshold(stageDef, powerMode);
            const hint =
              powerMode === 'expedited' && effTarget > 0
                ? `${effTarget} actions (2x Faster)`
                : powerMode === 'direct'
                  ? 'Direct mode active'
                  : stageDef.unlockHint;

            return (
              <div
                key={stageDef.slug}
                className={cn(
                  'rounded-2xl border p-3.5 transition-colors',
                  unlocked
                    ? 'border-emerald-500/35 bg-emerald-500/5'
                    : 'border-border bg-bg-secondary/50',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold',
                        unlocked
                          ? 'bg-emerald-500 text-white'
                          : 'border border-border bg-bg-card text-text-muted',
                      )}
                    >
                      {unlocked ? <Check className="h-4 w-4" /> : stageDef.stage}
                    </span>
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                        Stage {stageDef.stage}
                      </p>
                      <p className="text-sm font-extrabold text-text-primary">{stageDef.title}</p>
                    </div>
                  </div>

                  {unlocked ? (
                    <Link
                      to={stageDef.route}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  ) : (
                    stageDef.rewardCoins > 0 && (
                      <span className="font-mono text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
                        +{stageDef.rewardCoins}🪙
                      </span>
                    )
                  )}
                </div>

                <p className="mt-2 text-xs text-text-secondary">{stageDef.description}</p>

                <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-text-muted">
                  <span>
                    {unlocked
                      ? `Unlocked${state?.unlocked_via ? ` via ${state.unlocked_via.replace('_', ' ')}` : ''}`
                      : `Unlock: ${hint}`}
                  </span>
                  {!unlocked && <Lock className="h-3 w-3" />}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Last 7 Days Task Completion % */}
      <section className="card-tactile p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-base font-extrabold text-text-primary">
            Recent Daily Completion Rate
          </h2>
          <p className="text-sm text-text-secondary">
            How much of each day&apos;s task list you finished over the last 7 days.
          </p>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {velocityData.slice(-7).map((day) => (
            <div
              key={day.iso}
              className="flex flex-col items-center rounded-2xl border border-border bg-bg-secondary/50 px-1 py-2 text-center"
            >
              <span className="text-[11px] font-bold text-text-muted">{day.label}</span>
              <span className="mt-1 font-mono text-sm font-extrabold text-accent-primary num-tabular">
                {day.totalCount > 0 ? `${day.percent}%` : '—'}
              </span>
              <span className="text-[11px] font-semibold text-text-muted num-tabular">
                {day.completedCount}/{day.totalCount}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Stage 6 Full Insights (Recharts) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-accent-primary" />
            <span>Stage 6 Full Insights</span>
          </h2>
          {!insightsUnlocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-bg-secondary px-2.5 py-1 text-[11px] font-extrabold text-text-muted">
              <Lock className="h-3 w-3" />
              {insightsDef.unlockHint}
            </span>
          )}
        </div>

        {!insightsUnlocked ? (
          <div className="card-tactile p-5 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-extrabold text-text-primary">
                  Unlock Unified Charts Across Tasks, Habits &amp; Cashbook
                </p>
                <p className="text-xs text-text-secondary">
                  Reach {insightsDef.unlockHint} (currently {totalActionsCount} actions, Level {level}) to view 14-day velocity, Income vs Expense bars, and Category spend donuts.
                </p>
              </div>
              <Link to="/settings" className="btn-tactile-secondary shrink-0 px-3.5 py-2 text-xs">
                Power Mode
              </Link>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-secondary">
              <div
                className="h-full rounded-full bg-accent-primary transition-all"
                style={{ width: `${insightsPct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Tasks & Habits 14-day Velocity */}
            <div className="card-tactile p-4 sm:p-5">
              <h3 className="text-sm font-extrabold text-text-primary">
                14-Day Tasks &amp; Habits Velocity
              </h3>
              <p className="text-xs text-text-muted mb-3">
                Completed Today tasks vs daily habit check-ins
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={velocityData} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                      interval={2}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-color)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="tasks" name="Tasks" fill="#10B981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="habits" name="Habits" fill="#F97316" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Income vs Expense Monthly Bar */}
            <div className="card-tactile p-4 sm:p-5">
              <h3 className="text-sm font-extrabold text-text-primary">
                Income vs Expense ({currencyMeta.symbol})
              </h3>
              <p className="text-xs text-text-muted mb-3">
                Decrypted locally from your E2EE cashbook
              </p>
              {cashflowMonthsData.length === 0 ? (
                <div className="flex h-56 items-center justify-center rounded-2xl bg-bg-secondary/50 text-xs text-text-muted">
                  Log entries in Money to populate monthly cashflow bars.
                </div>
              ) : (
                <div className={cn('h-56 w-full', privacyBlur && 'privacy-blur')}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cashflowMonthsData} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                      <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                      <Tooltip
                        formatter={(val: number) => `${currencyMeta.symbol}${val.toLocaleString()}`}
                        contentStyle={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-color)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="income" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="expense" name="Expense" fill="#F43F5E" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Category Donut */}
            <div className="card-tactile p-4 sm:p-5">
              <h3 className="text-sm font-extrabold text-text-primary">
                This Month by Category
              </h3>
              <p className="text-xs text-text-muted mb-3">
                Breakdown of your current month spend
              </p>
              {categorySpendData.length === 0 ? (
                <div className="flex h-52 items-center justify-center rounded-2xl bg-bg-secondary/50 text-xs text-text-muted">
                  No expenses logged this month yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
                  <div className={cn('h-48 w-full', privacyBlur && 'privacy-blur')}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categorySpendData}
                          dataKey="major"
                          nameKey="name"
                          innerRadius={42}
                          outerRadius={72}
                          paddingAngle={3}
                        >
                          {categorySpendData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: number) => `${currencyMeta.symbol}${val.toLocaleString()}`}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5">
                    {categorySpendData.slice(0, 6).map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between gap-2 text-xs font-semibold"
                      >
                        <span className="flex items-center gap-1.5 truncate text-text-secondary">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span>{item.emoji}</span>
                          <span className="truncate">{item.name}</span>
                        </span>
                        <PrivacyAmount paise={item.paise} className="font-bold text-text-primary" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Savings Jars Progress */}
            <div className="card-tactile p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-text-primary">Savings Jars</h3>
                  <p className="text-xs text-text-muted">Goal tracking across active jars</p>
                </div>
                <PiggyBank className="h-5 w-5 text-accent-primary" />
              </div>

              {savingsJars.length === 0 ? (
                <div className="flex h-40 items-center justify-center rounded-2xl bg-bg-secondary/50 text-xs text-text-muted">
                  Create a Savings Jar in Money to see your goal tracker here.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {savingsJars.map((jar) => {
                    const pct =
                      jar.target_paise > 0
                        ? Math.min(100, Math.round((jar.saved_paise / jar.target_paise) * 100))
                        : 0;
                    return (
                      <div key={jar.uuid} className="rounded-xl border border-border bg-bg-secondary/40 p-3">
                        <div className="flex items-center justify-between text-xs font-extrabold">
                          <span>
                            {jar.icon || '🏺'} {jar.name}
                          </span>
                          <span className="text-accent-primary font-mono">{pct}%</span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-bg-card">
                          <div
                            className="h-full rounded-full bg-accent-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] font-semibold text-text-muted">
                          <PrivacyAmount paise={jar.saved_paise} /> /{' '}
                          <PrivacyAmount paise={jar.target_paise} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Earned Skins & Ape Outfits Locker (STRICTLY NO SHOP) */}
      <section className="card-tactile p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
              <Palette className="h-4 w-4 text-accent-primary" />
              <span>Earned Skins &amp; Ape Outfits Locker</span>
            </h2>
            <p className="text-xs text-text-secondary">
              Strictly earned through milestones, Weekly Boss victories, Chests &amp; Rep+ — never sold for coins.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
            <Award className="h-3.5 w-3.5" />
            Earn Only · No Shop
          </span>
        </div>

        {/* Skins */}
        <div>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-text-muted">
            Theme Skins
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {EARNED_SKINS.map((skin) => {
              const unlocked = unlockedSkins.includes(skin.id);
              const equipped = activeSkin === skin.id;

              return (
                <div
                  key={skin.id}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-2xl border p-3.5',
                    equipped
                      ? 'border-accent-primary bg-accent-primary/10'
                      : 'border-border bg-bg-secondary/40',
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-1">
                        {skin.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="h-4 w-4 rounded-full border border-white/70"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <p className="text-sm font-extrabold text-text-primary">{skin.name}</p>
                    </div>
                    <p className="mt-1 text-xs text-text-secondary">{skin.tagline}</p>
                    <p className="mt-1 text-[11px] font-bold text-text-muted">
                      {unlocked ? 'Earned ✓' : `Unlock: ${skin.unlockCondition}`}
                    </p>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      disabled={equipped}
                      onClick={() => void handleEquipSkin(skin.id)}
                      className={cn(
                        'shrink-0 rounded-xl px-3 py-1.5 text-xs font-extrabold',
                        equipped
                          ? 'bg-accent-primary text-white'
                          : 'btn-tactile-secondary px-3 py-1.5',
                      )}
                    >
                      {equipped ? 'Equipped' : 'Equip'}
                    </button>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-[11px] font-bold text-text-muted">
                      <Lock className="h-3 w-3" />
                      Locked
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Outfits */}
        <div>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-text-muted">
            PlanApe Outfits
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {APE_OUTFITS.map((outfit) => {
              const unlocked = unlockedOutfits.includes(outfit.id);
              const equipped = activeOutfit === outfit.id;

              return (
                <div
                  key={outfit.id}
                  className={cn(
                    'flex flex-col justify-between gap-3 rounded-2xl border p-3.5',
                    equipped
                      ? 'border-accent-primary bg-accent-primary/10'
                      : 'border-border bg-bg-secondary/40',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <PlanApeMascot
                      mood={unlocked ? 'happy' : 'sleeping'}
                      outfit={outfit.id}
                      size="sm"
                      className={!unlocked ? 'opacity-65' : undefined}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-text-primary">{outfit.name}</p>
                      <p className="text-xs text-text-secondary">{outfit.tagline}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <span className="text-[11px] font-bold text-text-muted">
                      {unlocked ? 'Earned ✓' : outfit.unlockCondition}
                    </span>
                    {unlocked ? (
                      <button
                        type="button"
                        disabled={equipped}
                        onClick={() => void handleEquipOutfit(outfit.id)}
                        className={cn(
                          'shrink-0 rounded-xl px-3 py-1 text-xs font-extrabold',
                          equipped
                            ? 'bg-accent-primary text-white'
                            : 'btn-tactile-secondary px-3 py-1',
                        )}
                      >
                        {equipped ? 'Equipped' : 'Wear'}
                      </button>
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
