import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RpgApiResponse } from '@/lib/api';
import { safeRandomUuid } from '@/lib/crypto';
import { db } from '@/lib/db';
import { getLocalIsoDate, getWeekKey } from '@/lib/format';
import {
  ACTION_REWARDS,
  BADGE_CATALOG,
  DAILY_COIN_CAP,
  getLevelFromXp,
  MAX_ENERGY,
  MAX_HP,
  SURVIVAL_ITEMS,
} from '@/constants/rpg';
import type {
  BadgeItem,
  BossParticipant,
  CelebrationPayload,
  DailyQuest,
  GamificationEvent,
  GamificationEventType,
  MascotMood,
  OutfitId,
  RewardChest,
  RpgStats,
  SkinId,
  SurvivalItemType,
  UserProfile,
  WeeklyBoss,
} from '@/types';
import { useThemeStore } from './themeStore';

function createDailyQuestsForDate(dateStr: string): DailyQuest[] {
  return [
    {
      uuid: `quest-tasks-${dateStr}`,
      quest_date: dateStr,
      quest_type: 'complete_tasks',
      title: 'Finish 3 Today tasks',
      target_count: 3,
      progress_count: 0,
      reward_coins: 30,
      reward_xp: 45,
      claimed_at: null,
    },
    {
      uuid: `quest-habits-${dateStr}`,
      quest_date: dateStr,
      quest_type: 'check_habits',
      title: 'Check off 2 habits',
      target_count: 2,
      progress_count: 0,
      reward_coins: 35,
      reward_xp: 50,
      claimed_at: null,
    },
    {
      uuid: `quest-combo-${dateStr}`,
      quest_date: dateStr,
      quest_type: 'log_actions',
      title: 'Log 4 wins today',
      target_count: 4,
      progress_count: 0,
      reward_coins: 35,
      reward_xp: 60,
      claimed_at: null,
    },
  ];
}

function createWeeklyBossForWeek(weekKey: string, level: number): WeeklyBoss {
  const maxHp = 220 + (level - 1) * 60;
  return {
    uuid: `boss-${weekKey}`,
    week_key: weekKey,
    name: 'Procrastination Yeti',
    title: 'Slayer of Unfinished Lists',
    max_hp: maxHp,
    current_hp: maxHp,
    level,
    is_coop: false,
    defeated_at: null,
  };
}

export interface FlyingParticle {
  id: string;
  kind: 'xp' | 'coin';
  amount: number;
  x: number;
  y: number;
}

interface RpgState {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  isExhausted: boolean;
  exhaustedRecoveryCount: number;
  xp: number;
  level: number;
  coins: number;
  repPlus: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  freezesAvailable: number;
  comboCount: number;
  lastActionAtMs: number;
  dailyCoinsEarned: number;
  dailyCoinsDate: string;
  bossShieldUntil: string | null;
  dailyQuests: DailyQuest[];
  unopenedChests: RewardChest[];
  activeBoss: WeeklyBoss | null;
  bossParticipants: BossParticipant[];
  badges: BadgeItem[];
  celebrationQueue: CelebrationPayload[];
  flyingParticles: FlyingParticle[];
  mascotMood: MascotMood;
  ensureTodayQuestsAndBoss: () => void;
  awardAction: (
    eventType: GamificationEventType,
    entityUuid?: string | null,
    coords?: { x: number; y: number },
  ) => {
    xpAwarded: number;
    coinsAwarded: number;
    bossDamage: number;
    combo: number;
    leveledUpTo: number | null;
    bossDefeated: boolean;
  };
  useSurvivalItemLocally: (
    item: SurvivalItemType,
    questUuid?: string,
  ) => { ok: boolean; message: string };
  claimDailyQuestLocally: (questUuid: string) => boolean;
  openChestLocally: (chestUuid: string) => RewardChest | null;
  pushCelebration: (payload: Omit<CelebrationPayload, 'id'>) => void;
  shiftCelebration: () => void;
  spawnParticle: (kind: 'xp' | 'coin', amount: number, x: number, y: number) => void;
  removeParticle: (id: string) => void;
  setMascotMood: (mood: MascotMood, revertAfterMs?: number) => void;
  syncFromUser: (user: UserProfile) => void;
  hydrateRpgStats: (stats: Partial<RpgStats>) => void;
  hydrateFullRpgResponse: (res: RpgApiResponse) => void;
  appendChests: (chests: RewardChest[]) => void;
  appendBadges: (badges: BadgeItem[]) => void;
  hydrateSyncCollections: (payload: {
    daily_quests?: DailyQuest[];
    active_boss?: WeeklyBoss | null;
    unopened_chests?: RewardChest[];
    badges?: BadgeItem[];
  }) => void;
  resetToDefaults: () => void;
}

