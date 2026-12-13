import type { ModuleSlug, PowerMode } from '@/types';

export interface ModuleDefinition {
  slug: ModuleSlug;
  stage: number;
  title: string;
  shortLabel: string;
  description: string;
  unlockHint: string;
  actionThreshold: number;
  taskThreshold?: number;
  levelThreshold?: number;
  dayThreshold?: number;
  rewardCoins: number;
  rewardXp: number;
  navPillar?: 'today' | 'habits' | 'money' | 'progress';
  route: string;
  smartIntentTitle?: string;
  smartIntentCta?: string;
}

export const MODULE_STAGES: readonly ModuleDefinition[] = [
  {
    slug: 'today',
    stage: 0,
    title: 'Today Focus List',
    shortLabel: 'Today',
    description: 'Ultra-clean checklist to capture and finish what matters today.',
    unlockHint: 'Unlocked from the start',
    actionThreshold: 0,
    rewardCoins: 0,
    rewardXp: 0,
    navPillar: 'today',
    route: '/',
  },
  {
    slug: 'habits',
    stage: 1,
    title: 'Daily Habits & Backup',
    shortLabel: 'Habits',
    description: '1-tap daily habit check-ins with streak flames + anonymous encrypted cloud backup.',
    unlockHint: 'Complete 2 tasks',
    actionThreshold: 2,
    taskThreshold: 2,
    rewardCoins: 15,
    rewardXp: 25,
    navPillar: 'habits',
    route: '/habits',
    smartIntentTitle: 'Building a daily routine?',
    smartIntentCta: 'Unlock Habits now',
  },
  {
    slug: 'schedule',
    stage: 2,
    title: 'Schedule & Power-Up',
    shortLabel: 'Schedule',
    description: 'Due times, week view, recurring reminders & the hideable Today Power-Up mode.',
    unlockHint: 'Reach 5 total actions',
    actionThreshold: 5,
    rewardCoins: 20,
    rewardXp: 35,
    route: '/',
    smartIntentTitle: 'Want due times & reminders?',
    smartIntentCta: 'Unlock Schedule & Power-Up',
  },
  {
    slug: 'rpg_battle',
    stage: 3,
    title: 'Quests, Boss & Habit Grid',
    shortLabel: 'Quests',
    description: 'Daily 3 Quests, Mystery Chests, Weekly Solo/Co-Op Bosses & 12-week Habit Heatmap.',
    unlockHint: '8 actions or Level 4',
    actionThreshold: 8,
    levelThreshold: 4,
    rewardCoins: 30,
    rewardXp: 50,
    navPillar: 'progress',
    route: '/progress',
  },
  {
    slug: 'money',
    stage: 4,
    title: 'Money (Quick Expense Log)',
    shortLabel: 'Money',
    description: 'Simple daily ₹ spend tracker, single monthly limit & 1-tap Privacy Blur.',
    unlockHint: '12 actions or Day 2',
    actionThreshold: 12,
    dayThreshold: 2,
    rewardCoins: 35,
    rewardXp: 60,
    navPillar: 'money',
    route: '/money',
    smartIntentTitle: 'Tracking a spend in ₹?',
    smartIntentCta: 'Unlock Money tracker',
  },
  {
    slug: 'community',
    stage: 5,
    title: 'Community & Cashbook+',
    shortLabel: 'Community',
    description: 'Follow achievers, Borrow/Lend/Donate coins (Rep+), /@handle + Full Money Tier-2 Cashbook.',
    unlockHint: '18 actions or Level 6',
    actionThreshold: 18,
    levelThreshold: 6,
    rewardCoins: 40,
    rewardXp: 75,
    navPillar: 'progress',
    route: '/progress?tab=community',
  },
  {
    slug: 'insights',
    stage: 6,
    title: 'Full Insights & Trophies',
    shortLabel: 'Insights',
    description: 'Visual charts across tasks, habits & cashbook plus full Trophy & Ape Outfit showcase.',
    unlockHint: '25 actions or Level 7',
    actionThreshold: 25,
    levelThreshold: 7,
    rewardCoins: 50,
    rewardXp: 100,
    navPillar: 'progress',
    route: '/progress?tab=insights',
  },
] as const;

export const MODULE_MAP: Record<ModuleSlug, ModuleDefinition> = MODULE_STAGES.reduce(
  (acc, item) => {
    acc[item.slug] = item;
    return acc;
  },
  {} as Record<ModuleSlug, ModuleDefinition>,
);

export const POWER_MODE_NOTICE =
  "You'll earn more rewards, XP bonuses & achievement chests by unlocking naturally!";

export const POWER_MODE_OPTIONS: Array<{
  mode: PowerMode;
  title: string;
  description: string;
  badge: string;
}> = [
  {
    mode: 'normal',
    title: 'Natural Journey',
    description: 'Earn full milestone coins, XP bursts & Mystery Chests as each pillar opens.',
    badge: 'Recommended',
  },
  {
    mode: 'expedited',
    title: 'Expedited Unlock',
    description: 'Cuts remaining unlock thresholds by 50% while keeping milestone celebrations.',
    badge: '2x Faster',
  },
  {
    mode: 'direct',
    title: 'Direct Unlock',
    description: 'Open all modules right away (forfeits skipped milestone unlock coin & chest bonuses).',
    badge: 'Instant Access',
  },
];

export function getEffectiveActionThreshold(
  mod: ModuleDefinition,
  powerMode: PowerMode,
): number {
  if (powerMode === 'direct') return 0;
  if (powerMode === 'expedited') {
    return mod.actionThreshold === 0 ? 0 : Math.max(1, Math.ceil(mod.actionThreshold * 0.5));
  }
  return mod.actionThreshold;
}

export function getEffectiveTaskThreshold(
  mod: ModuleDefinition,
  powerMode: PowerMode,
): number | undefined {
  if (mod.taskThreshold === undefined) return undefined;
  if (powerMode === 'direct') return 0;
  if (powerMode === 'expedited') {
    return Math.max(1, Math.ceil(mod.taskThreshold * 0.5));
  }
  return mod.taskThreshold;
}
