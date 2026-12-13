import type { BadgeItem, OutfitId, SkinId, SurvivalItemType } from '@/types';

export const MAX_HP = 100;
export const MAX_ENERGY = 100;
export const DAILY_COIN_CAP = 300;
export const AUTO_REPAY_RATE = 0.25;
export const MAX_BORROW_COINS = 100;

export const ACTION_REWARDS = {
  task_complete: { xp: 15, coins: 10, bossDamage: 12, energyGain: 8, hpHeal: 4 },
  habit_done: { xp: 20, coins: 15, bossDamage: 15, energyGain: 10, hpHeal: 5 },
  habit_rest: { xp: 5, coins: 0, bossDamage: 0, energyGain: 5, hpHeal: 8 },
  expense_log: { xp: 10, coins: 5, bossDamage: 6, energyGain: 5, hpHeal: 0 },
  focus_bonus: { xp: 10, coins: 5, bossDamage: 8, energyGain: 5, hpHeal: 2 },
} as const;

export const LEVEL_XP_CURVE = [0, 50, 150, 300, 500, 750, 1050, 1400, 1800, 2250];

export function getXpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level - 1 < LEVEL_XP_CURVE.length) {
    return LEVEL_XP_CURVE[level - 1];
  }
  let total = LEVEL_XP_CURVE[LEVEL_XP_CURVE.length - 1];
  for (let lvl = LEVEL_XP_CURVE.length + 1; lvl <= level; lvl += 1) {
    total += 450 + (lvl - 10) * 50;
  }
  return total;
}

export function getLevelFromXp(xp: number): number {
  let lvl = 1;
  while (xp >= getXpThresholdForLevel(lvl + 1) && lvl < 99) {
    lvl += 1;
  }
  return lvl;
}

export function getXpLevelProgress(xp: number): {
  level: number;
  currentInLevel: number;
  neededForNext: number;
  percent: number;
} {
  const level = getLevelFromXp(xp);
  const floor = getXpThresholdForLevel(level);
  const ceil = getXpThresholdForLevel(level + 1);
  const span = Math.max(1, ceil - floor);
  const currentInLevel = Math.max(0, xp - floor);
  const percent = Math.min(100, Math.round((currentInLevel / span) * 100));
  return { level, currentInLevel, neededForNext: span, percent };
}

export interface OutfitDefinition {
  id: OutfitId;
  name: string;
  tagline: string;
  unlockCondition: string;
  accentColor: string;
}

export const APE_OUTFITS: readonly OutfitDefinition[] = [
  {
    id: 'starter',
    name: 'Jungle Explorer',
    tagline: 'Fresh, focused & ready to roll.',
    unlockCondition: 'Earned on Day 1',
    accentColor: '#10B981',
  },
  {
    id: 'shades',
    name: 'Cool Shades',
    tagline: 'Unbothered by deadlines.',
    unlockCondition: 'Reach Level 3 or 3-day Streak',
    accentColor: '#F59E0B',
  },
  {
    id: 'zen-robe',
    name: 'Zen Robe',
    tagline: 'Calm focus through every habit.',
    unlockCondition: 'Reach a 14-day Streak',
    accentColor: '#06B6D4',
  },
  {
    id: 'crown',
    name: 'Boss Crown',
    tagline: 'Conqueror of Weekly Bosses.',
    unlockCondition: 'Defeat a Weekly Boss',
    accentColor: '#8B5CF6',
  },
  {
    id: 'golden-aura',
    name: 'Golden Patron Aura',
    tagline: 'Radiates community generosity & Rep+.',
    unlockCondition: 'Earn 5+ Rep+ from generosity',
    accentColor: '#FBBF24',
  },
] as const;

export interface SkinDefinition {
  id: SkinId;
  name: string;
  tagline: string;
  unlockCondition: string;
  swatches: [string, string, string];
}