let moodTimer: number | null = null;

export const useRpgStore = create<RpgState>()(
  persist(
    (set, get) => ({
      hp: MAX_HP,
      maxHp: MAX_HP,
      energy: MAX_ENERGY,
      maxEnergy: MAX_ENERGY,
      isExhausted: false,
      exhaustedRecoveryCount: 0,
      xp: 0,
      level: 1,
      coins: 0,
      repPlus: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      freezesAvailable: 0,
      comboCount: 0,
      lastActionAtMs: 0,
      dailyCoinsEarned: 0,
      dailyCoinsDate: getLocalIsoDate(),
      bossShieldUntil: null,
      dailyQuests: createDailyQuestsForDate(getLocalIsoDate()),
      unopenedChests: [],
      activeBoss: createWeeklyBossForWeek(getWeekKey(), 1),
      bossParticipants: [],
      badges: [],
      celebrationQueue: [],
      flyingParticles: [],
      mascotMood: 'happy',

      ensureTodayQuestsAndBoss: () => {
        const today = getLocalIsoDate();
        const weekKey = getWeekKey();
        const state = get();
        const needsQuests = !state.dailyQuests.length || state.dailyQuests[0]?.quest_date !== today;
        const needsBoss = !state.activeBoss || state.activeBoss.week_key !== weekKey;
        if (needsQuests || needsBoss || state.dailyCoinsDate !== today) {
          set({
            dailyQuests: needsQuests ? createDailyQuestsForDate(today) : state.dailyQuests,
            activeBoss: needsBoss
              ? createWeeklyBossForWeek(weekKey, state.level)
              : state.activeBoss,
            dailyCoinsDate: today,
            dailyCoinsEarned: state.dailyCoinsDate === today ? state.dailyCoinsEarned : 0,
          });
        }
      },

      awardAction: (eventType, entityUuid = null, coords) => {
        get().ensureTodayQuestsAndBoss();
        const state = get();
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const activeDay = getLocalIsoDate(new Date(nowMs), true);

        const withinCombo = nowMs - state.lastActionAtMs <= 45_000;
        const nextCombo = withinCombo ? Math.min(state.comboCount + 1, 10) : 1;
        const base = ACTION_REWARDS[eventType];

        const comboBonus = nextCombo >= 3 && !state.isExhausted ? Math.min(5, nextCombo - 2) : 0;
        const rawCoins = state.isExhausted ? 0 : base.coins + comboBonus;
        const remainingCap = Math.max(0, DAILY_COIN_CAP - state.dailyCoinsEarned);
        const coinsAwarded = Math.min(rawCoins, remainingCap);
        const xpAwarded = state.isExhausted ? Math.ceil(base.xp * 0.5) : base.xp;
        const bossDamage = state.isExhausted ? 0 : base.bossDamage + comboBonus * 2;

        // Recovery from Exhausted state after 2 real actions
        let nextHp = Math.min(state.maxHp, state.hp + base.hpHeal);
        let nextExhausted = state.isExhausted;
        let nextRecovery = state.exhaustedRecoveryCount;
        if (state.isExhausted && (eventType === 'task_complete' || eventType === 'habit_done')) {
          nextRecovery += 1;
          if (nextRecovery >= 2) {
            nextExhausted = false;
            nextRecovery = 0;
            nextHp = Math.max(25, nextHp);
          }
        }

        const nextEnergy = Math.min(state.maxEnergy, state.energy + base.energyGain);
        const nextXp = state.xp + xpAwarded;
        const nextLevel = getLevelFromXp(nextXp);
        const leveledUpTo = nextLevel > state.level ? nextLevel : null;
        const nextCoins = state.coins + coinsAwarded;

        // Streak tracking (with 2 AM grace day)
        let nextStreak = state.currentStreak;
        if (state.lastActiveDate !== activeDay) {
          if (!state.lastActiveDate) {
            nextStreak = 1;
          } else {
            const prevMs = new Date(`${state.lastActiveDate}T00:00:00`).getTime();
            const curMs = new Date(`${activeDay}T00:00:00`).getTime();
            const diffDays = Math.round((curMs - prevMs) / 86_400_000);
            nextStreak = diffDays <= 1 ? state.currentStreak + 1 : 1;
          }
        }
        const nextLongest = Math.max(state.longestStreak, nextStreak);

        // Update daily quests progress
        const nextQuests = state.dailyQuests.map((q) => {
          if (q.claimed_at) return q;
          const matches =
            q.quest_type === 'log_actions' ||
            q.quest_type === 'any_actions' ||
            (q.quest_type === 'complete_tasks' && eventType === 'task_complete') ||
            (q.quest_type === 'check_habits' &&
              (eventType === 'habit_done' || eventType === 'habit_rest')) ||
            (q.quest_type === 'expense_log' && eventType === 'expense_log') ||
            (q.quest_type === 'focus_bonus' && eventType === 'focus_bonus');
          if (!matches) return q;
          return { ...q, progress_count: Math.min(q.target_count, q.progress_count + 1) };
        });

        // Update weekly boss HP
        let nextBoss = state.activeBoss;
        let bossDefeated = false;
        const newChests = [...state.unopenedChests];
        if (nextBoss && !nextBoss.defeated_at && bossDamage > 0) {
          const remainingHp = Math.max(0, nextBoss.current_hp - bossDamage);
          const defeatedNow = remainingHp === 0;
          nextBoss = {
            ...nextBoss,
            current_hp: remainingHp,
            defeated_at: defeatedNow ? nowIso : null,
          };
          if (defeatedNow) {
            bossDefeated = true;
            newChests.push({
              uuid: safeRandomUuid(),
              source: 'boss_victory',
              rarity: 'epic',
              reward_coins: 85,
              reward_xp: 120,
              unlocked_skin: 'midnight-arcade',
              unlocked_outfit: 'crown',
              opened_at: null,
            });
          }
        }

        // First-win local badge check
        const nextBadges = [...state.badges];
        if (
          eventType === 'task_complete' &&
          !nextBadges.some((b) => b.slug === 'first_win' && b.unlocked_at)
        ) {
          const def = BADGE_CATALOG.find((b) => b.slug === 'first_win');
          if (def) {
            nextBadges.push({ ...def, unlocked_at: nowIso });
          }
        }

        set({
          hp: nextHp,
          energy: nextEnergy,
          isExhausted: nextExhausted,
          exhaustedRecoveryCount: nextRecovery,
          xp: nextXp,
          level: nextLevel,
          coins: nextCoins,
          currentStreak: nextStreak,
          longestStreak: nextLongest,
          lastActiveDate: activeDay,
          comboCount: nextCombo,
          lastActionAtMs: nowMs,
          dailyCoinsEarned: state.dailyCoinsEarned + coinsAwarded,
          dailyQuests: nextQuests,
          activeBoss: nextBoss,
          unopenedChests: newChests,
          badges: nextBadges,
        });

        // Queue E2EE server gamification event
        const event: GamificationEvent = {
          uuid: safeRandomUuid(),
          event_type: eventType,
          entity_uuid: entityUuid,
          coins_awarded: coinsAwarded,
          xp_awarded: xpAwarded,
          boss_damage: bossDamage,
          occurred_at: nowIso,
          synced: false,
        };
        void db.gamification_events.put(event).catch(() => {});

        if (coords) {
          if (xpAwarded > 0) get().spawnParticle('xp', xpAwarded, coords.x, coords.y);
          if (coinsAwarded > 0) get().spawnParticle('coin', coinsAwarded, coords.x + 18, coords.y - 8);
        }

        get().setMascotMood(bossDamage >= 15 ? 'attack' : 'cheering', 1800);

        // Streak-earned cosmetics aligned with backend rules
        const streakSkins: SkinId[] = [];
        const streakOutfits: OutfitId[] = [];
        if (nextStreak >= 3) streakOutfits.push('shades');
        if (nextStreak >= 7) streakSkins.push('sunset-saffron');
        if (nextStreak >= 14) streakOutfits.push('zen-robe');
        if (streakSkins.length || streakOutfits.length) {
          useThemeStore.getState().unlockCosmetics({
            skins: streakSkins,
            outfits: streakOutfits,
          });
        }

        if (leveledUpTo) {
          const unlockedSkins: SkinId[] = [];
          const unlockedOutfits: OutfitId[] = [];
          if (leveledUpTo >= 3) {
            unlockedOutfits.push('shades');
          }
          if (leveledUpTo >= 4) {
            unlockedSkins.push('sunset-saffron');
          }
          if (leveledUpTo >= 7) {
            unlockedSkins.push('royal-gold');
          }
          useThemeStore.getState().unlockCosmetics({
            skins: unlockedSkins,
            outfits: unlockedOutfits,
          });
          get().pushCelebration({
            kind: 'level_up',
            title: `Level ${leveledUpTo} Reached!`,
            subtitle: 'Your PlanApe is growing stronger every day.',
            rewardXp: xpAwarded,
            rewardCoins: coinsAwarded,
            unlockedSkin: unlockedSkins[unlockedSkins.length - 1] ?? null,
            unlockedOutfit: unlockedOutfits[unlockedOutfits.length - 1] ?? null,
          });
        }

        if (bossDefeated && nextBoss) {
          useThemeStore.getState().unlockCosmetics({
            skins: ['midnight-arcade'],
            outfits: ['crown'],
          });
          get().pushCelebration({
            kind: 'boss_victory',
            title: `${nextBoss.name} Defeated!`,
            subtitle: 'A Mystery Epic Chest dropped into your inventory!',
            rewardCoins: 85,
            rewardXp: 120,
            unlockedSkin: 'midnight-arcade',
            unlockedOutfit: 'crown',
          });
        }

        return {
          xpAwarded,
          coinsAwarded,
          bossDamage,
          combo: nextCombo,
          leveledUpTo,
          bossDefeated,
        };
      },

      useSurvivalItemLocally: (item, questUuid) => {
        const def = SURVIVAL_ITEMS.find((i) => i.type === item);
        if (!def) return { ok: false, message: 'Unknown survival item.' };

        const state = get();
        if (state.coins < def.costCoins) {
          return {
            ok: false,
            message: `Need ${def.costCoins} coins (you have ${state.coins}). Complete tasks or borrow from Community!`,
          };
        }

        if (item === 'potion') {
          const nextHp = Math.min(state.maxHp, state.hp + 35);
          set({
            coins: state.coins - def.costCoins,
            hp: nextHp,
            isExhausted: false,
            exhaustedRecoveryCount: 0,
          });
          get().setMascotMood('cheering', 2000);
          return { ok: true, message: 'Healing Potion used! +35 HP restored.' };
        }

        if (item === 'freeze') {
          set({
            coins: state.coins - def.costCoins,
            freezesAvailable: state.freezesAvailable + 1,
          });
          return { ok: true, message: 'Streak Freeze equipped! Your streak is protected.' };
        }

        if (item === 'boss_strike') {
          if (!state.activeBoss || state.activeBoss.defeated_at) {
            return { ok: false, message: 'No active Weekly Boss to strike right now.' };
          }
          const nextHp = Math.max(0, state.activeBoss.current_hp - 45);
          const defeated = nextHp === 0;
          const nowIso = new Date().toISOString();
          const nextChests = [...state.unopenedChests];
          if (defeated) {
            nextChests.push({
              uuid: safeRandomUuid(),
              source: 'boss_victory',
              rarity: 'epic',
              reward_coins: 85,
              reward_xp: 120,
              unlocked_skin: 'midnight-arcade',
              unlocked_outfit: 'crown',
              opened_at: null,
            });
            useThemeStore.getState().unlockCosmetics({
              skins: ['midnight-arcade'],
              outfits: ['crown'],
            });
          }
          set({
            coins: state.coins - def.costCoins,
            activeBoss: {
              ...state.activeBoss,
              current_hp: nextHp,
              defeated_at: defeated ? nowIso : null,
            },
            unopenedChests: nextChests,
          });
          get().setMascotMood('attack', 2000);
          return {
            ok: true,
            message: defeated ? 'CRITICAL FINISH! Weekly Boss defeated!' : 'Boss Raid Strike landed 45 damage!',
          };
        }

        if (item === 'boss_shield') {
          const until = new Date(Date.now() + 24 * 3600_000).toISOString();
          set({
            coins: state.coins - def.costCoins,
            bossShieldUntil: until,
          });
          return { ok: true, message: 'Boss Shield active for 24 hours!' };
        }

        if (item === 'quest_reroll') {
          const target =
            state.dailyQuests.find((q) => q.uuid === questUuid && !q.claimed_at) ??
            state.dailyQuests.find((q) => !q.claimed_at);
          if (!target) {
            return { ok: false, message: 'No unclaimed quest available to reroll.' };
          }
          const rerollPool = [
            {
              quest_type: 'complete_tasks',
              title: 'Complete 3 tasks today',
              target_count: 3,
              reward_coins: 25,
              reward_xp: 40,
            },
            {
              quest_type: 'check_habits',
              title: 'Check off 2 habits',
              target_count: 2,
              reward_coins: 25,
              reward_xp: 40,
            },
            {
              quest_type: 'log_actions',
              title: 'Score 4 daily wins',
              target_count: 4,
              reward_coins: 35,
              reward_xp: 60,
            },
            {
              quest_type: 'expense_log',
              title: 'Log 2 money entries',
              target_count: 2,
              reward_coins: 20,
              reward_xp: 35,
            },
          ].filter((tpl) => tpl.quest_type !== target.quest_type);
          const replacement = rerollPool[Math.floor(Math.random() * rerollPool.length)] ?? rerollPool[0];
          const nextQuests = state.dailyQuests.map((q) =>
            q.uuid === target.uuid
              ? {
                  ...q,
                  title: replacement.title,
                  quest_type: replacement.quest_type,
                  target_count: replacement.target_count,
                  progress_count: 0,
                  reward_coins: replacement.reward_coins,
                  reward_xp: replacement.reward_xp,
                }
              : q,
          );
          set({
            coins: state.coins - def.costCoins,
            dailyQuests: nextQuests,
          });
          return { ok: true, message: 'Daily Quest rerolled!' };
        }

        return { ok: false, message: 'Could not use item.' };
      },

      claimDailyQuestLocally: (questUuid) => {
        const state = get();
        const quest = state.dailyQuests.find((q) => q.uuid === questUuid);
        if (!quest || quest.claimed_at || quest.progress_count < quest.target_count) {
          return false;
        }
        const nowIso = new Date().toISOString();
        const nextXp = state.xp + quest.reward_xp;
        const nextLevel = getLevelFromXp(nextXp);
        set({
          coins: state.coins + quest.reward_coins,
          xp: nextXp,
          level: nextLevel,
          dailyQuests: state.dailyQuests.map((q) =>
            q.uuid === questUuid ? { ...q, claimed_at: nowIso } : q,
          ),
        });
        get().setMascotMood('cheering', 2000);
        return true;
      },

      openChestLocally: (chestUuid) => {
        const state = get();
        const chest = state.unopenedChests.find((c) => c.uuid === chestUuid);
        if (!chest || chest.opened_at) return null;

        const opened: RewardChest = { ...chest, opened_at: new Date().toISOString() };
        const nextXp = state.xp + chest.reward_xp;
        const nextLevel = getLevelFromXp(nextXp);
        set({
          coins: state.coins + chest.reward_coins,
          xp: nextXp,
          level: nextLevel,
          unopenedChests: state.unopenedChests.filter((c) => c.uuid !== chestUuid),
        });

        useThemeStore.getState().unlockCosmetics({
          skins: chest.unlocked_skin ? [chest.unlocked_skin] : undefined,
          outfits: chest.unlocked_outfit ? [chest.unlocked_outfit] : undefined,
        });

        get().pushCelebration({
          kind: 'chest',
          title: `${chest.rarity.toUpperCase()} Mystery Chest!`,
          subtitle: 'Look what your PlanApe uncovered!',
          rewardCoins: chest.reward_coins,
          rewardXp: chest.reward_xp,
          unlockedSkin: chest.unlocked_skin,
          unlockedOutfit: chest.unlocked_outfit,
          rarity: chest.rarity,
        });

        return opened;
      },

      pushCelebration: (payload) =>
        set((state) => ({
          celebrationQueue: [
            ...state.celebrationQueue,
            { ...payload, id: safeRandomUuid() },
          ],
        })),

      shiftCelebration: () =>
        set((state) => ({
          celebrationQueue: state.celebrationQueue.slice(1),
        })),

      spawnParticle: (kind, amount, x, y) => {
        const id = safeRandomUuid();
        set((state) => ({
          flyingParticles: [...state.flyingParticles, { id, kind, amount, x, y }],
        }));
        window.setTimeout(() => {
          get().removeParticle(id);
        }, 950);
      },

      removeParticle: (id) =>
        set((state) => ({
          flyingParticles: state.flyingParticles.filter((p) => p.id !== id),
        })),

      setMascotMood: (mood, revertAfterMs) => {
        if (moodTimer) {
          window.clearTimeout(moodTimer);
          moodTimer = null;
        }
        set({ mascotMood: mood });
        if (revertAfterMs && revertAfterMs > 0) {
          moodTimer = window.setTimeout(() => {
            const { isExhausted, hp } = get();
            set({ mascotMood: isExhausted || hp <= 20 ? 'exhausted' : 'happy' });
            moodTimer = null;
          }, revertAfterMs);
        }
      },

      syncFromUser: (user) => {
        set((state) => ({
          xp: user.xp ?? state.xp,
          level: user.level ?? state.level,
          coins: user.coins ?? state.coins,
          hp: user.hp ?? state.hp,
          maxHp: user.max_hp ?? state.maxHp,
          energy: user.energy ?? state.energy,
          maxEnergy: user.max_energy ?? state.maxEnergy,
          isExhausted: user.is_exhausted ?? state.isExhausted,
          repPlus: user.rep_plus ?? state.repPlus,
          currentStreak: user.current_streak ?? state.currentStreak,
          longestStreak: user.longest_streak ?? state.longestStreak,
          lastActiveDate: user.last_active_date ?? state.lastActiveDate,
          freezesAvailable: user.freezes_available ?? state.freezesAvailable,
          comboCount: user.combo_count ?? state.comboCount,
          mascotMood: user.is_exhausted ? 'exhausted' : state.mascotMood,
        }));
        const cur = get();
        const skins: SkinId[] = [];
        const outfits: OutfitId[] = [];
        if (cur.level >= 3 || cur.currentStreak >= 3) outfits.push('shades');
        if (cur.level >= 4 || cur.currentStreak >= 7) skins.push('sunset-saffron');
        if (cur.currentStreak >= 14) outfits.push('zen-robe');
        if (cur.repPlus >= 5) outfits.push('golden-aura');
        if (cur.level >= 7 || cur.repPlus >= 10) skins.push('royal-gold');
        if (skins.length || outfits.length) {
          useThemeStore.getState().unlockCosmetics({ skins, outfits });
        }
      },

      hydrateRpgStats: (stats) => {
        set((state) => ({
          hp: stats.hp ?? state.hp,
          maxHp: stats.max_hp ?? state.maxHp,
          energy: stats.energy ?? state.energy,
          maxEnergy: stats.max_energy ?? state.maxEnergy,
          isExhausted: stats.is_exhausted ?? state.isExhausted,
          exhaustedRecoveryCount:
            stats.exhausted_recovery_count ?? state.exhaustedRecoveryCount,
          xp: stats.xp ?? state.xp,
          level: stats.level ?? state.level,
          coins: stats.coins ?? state.coins,
          repPlus: stats.rep_plus ?? state.repPlus,
          currentStreak: stats.current_streak ?? state.currentStreak,
          longestStreak: stats.longest_streak ?? state.longestStreak,
          freezesAvailable: stats.freezes_available ?? state.freezesAvailable,
          comboCount: stats.combo_count ?? state.comboCount,
          dailyCoinsEarned: stats.daily_coins_earned ?? state.dailyCoinsEarned,
          bossShieldUntil: stats.boss_shield_until ?? state.bossShieldUntil,
        }));
        const cur = get();
        const skins: SkinId[] = [];
        const outfits: OutfitId[] = [];
        if (cur.level >= 3 || cur.currentStreak >= 3) outfits.push('shades');
        if (cur.level >= 4 || cur.currentStreak >= 7) skins.push('sunset-saffron');
        if (cur.currentStreak >= 14) outfits.push('zen-robe');
        if (cur.repPlus >= 5) outfits.push('golden-aura');
        if (cur.level >= 7 || cur.repPlus >= 10) skins.push('royal-gold');
        if (skins.length || outfits.length) {
          useThemeStore.getState().unlockCosmetics({ skins, outfits });
        }
      },

      hydrateFullRpgResponse: (res) => {
        get().hydrateRpgStats(res.rpg);
        set({
          dailyQuests: res.daily_quests ?? get().dailyQuests,
          activeBoss: res.active_boss ?? get().activeBoss,
          bossParticipants: res.boss_participants ?? get().bossParticipants,
          unopenedChests: res.unopened_chests ?? get().unopenedChests,
          badges: res.badges ?? get().badges,
        });
        useThemeStore.getState().unlockCosmetics({
          skins: res.unlocked_skins,
          outfits: res.unlocked_outfits,
        });
      },

      appendChests: (chests) =>
        set((state) => {
          const existingIds = new Set(state.unopenedChests.map((c) => c.uuid));
          const fresh = chests.filter((c) => !existingIds.has(c.uuid) && !c.opened_at);
          return fresh.length
            ? { unopenedChests: [...state.unopenedChests, ...fresh] }
            : state;
        }),

      appendBadges: (badges) =>
        set((state) => {
          const map = new Map(state.badges.map((b) => [b.slug, b]));
          for (const b of badges) {
            map.set(b.slug, b);
          }
          return { badges: Array.from(map.values()) };
        }),

      hydrateSyncCollections: (payload) =>
        set((state) => ({
          dailyQuests: payload.daily_quests ?? state.dailyQuests,
          activeBoss:
            payload.active_boss !== undefined && payload.active_boss !== null
              ? payload.active_boss
              : state.activeBoss,
          unopenedChests: payload.unopened_chests ?? state.unopenedChests,
          badges: payload.badges ?? state.badges,
        })),

      resetToDefaults: () => {
        if (moodTimer) {
          window.clearTimeout(moodTimer);
          moodTimer = null;
        }
        const today = getLocalIsoDate();
        const weekKey = getWeekKey();
        set({
          hp: MAX_HP,
          maxHp: MAX_HP,
          energy: MAX_ENERGY,
          maxEnergy: MAX_ENERGY,
          isExhausted: false,
          exhaustedRecoveryCount: 0,
          xp: 0,
          level: 1,
          coins: 0,
          repPlus: 0,
          currentStreak: 0,
          longestStreak: 0,
          lastActiveDate: null,
          freezesAvailable: 0,
          comboCount: 0,
          lastActionAtMs: 0,
          dailyCoinsEarned: 0,
          dailyCoinsDate: today,
          bossShieldUntil: null,
          dailyQuests: createDailyQuestsForDate(today),
          unopenedChests: [],
          activeBoss: createWeeklyBossForWeek(weekKey, 1),
          bossParticipants: [],
          badges: [],
          celebrationQueue: [],
          flyingParticles: [],
          mascotMood: 'happy',
        });
      },
    }),
    {
      name: 'planape-rpg-v2',
      partialize: (state) => ({
        hp: state.hp,
        maxHp: state.maxHp,
        energy: state.energy,
        maxEnergy: state.maxEnergy,
        isExhausted: state.isExhausted,
        exhaustedRecoveryCount: state.exhaustedRecoveryCount,
        xp: state.xp,
        level: state.level,
        coins: state.coins,
        repPlus: state.repPlus,
        currentStreak: state.currentStreak,
        longestStreak: state.longestStreak,
        lastActiveDate: state.lastActiveDate,
        freezesAvailable: state.freezesAvailable,
        comboCount: state.comboCount,
        lastActionAtMs: state.lastActionAtMs,
        dailyCoinsEarned: state.dailyCoinsEarned,
        dailyCoinsDate: state.dailyCoinsDate,
        bossShieldUntil: state.bossShieldUntil,
        dailyQuests: state.dailyQuests,
        unopenedChests: state.unopenedChests,
        activeBoss: state.activeBoss,
        bossParticipants: state.bossParticipants,
        badges: state.badges,
      }),
    },
  ),
);
