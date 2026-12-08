import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SkinSlug } from '@/types';

interface GamificationState {
  coins: number;
  gems: number;
  xp: number;
  streakDays: number;
  freezesAvailable: number;
  lastActiveDate: string | null;
  ownedSkins: SkinSlug[];
  ownedLabels: string[];
  awardTaskCompletion: (priority: 'p1' | 'p2' | 'p3') => { coinsAdded: number };
  awardModuleUnlock: () => void;
}

function getEffectiveLocalDate(): string {
  const now = new Date();
  // 2:00 AM grace window for late-night Indian freelance coders
  if (now.getHours() < 2) {
    now.setDate(now.getDate() - 1);
  }
  return now.toISOString().slice(0, 10);
}

export const useGamificationStore = create<GamificationState>()(
  persist(
    (set, get) => ({
      coins: 0,
      gems: 0,
      xp: 0,
      streakDays: 0,
      freezesAvailable: 1,
      lastActiveDate: null,
      ownedSkins: ['classic-jungle'],
      ownedLabels: [],

      awardTaskCompletion: (priority) => {
        const coinsAdded = priority === 'p1' ? 15 : 5;
        const today = getEffectiveLocalDate();
        const { lastActiveDate, streakDays, coins, xp } = get();
        let nextStreak = streakDays;

        if (!lastActiveDate) {
          nextStreak = 1;
        } else if (lastActiveDate !== today) {
          const prev = new Date(`${lastActiveDate}T00:00:00Z`);
          const curr = new Date(`${today}T00:00:00Z`);
          const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
          nextStreak = diffDays === 1 ? streakDays + 1 : 1;
        }

        set({
          coins: coins + coinsAdded,
          xp: xp + 10,
          streakDays: nextStreak,
          lastActiveDate: today,
        });

        return { coinsAdded };
      },

      awardModuleUnlock: () => {
        set((state) => ({
          coins: state.coins + 15,
          xp: state.xp + 25,
        }));
      },
    }),
    { name: 'planape-gamification' },
  ),
);