export const EARNED_SKINS: readonly SkinDefinition[] = [
  {
    id: 'classic-jungle',
    name: 'Classic Jungle',
    tagline: 'Crisp emerald clarity with warm gold sparks.',
    unlockCondition: 'Earned from the start',
    swatches: ['#F7FAF8', '#10B981', '#1B4332'],
  },
  {
    id: 'sunset-saffron',
    name: 'Sunset Saffron',
    tagline: 'Warm terracotta & marigold chai-time energy.',
    unlockCondition: 'Reach Level 4 or 7-day Streak',
    swatches: ['#FFFAF5', '#F97316', '#9A3412'],
  },
  {
    id: 'midnight-arcade',
    name: 'Midnight Arcade',
    tagline: 'Electric indigo & cyan Boss Raid vibes.',
    unlockCondition: 'Defeat a Weekly Boss',
    swatches: ['#090B16', '#6366F1', '#06B6D4'],
  },
  {
    id: 'royal-gold',
    name: 'Royal Gold',
    tagline: 'Prestigious burnished gold for top patrons.',
    unlockCondition: 'Reach Level 7 or 10+ Rep+',
    swatches: ['#FFFDF5', '#D97706', '#451A03'],
  },
] as const;

export interface SurvivalItemDefinition {
  type: SurvivalItemType;
  name: string;
  costCoins: number;
  emoji: string;
  description: string;
}

export const SURVIVAL_ITEMS: readonly SurvivalItemDefinition[] = [
  {
    type: 'potion',
    name: 'Healing Potion',
    costCoins: 25,
    emoji: '🧪',
    description: 'Restores +35 Ape HP and clears Exhausted recovery mode.',
  },
  {
    type: 'freeze',
    name: 'Streak Freeze',
    costCoins: 30,
    emoji: '❄️',
    description: 'Protects your active streak for one missed day automatically.',
  },
  {
    type: 'boss_strike',
    name: 'Boss Raid Strike',
    costCoins: 40,
    emoji: '⚡',
    description: 'Deals 45 burst critical damage to your active Weekly Boss.',
  },
  {
    type: 'boss_shield',
    name: 'Boss Shield',
    costCoins: 35,
    emoji: '🛡️',
    description: 'Blocks the next day-rollover Boss HP retaliation.',
  },
  {
    type: 'quest_reroll',
    name: 'Quest Reroll',
    costCoins: 15,
    emoji: '🎲',
    description: 'Swaps an unclaimed Daily Quest for a fresh challenge.',
  },
] as const;

export const BADGE_CATALOG: readonly Omit<BadgeItem, 'unlocked_at'>[] = [
  {
    slug: 'first_win',
    name: 'First Win',
    description: 'Checked off your very first task.',
    icon: '🎯',
    category: 'milestone',
  },
  {
    slug: 'streak_3',
    name: '3-Day Spark',
    description: 'Kept your active streak alive for 3 straight days.',
    icon: '🔥',
    category: 'streak',
  },
  {
    slug: 'streak_7',
    name: '7-Day Flame',
    description: 'Kept a 7-day active streak burning.',
    icon: '🔥',
    category: 'streak',
  },
  {
    slug: 'streak_14',
    name: '14-Day Momentum',
    description: 'Stayed consistent for two full weeks.',
    icon: '⚡',
    category: 'streak',
  },
  {
    slug: 'streak_30',
    name: '30-Day Legend',
    description: 'Built an unstoppable 30-day streak.',
    icon: '👑',
    category: 'streak',
  },
  {
    slug: 'level_4',
    name: 'Rising Adventurer',
    description: 'Reached Level 4 on your PlanApe journey.',
    icon: '🌱',
    category: 'milestone',
  },
  {
    slug: 'level_7',
    name: 'Full Clarity',
    description: 'Reached Level 7 and unlocked Full Insights.',
    icon: '✨',
    category: 'milestone',
  },
  {
    slug: 'boss_slayer',
    name: 'Boss Slayer',
    description: 'Defeated a Weekly Boss.',
    icon: '⚔️',
    category: 'rpg',
  },
  {
    slug: 'generous_ape',
    name: 'Kind Ape',
    description: 'Lent or donated coins to lift another member up.',
    icon: '🤝',
    category: 'social',
  },
  {
    slug: 'patron_ape',
    name: 'Golden Patron',
    description: 'Earned Rep+ by generously supporting others.',
    icon: '💛',
    category: 'social',
  },
  {
    slug: 'debt_free',
    name: 'Debt Free',
    description: 'Repaid a community coin loan in full.',
    icon: '🛡️',
    category: 'social',
  },
] as const;
