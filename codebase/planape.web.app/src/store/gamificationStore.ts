import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SkinSlug, UserProfile } from '@/types';

interface GamificationState {
  coins: number;
  gems: number;
  xp: number;
  level: number;
  streakDays: number;
  longestStreak: number;
  freezesAvailable: number;
  lastActiveDate: string | null;
  ownedSkins: SkinSlug[];
  ownedLabels: string[];
  awardTaskCompletion: (priority: 'p1' | 'p2' | 'p3') => { coinsAdded: number };
  awardGeneric: (coinsDelta: number, xpDelta: number, countsStreak?: boolean) => void;
  awardModuleUnlock: () => void;
  purchaseSkinLocal: (skin: SkinSlug, coinCost: number, gemCost: number, useGems: boolean) => boolean;
  purchaseLabelLocal: (labelSlug: string, coinCost: number) => boolean;
  purchaseFreezeLocal: (gemCost: number) => boolean;
  syncFromServer: (user: UserProfile, ownedSkins?: SkinSlug[], ownedLabels?: string[]) => void;
}

function getEffectiveLocalDate(): string {
  const now = new Date();
  if (now.getHours() < 2) {
    now.setDate(now.getDate() - 1);
  }
  return now.toISOString().slice(0, 10);
}

function calcLevel(xp: number): number {
  const thresholds = [0, 150, 500, 1200, 2800, 6000, 15000];
  let level = 1;
  thresholds.forEach((t, idx) => {
    if (xp >= t) level = idx + 1;
  });
  return level;
}

export const useGamificationStore = create<GamificationState>()(
  persist(
    (set, get) => ({
      coins: 0,
      gems: 0,
      xp: 0,
      level: 1,
      streakDays: 0,
      longestStreak: 0,
      freezesAvailable: 1,
      lastActiveDate: null,
      ownedSkins: ['classic-jungle'],
      ownedLabels: [],

      awardTaskCompletion: (priority) => {
        const coinsAdded = priority === 'p1' ? 15 : 5;
        const xpAdded = priority === 'p1' ? 15 : 10;
        get().awardGeneric(coinsAdded, xpAdded, true);
        return { coinsAdded };
      },

      awardGeneric: (coinsDelta, xpDelta, countsStreak = true) => {
        const today = getEffectiveLocalDate();
        const { lastActiveDate, streakDays, longestStreak, coins, xp } = get();
        let nextStreak = streakDays;

        if (countsStreak) {
          if (!lastActiveDate) {
            nextStreak = 1;
          } else if (lastActiveDate !== today) {
            const prev = new Date(`${lastActiveDate}T00:00:00Z`);
            const curr = new Date(`${today}T00:00:00Z`);
            const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
            nextStreak = diffDays === 1 ? streakDays + 1 : 1;
          }
        }

        const nextXp = xp + xpDelta;
        set({
          coins: coins + coinsDelta,
          xp: nextXp,
          level: calcLevel(nextXp),
          streakDays: nextStreak,
          longestStreak: Math.max(longestStreak, nextStreak),
          lastActiveDate: countsStreak ? today : lastActiveDate,
        });
      },

      awardModuleUnlock: () => {
        set((state) => {
          const nextXp = state.xp + 25;
          return {
            coins: state.coins + 15,
            gems: state.gems + 1,
            xp: nextXp,
            level: calcLevel(nextXp),
          };
        });
      },

      purchaseSkinLocal: (skin, coinCost, gemCost, useGems) => {
        const { coins, gems, ownedSkins } = get();
        if (ownedSkins.includes(skin)) return true;
        if (useGems) {
          if (gems < gemCost) return false;
          set({ gems: gems - gemCost, ownedSkins: [...ownedSkins, skin] });
          return true;
        }
        if (coins < coinCost) return false;
        set({ coins: coins - coinCost, ownedSkins: [...ownedSkins, skin] });
        return true;
      },

      purchaseLabelLocal: (labelSlug, coinCost) => {
        const { coins, ownedLabels } = get();
        if (ownedLabels.includes(labelSlug)) return true;
        if (coins < coinCost) return false;
        set({ coins: coins - coinCost, ownedLabels: [...ownedLabels, labelSlug] });
        return true;
      },

      purchaseFreezeLocal: (gemCost) => {
        const { gems, freezesAvailable } = get();
        if (gems < gemCost || freezesAvailable >= 3) return false;
        set({ gems: gems - gemCost, freezesAvailable: freezesAvailable + 1 });
        return true;
      },

      syncFromServer: (user, ownedSkins, ownedLabels) => {
        set((state) => ({
          coins: user.coins,
          gems: user.gems,
          xp: user.xp,
          level: user.level,
          streakDays: user.streak?.current_streak ?? state.streakDays,
          longestStreak: user.streak?.longest_streak ?? state.longestStreak,
          freezesAvailable: user.streak?.freezes_available ?? state.freezesAvailable,
          lastActiveDate: user.streak?.last_active_date ?? state.lastActiveDate,
          ownedSkins: ownedSkins?.length ? ownedSkins : state.ownedSkins,
          ownedLabels: ownedLabels ?? state.ownedLabels,
        }));
      },
    }),
    { name: 'planape-gamification' },
  ),
);
