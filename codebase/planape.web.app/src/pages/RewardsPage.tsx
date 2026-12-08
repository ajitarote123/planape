import { useLiveQuery } from 'dexie-react-hooks';
import { Award, Coins, Flame, Gem, Palette, Share2, ShieldCheck, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import { FLASHY_LABELS, SKIN_CATALOG } from '@/constants/skins';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { useAuthStore } from '@/store/authStore';
import { useGamificationStore } from '@/store/gamificationStore';
import { useThemeStore } from '@/store/themeStore';
import type { SkinSlug } from '@/types';

const LEVEL_NAMES = ['Seedling', 'Sprout', 'Explorer', 'Hustler', 'Ninja', 'Maestro', 'Legend'];

const BADGE_CATALOG = [
  { slug: 'first-step', name: 'First Step', icon: '🌱', desc: 'Complete your first task' },
  { slug: 'money-moves', name: 'Money Moves', icon: '💸', desc: 'Log your first transaction' },
  { slug: 'creature-of-habit', name: 'Creature of Habit', icon: '🔥', desc: 'Log your first habit' },
  { slug: 'seven-day-warrior', name: '7-Day Warrior', icon: '⚡', desc: '7-day active streak' },
  { slug: 'skin-collector', name: 'Skin Collector', icon: '🎨', desc: 'Own 2+ UI skins' },
  { slug: 'lakh-club', name: 'Lakh Club', icon: '🏆', desc: 'Track ₹1,00,000+ income' },
];

export function RewardsPage() {
  const isGuest = useAuthStore((s) => s.isGuest);
  const { activeSkin, setSkin } = useThemeStore();
  const {
    coins,
    gems,
    xp,
    level,
    streakDays,
    longestStreak,
    freezesAvailable,
    ownedSkins,
    ownedLabels,
    purchaseSkinLocal,
    purchaseLabelLocal,
    purchaseFreezeLocal,
    syncFromServer,
  } = useGamificationStore();

  const tasksDoneCount =
    useLiveQuery(() => db.tasks.filter((t) => !t.deletedAt && t.status === 'done').count(), []) || 0;
  const txCount = useLiveQuery(() => db.transactions.filter((t) => !t.deletedAt).count(), []) || 0;
  const habitLogsCount =
    useLiveQuery(() => db.habitLogs.filter((l) => !l.deletedAt).count(), []) || 0;
  const totalIncomePaise =
    useLiveQuery(async () => {
      const list = await db.transactions
        .filter((t) => !t.deletedAt && t.type === 'income')
        .toArray();
      return list.reduce((sum, t) => sum + t.amountPaise, 0);
    }, []) || 0;

  const earnedBadges = new Set<string>();
  if (tasksDoneCount >= 1) earnedBadges.add('first-step');
  if (txCount >= 1) earnedBadges.add('money-moves');
  if (habitLogsCount >= 1) earnedBadges.add('creature-of-habit');
  if (longestStreak >= 7) earnedBadges.add('seven-day-warrior');
  if (ownedSkins.length >= 2) earnedBadges.add('skin-collector');
  if (totalIncomePaise >= 10000000) earnedBadges.add('lakh-club');

  const buySkin = async (slug: SkinSlug, coinCost: number, gemCost: number, useGems: boolean) => {
    if (!isGuest) {
      try {
        const res = await api.post('/rewards/purchase', {
          item_type: 'skin',
          item_slug: slug,
          use_gems: useGems,
        });
        if (res.data?.user) syncFromServer(res.data.user);
      } catch {
        toast.error('Not enough balance or network error');
        return;
      }
    } else if (!purchaseSkinLocal(slug, coinCost, gemCost, useGems)) {
      toast.error(useGems ? 'Not enough gems' : 'Not enough coins');
      return;
    }

    setSkin(slug);
    toast.success(`Equipped ${slug} skin!`);
  };

  const buyLabel = async (slug: string, coinCost: number) => {
    if (!isGuest) {
      try {
        const res = await api.post('/rewards/purchase', {
          item_type: 'label',
          item_slug: slug,
        });
        if (res.data?.user) syncFromServer(res.data.user);
      } catch {
        toast.error('Not enough coins');
        return;
      }
    }
    purchaseLabelLocal(slug, coinCost);
    toast.success('Flashy task label unlocked! Apply it inside Tasks.');
  };

  const buyFreeze = async () => {
    if (freezesAvailable >= 3) {
      toast('Max 3 freezes held at once');
      return;
    }
    if (!isGuest) {
      try {
        const res = await api.post('/rewards/purchase', {
          item_type: 'freeze',
          item_slug: 'streak-freeze',
        });
        if (res.data?.user) syncFromServer(res.data.user);
      } catch {
        toast.error('Need 5 gems for a Streak Freeze');
        return;
      }
    } else if (!purchaseFreezeLocal(5)) {
      toast.error('Need 5 gems for a Streak Freeze');
      return;
    }
    toast.success('❄️ Streak Freeze added!');
  };

  const handleShareCard = async () => {
    const levelLabel = LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)];
    const summary = `🦍 PlanApe Progress — Level ${level} (${levelLabel})\n🔥 ${streakDays}-day streak | ✅ ${tasksDoneCount} tasks done | 🪙 ${coins} coins`;

    if (navigator.share) {
      await navigator.share({ title: 'My PlanApe Progress', text: summary }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(summary);
    toast.success('Progress card copied to clipboard!');
  };

  const levelName = LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Level & Shareable Progress Card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-bg-card p-5">
        <div>
          <span className="rounded-full bg-accent-primary/15 px-3 py-1 text-xs font-bold text-accent-primary">
            Level {level} — {levelName}
          </span>
          <h1 className="mt-2 text-xl font-extrabold">Rewards, Labels &amp; Skin Store</h1>
          <p className="mt-0.5 text-xs text-text-secondary">
            {xp} XP • 🪙 {coins} • 💎 {gems} • {streakDays}d streak (best {longestStreak}d) • {freezesAvailable}/3 ❄️
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={buyFreeze}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-bold text-sky-400"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Buy Freeze (5 💎)</span>
          </button>

          <button
            type="button"
            onClick={handleShareCard}
            className="flex items-center gap-1.5 rounded-xl bg-accent-primary px-3.5 py-2 text-xs font-bold text-white"
          >
            <Share2 className="h-4 w-4" />
            <span>Share Progress</span>
          </button>
        </div>
      </section>

      {/* Skin Store */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Palette className="h-4 w-4 text-accent-primary" />
          <span>UI Skins</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {SKIN_CATALOG.map((skin) => {
            const owned = ownedSkins.includes(skin.slug);
            const active = activeSkin === skin.slug;

            return (
              <div
                key={skin.slug}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-bg-card p-4"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="h-11 w-11 shrink-0 rounded-xl border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${skin.previewBg}, ${skin.previewAccent})`,
                    }}
                  />
                  <div>
                    <h3 className="text-sm font-bold">{skin.name}</h3>
                    <p className="text-xs text-text-secondary">{skin.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  {owned ? (
                    <button
                      type="button"
                      onClick={() => setSkin(skin.slug)}
                      className={`rounded-xl px-4 py-1.5 text-xs font-bold ${
                        active ? 'bg-accent-primary text-white' : 'bg-bg-secondary text-text-primary'
                      }`}
                    >
                      {active ? 'Equipped' : 'Equip'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => buySkin(skin.slug, skin.coinCost, skin.gemCost, false)}
                        className="flex items-center gap-1 rounded-xl border border-border bg-bg-primary px-3 py-1.5 text-xs font-bold hover:bg-bg-secondary"
                      >
                        <Coins className="h-3.5 w-3.5 text-accent-gold" />
                        <span>{skin.coinCost}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => buySkin(skin.slug, skin.coinCost, skin.gemCost, true)}
                        className="flex items-center gap-1 rounded-xl bg-accent-primary px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Gem className="h-3.5 w-3.5" />
                        <span>{skin.gemCost}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Flashy Task Labels */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Tag className="h-4 w-4 text-accent-gold" />
          <span>Flashy Task Labels</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {FLASHY_LABELS.map((item) => {
            const owned = ownedLabels.includes(item.slug);
            return (
              <div
                key={item.slug}
                className="flex items-center justify-between rounded-xl border border-border bg-bg-card p-3.5"
              >
                <span className={`rounded-full border px-3 py-1 text-xs font-extrabold ${item.colorClass}`}>
                  {item.label}
                </span>
                {owned ? (
                  <span className="text-xs font-bold text-emerald-500">Owned</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => buyLabel(item.slug, item.coinCost)}
                    className="flex items-center gap-1 rounded-xl bg-bg-secondary px-3 py-1.5 text-xs font-bold hover:opacity-90"
                  >
                    <Coins className="h-3.5 w-3.5 text-accent-gold" />
                    <span>{item.coinCost}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Award className="h-4 w-4 text-accent-fire" />
          <span>Badges ({earnedBadges.size}/{BADGE_CATALOG.length})</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {BADGE_CATALOG.map((badge) => {
            const unlocked = earnedBadges.has(badge.slug);
            return (
              <div
                key={badge.slug}
                className={`rounded-xl border p-3.5 ${
                  unlocked
                    ? 'border-accent-primary/40 bg-bg-card'
                    : 'border-border bg-bg-card/40 opacity-50'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  <span className="text-lg">{badge.icon}</span>
                  <span>{badge.name}</span>
                </div>
                <p className="mt-1 text-xs text-text-secondary">{badge.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex items-center gap-2 rounded-xl border border-border bg-bg-secondary/60 px-4 py-3 text-xs text-text-secondary">
        <Flame className="h-4 w-4 text-accent-fire" />
        <span>Coins &amp; Gems are 100% earned from real daily actions and capped at 250 coins/day on sync.</span>
      </div>
    </div>
  );
}
