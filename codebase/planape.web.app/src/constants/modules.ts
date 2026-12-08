import type { ModuleSlug } from '@/types';

export interface ModuleMeta {
  slug: ModuleSlug;
  name: string;
  route: string;
  description: string;
  unlockHint: string;
  alwaysUnlocked?: boolean;
}

export const MODULE_CATALOG: ModuleMeta[] = [
  {
    slug: 'checklist',
    name: 'Tasks',
    route: '/',
    description: 'Fast daily checklist, priorities, and Today’s 3 MITs.',
    unlockHint: 'Always active as your home view.',
    alwaysUnlocked: true,
  },
  {
    slug: 'scheduler',
    name: 'Planner',
    route: '/planner',
    description: 'Due times, Day/Week agenda, recurring schedules, and push reminders.',
    unlockHint: 'Type a time like "4pm tomorrow" in Tasks or enable here.',
  },
  {
    slug: 'habits',
    name: 'Habits',
    route: '/habits',
    description: 'One-tap daily routines and GitHub-style streak heatmap.',
    unlockHint: 'Add a recurring daily task or enable here.',
  },
  {
    slug: 'finance',
    name: 'Finance',
    route: '/finance',
    description: '3-tap unified INR cashbook, UPI/Bank tags, budgets & CSV export.',
    unlockHint: 'Type an amount like "₹450" or "paid 500" in Tasks or enable here.',
  },
  {
    slug: 'dashboard',
    name: 'Dashboard',
    route: '/dashboard',
    description: 'Modern charts for P&L, category spend, task velocity & habit streaks.',
    unlockHint: 'Auto-unlocks once 2+ modules are active.',
  },
  {
    slug: 'skin_store',
    name: 'Rewards',
    route: '/rewards',
    description: 'UI skins, flashy task labels, streak freezes, and shareable cards.',
    unlockHint: 'Unlocks at 150 coins or tap your Coin/Gem pill.',
  },
];
