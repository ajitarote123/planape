import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Gift,
  Heart,
  Lock,
  RefreshCw,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { getEffectiveActionThreshold, MODULE_MAP } from '@/constants/modules';
import { DAILY_COIN_CAP, getXpLevelProgress, SURVIVAL_ITEMS } from '@/constants/rpg';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { rpgApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { buildShareUrl, sanitizeHandle, shareContent } from '@/lib/share';
import { generatePlanApeShareImage } from '@/lib/shareImage';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import type { BadgeItem, RewardChest, SurvivalItemType } from '@/types';

export function QuestsBossTab() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const powerMode = useProgressionStore((s) => s.powerMode);
  const totalActionsCount = useProgressionStore((s) => s.totalActionsCount);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const user = useAuthStore((s) => s.user);
  const activeSkin = useThemeStore((s) => s.activeSkin);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const unlockCosmetics = useThemeStore((s) => s.unlockCosmetics);

  const hp = useRpgStore((s) => s.hp);
  const maxHp = useRpgStore((s) => s.maxHp);
  const energy = useRpgStore((s) => s.energy);
  const maxEnergy = useRpgStore((s) => s.maxEnergy);
  const isExhausted = useRpgStore((s) => s.isExhausted);
  const exhaustedRecoveryCount = useRpgStore((s) => s.exhaustedRecoveryCount);
  const xp = useRpgStore((s) => s.xp);
  const level = useRpgStore((s) => s.level);
  const coins = useRpgStore((s) => s.coins);
  const dailyCoinsEarned = useRpgStore((s) => s.dailyCoinsEarned);
  const freezesAvailable = useRpgStore((s) => s.freezesAvailable);
  const bossShieldUntil = useRpgStore((s) => s.bossShieldUntil);
  const dailyQuests = useRpgStore((s) => s.dailyQuests);
  const unopenedChests = useRpgStore((s) => s.unopenedChests);
  const activeBoss = useRpgStore((s) => s.activeBoss);
  const bossParticipants = useRpgStore((s) => s.bossParticipants);
  const mascotMood = useRpgStore((s) => s.mascotMood);

  const ensureTodayQuestsAndBoss = useRpgStore((s) => s.ensureTodayQuestsAndBoss);
  const hydrateFullRpgResponse = useRpgStore((s) => s.hydrateFullRpgResponse);
  const hydrateRpgStats = useRpgStore((s) => s.hydrateRpgStats);
  const appendChests = useRpgStore((s) => s.appendChests);
  const appendBadges = useRpgStore((s) => s.appendBadges);
  const claimDailyQuestLocally = useRpgStore((s) => s.claimDailyQuestLocally);
  const openChestLocally = useRpgStore((s) => s.openChestLocally);
  const applySurvivalItemLocally = useRpgStore((s) => s.useSurvivalItemLocally);
  const pushCelebration = useRpgStore((s) => s.pushCelebration);
  const setMascotMood = useRpgStore((s) => s.setMascotMood);
  const spawnParticle = useRpgStore((s) => s.spawnParticle);

  const { onCoinEarn, onBossHit, onChestOpen, onError } = useSoundEffects();

  const [friendHandleInput, setFriendHandleInput] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const questsUnlocked = isUnlocked('rpg_battle');

  useEffect(() => {
    ensureTodayQuestsAndBoss();
    if (!questsUnlocked || !isCloudBacked) return;
    let active = true;
    void (async () => {
      try {
        await syncWithCloud();
        const res = await rpgApi.getState();
        if (active) hydrateFullRpgResponse(res);
      } catch {
        // Offline fallback preserves local RPG state
      }
    })();
    return () => {
      active = false;
    };
  }, [questsUnlocked, isCloudBacked, ensureTodayQuestsAndBoss, hydrateFullRpgResponse]);

  if (!questsUnlocked) {
    const def = MODULE_MAP.rpg_battle;
    const target = Math.max(1, getEffectiveActionThreshold(def, powerMode));
    const current = Math.min(totalActionsCount, target);
    const pct = Math.min(100, Math.round((current / target) * 100));

    return (
      <div className="card-tactile p-6 text-center space-y-4">
        <div className="mx-auto flex justify-center">
          <PlanApeMascot mood="focus" outfit={activeOutfit} size="lg" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-extrabold text-indigo-600 dark:text-indigo-300">
          <Lock className="h-3.5 w-3.5" />
          Stage {def.stage} Locked
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-text-primary">{def.title}</h2>
          <p className="mt-1 text-sm text-text-secondary">{def.description}</p>
        </div>
        <div className="mx-auto max-w-md rounded-2xl border border-border bg-bg-secondary/60 p-4 text-left space-y-2">
          <div className="flex justify-between text-xs font-extrabold">
            <span className="text-text-secondary">Unlock: {def.unlockHint}</span>
            <span className="font-mono text-accent-primary">
              {current}/{target} actions
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-card">
            <div className="h-full rounded-full bg-accent-primary" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to="/" className="btn-tactile-primary">
            <span>Do Today Tasks</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/settings" className="btn-tactile-secondary">
            <span>Power Mode</span>
          </Link>
        </div>
      </div>
    );
  }

  const questRerollCost =
    SURVIVAL_ITEMS.find((i) => i.type === 'quest_reroll')?.costCoins ?? 15;
  const xpProgress = getXpLevelProgress(xp);
  const hpPct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));
  const energyPct = Math.max(
    0,
    Math.min(100, Math.round((energy / Math.max(1, maxEnergy)) * 100)),
  );
  const bossPct = activeBoss
    ? Math.max(0, Math.min(100, Math.round((activeBoss.current_hp / Math.max(1, activeBoss.max_hp)) * 100)))
    : 0;
  const shieldActive = Boolean(
    bossShieldUntil && new Date(bossShieldUntil).getTime() > Date.now(),
  );

  const handleUseItem = async (item: SurvivalItemType, questUuid?: string) => {
    const def = SURVIVAL_ITEMS.find((i) => i.type === item);
    if (!def || busyKey) return;

    if (coins < def.costCoins) {
      onError();
      toast.error(`Need ${def.costCoins} coins (you have ${coins}).`);
      return;
    }

    const wasBossDefeated = Boolean(activeBoss?.defeated_at);
    setBusyKey(`item-${item}-${questUuid ?? ''}`);
    try {
      let defeatedNow = false;
      if (isCloudBacked) {
        const res = await rpgApi.useItem(item, questUuid);
        hydrateRpgStats(res.rpg);
        useRpgStore.setState((s) => ({
          activeBoss: res.active_boss ?? s.activeBoss,
          dailyQuests: res.daily_quests ?? s.dailyQuests,
        }));
        const extra = res as typeof res & {
          new_chests?: RewardChest[];
          new_badges?: BadgeItem[];
        };
        if (extra.new_chests?.length) {
          appendChests(extra.new_chests);
        }
        if (extra.new_badges?.length) {
          appendBadges(extra.new_badges);
        }
        defeatedNow = Boolean(res.active_boss?.defeated_at && !wasBossDefeated);
        if (defeatedNow) {
          void rpgApi.getState().then(hydrateFullRpgResponse).catch(() => {});
        }
      } else {
        const localRes = applySurvivalItemLocally(item, questUuid);
        if (!localRes.ok) {
          onError();
          toast.error(localRes.message);
          return;
        }
        defeatedNow = Boolean(useRpgStore.getState().activeBoss?.defeated_at && !wasBossDefeated);
      }

      if (item === 'boss_strike') {
        onBossHit(true);
        setMascotMood('attack', 1800);
        if (defeatedNow && activeBoss) {
          pushCelebration({
            kind: 'boss_victory',
            title: `${activeBoss.name} Defeated!`,
            subtitle: 'Critical Boss Raid Strike sealed the victory!',
          });
        } else {
          toast.success('⚡ Critical Boss Strike landed!');
        }
      } else {
        onCoinEarn();
        setMascotMood('cheering', 1500);
        toast.success(`${def.emoji} ${def.name} used!`);
      }
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not use survival item.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimQuest = async (questUuid: string, buttonEl?: HTMLButtonElement | null) => {
    if (busyKey) return;
    setBusyKey(`quest-${questUuid}`);
    try {
      const rect = buttonEl?.getBoundingClientRect();
      const coords = rect
        ? { x: rect.left + rect.width / 2, y: rect.top }
        : { x: window.innerWidth * 0.5, y: 240 };

      if (isCloudBacked) {
        const res = await rpgApi.claimQuest(questUuid);
        hydrateRpgStats(res.rpg);
        useRpgStore.setState((s) => ({
          dailyQuests: s.dailyQuests.map((q) => (q.uuid === questUuid ? res.quest : q)),
        }));
        if (res.new_chests?.length) {
          appendChests(res.new_chests);
        }
        if (res.new_badges?.length) {
          appendBadges(res.new_badges);
        }
        spawnParticle('coin', res.coins_awarded, coords.x, coords.y);
        spawnParticle('xp', res.xp_awarded, coords.x - 16, coords.y + 8);
        if (res.coins_auto_repaid && res.coins_auto_repaid > 0) {
          toast.success(
            `Quest claimed! +${res.coins_awarded} 🪙 (${res.coins_auto_repaid} 🪙 auto-repaid loan)`,
          );
        } else {
          toast.success(`Quest claimed! +${res.coins_awarded} 🪙 & +${res.xp_awarded} XP`);
        }
      } else {
        const ok = claimDailyQuestLocally(questUuid);
        if (!ok) {
          onError();
          return;
        }
        const quest = dailyQuests.find((q) => q.uuid === questUuid);
        if (quest) {
          spawnParticle('coin', quest.reward_coins, coords.x, coords.y);
          spawnParticle('xp', quest.reward_xp, coords.x - 16, coords.y + 8);
        }
        toast.success('Quest reward claimed!');
      }
      onCoinEarn();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not claim quest.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleOpenChest = async (chestUuid: string) => {
    if (busyKey) return;
    setBusyKey(`chest-${chestUuid}`);
    try {
      if (isCloudBacked) {
        const res = await rpgApi.openChest(chestUuid);
        hydrateRpgStats(res.rpg);
        useRpgStore.setState((s) => ({
          unopenedChests: s.unopenedChests.filter((c) => c.uuid !== chestUuid),
        }));
        unlockCosmetics({
          skins: res.unlocked_skin ? [res.unlocked_skin] : undefined,
          outfits: res.unlocked_outfit ? [res.unlocked_outfit] : undefined,
        });
        if (res.new_chests?.length) {
          appendChests(res.new_chests);
        }
        if (res.new_badges?.length) {
          appendBadges(res.new_badges);
        }
        onChestOpen();
        pushCelebration({
          kind: 'chest',
          title: `${res.chest.rarity.toUpperCase()} Mystery Chest!`,
          subtitle: 'Look what your PlanApe uncovered!',
          rewardCoins: res.coins_awarded,
          rewardXp: res.xp_awarded,
          unlockedSkin: res.unlocked_skin,
          unlockedOutfit: res.unlocked_outfit,
          rarity: res.chest.rarity,
        });
      } else {
        const opened = openChestLocally(chestUuid);
        if (opened) {
          onChestOpen();
        }
      }
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not open chest.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleJoinCoop = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeBoss || busyKey) return;
    if (!isCloudBacked) {
      toast.error('Create an Anonymous Cloud Backup or sign in to raid Co-Op with friends!');
      return;
    }

    setBusyKey('coop-join');
    try {
      const cleanHandle = friendHandleInput.trim().replace(/^@/, '') || undefined;
      const res = await rpgApi.joinCoopBoss({
        boss_uuid: activeBoss.is_coop && !cleanHandle ? activeBoss.uuid : undefined,
        friend_handle: cleanHandle,
      });
      useRpgStore.setState({
        activeBoss: res.active_boss,
        bossParticipants: res.boss_participants,
      });
      setFriendHandleInput('');
      toast.success(
        cleanHandle
          ? `Joined Co-Op Boss Raid with @${cleanHandle}!`
          : 'Co-Op Boss Raid mode activated!',
      );
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not join Co-Op raid.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Exhausted Recovery Banner */}
      {(isExhausted || hp === 0) && (
        <div className="card-tactile border-rose-500/40 bg-rose-500/10 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <PlanApeMascot mood="exhausted" outfit={activeOutfit} size="sm" />
            <div>
              <p className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                Your PlanApe is Exhausted (0 HP)
              </p>
              <p className="text-xs text-text-secondary">
                No coin earnings while resting. Finish{' '}
                <span className="font-bold">{Math.max(0, 2 - exhaustedRecoveryCount)} more real task/habit</span>{' '}
                OR drink a Healing Potion (25 🪙) to recover right now!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleUseItem('potion')}
            disabled={coins < 25 || busyKey !== null}
            className="btn-tactile-primary shrink-0 px-4 py-2 text-xs"
          >
            <span>🧪 Drink Potion (25 🪙)</span>
          </button>
        </div>
      )}

      {/* Ape HP, Energy & Level Bar Card */}
      <section className="card-tactile p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <PlanApeMascot
              mood={isExhausted || hp === 0 ? 'exhausted' : mascotMood}
              outfit={activeOutfit}
              size="lg"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-xl bg-indigo-500/15 px-2.5 py-0.5 font-mono text-xs font-extrabold text-indigo-600 dark:text-indigo-300">
                  Level {level}
                </span>
                <span className="font-mono text-xs font-bold text-text-muted">
                  {xpProgress.currentInLevel}/{xpProgress.neededForNext} XP
                </span>
              </div>
              <div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-bg-secondary">
                <div
                  className="h-full rounded-full bg-indigo-500 transition-all"
                  style={{ width: `${xpProgress.percent}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold text-text-muted">
                <span>🪙 {dailyCoinsEarned}/{DAILY_COIN_CAP} daily cap</span>
                <span>❄️ {freezesAvailable} freezes</span>
                {shieldActive && (
                  <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                    <Shield className="h-3 w-3" /> Shielded
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* HP & Energy Bars */}
          <div className="flex-1 space-y-3 sm:pl-4 sm:border-l sm:border-border">
            <div>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
                  <Heart className="h-3.5 w-3.5 fill-current" /> Ape HP
                </span>
                <span className="font-mono num-tabular text-text-primary">
                  {hp} / {maxHp}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-bg-secondary">
                <motion.div
                  className="h-full rounded-full bg-rose-500"
                  animate={{ width: `${hpPct}%` }}
                  transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="flex items-center gap-1 text-cyan-600 dark:text-cyan-400">
                  <Zap className="h-3.5 w-3.5 fill-current" /> Focus Energy
                </span>
                <span className="font-mono num-tabular text-text-primary">
                  {energy} / {maxEnergy}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-bg-secondary">
                <motion.div
                  className="h-full rounded-full bg-cyan-500"
                  animate={{ width: `${energyPct}%` }}
                  transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Weekly Boss Battle Card */}
      {activeBoss && (
        <section className="card-tactile p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-600 dark:text-rose-400">
                  <Swords className="h-3.5 w-3.5" />
                  Weekly Boss · Lvl {activeBoss.level}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-text-secondary">
                  <Users className="h-3 w-3" />
                  {activeBoss.is_coop ? 'Co-Op Raid' : 'Solo Battle'}
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-extrabold text-text-primary">
                {activeBoss.name}
              </h2>
              {activeBoss.title && (
                <p className="text-xs font-semibold text-text-muted">{activeBoss.title}</p>
              )}
            </div>

            <div className="text-right">
              <p className="font-mono text-sm font-extrabold num-tabular text-rose-600 dark:text-rose-400">
                {activeBoss.current_hp} / {activeBoss.max_hp} HP
              </p>
              <p className="text-[11px] font-semibold text-text-muted">Week {activeBoss.week_key}</p>
            </div>
          </div>

          <div className="h-4 w-full overflow-hidden rounded-full bg-bg-secondary p-0.5">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-500"
              animate={{ width: `${bossPct}%` }}
              transition={{ type: 'spring', stiffness: 150, damping: 20 }}
            />
          </div>

          {activeBoss.defeated_at ? (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              🏆 Boss Defeated this week! Open your Mystery Chest below and stay sharp for next week&apos;s challenger.
            </div>
          ) : (
            <form onSubmit={handleJoinCoop} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={friendHandleInput}
                onChange={(e) => setFriendHandleInput(e.target.value)}
                placeholder="Invite or join @friend-handle (leave blank for open Co-Op)"
                aria-label="Friend handle for Co-Op boss"
                className="flex-1 rounded-2xl border border-border bg-bg-primary px-3.5 py-2 text-xs font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={busyKey === 'coop-join'}
                className="btn-tactile-secondary px-4 py-2 text-xs"
              >
                <Users className="h-3.5 w-3.5" />
                <span>{activeBoss.is_coop ? 'Join / Invite Co-Op' : 'Switch to Co-Op'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const clean = isCloudBacked ? sanitizeHandle(user.handle) : '';
                  const url = buildShareUrl(user.handle, isCloudBacked);
                  const msg = clean
                    ? `Team up with me (@${clean}) to defeat ${activeBoss.name} in PlanApe! ⚔️🦍`
                    : `Join me on PlanApe to battle weekly RPG bosses (${activeBoss.name})! ⚔️🦍`;
                  void (async () => {
                    let imageFile: File | null = null;
                    try {
                      const img = await generatePlanApeShareImage({
                        badgeLabel: 'WEEKLY CO-OP BOSS RAID',
                        headline: activeBoss.name,
                        subtitle: `${activeBoss.current_hp}/${activeBoss.max_hp} HP left — join my squad in PlanApe!`,
                        handle: user.handle,
                        userName: user.name,
                        isCloudBacked,
                        stats: [`Lvl ${level}`, `Week ${activeBoss.week_key}`, `${bossParticipants.length || 1} Raider(s)`],
                        shareUrl: url,
                        skin: activeSkin,
                        outfit: activeOutfit,
                        mood: 'attack',
                      });
                      imageFile = img.file;
                    } catch {
                      // Fallback to text/URL share
                    }
                    const res = await shareContent({
                      title: `PlanApe Co-Op Boss — ${activeBoss.name}`,
                      text: msg,
                      url,
                      imageFile,
                    });
                    if (res === 'copied') toast.success('Co-Op invite copied!');
                  })();
                }}
                className="btn-tactile-secondary px-3 py-2 text-xs"
              >
                <Share2 className="h-3.5 w-3.5 text-accent-primary" />
                <span>Share</span>
              </button>
            </form>
          )}

          {bossParticipants.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-border/70">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
                Raid Squad Damage
              </p>
              <div className="flex flex-wrap gap-2">
                {bossParticipants.map((p) => (
                  <Link
                    key={p.handle}
                    to={`/u/${p.handle}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-bg-secondary/60 px-2.5 py-1.5 text-xs font-bold hover:border-accent-primary"
                  >
                    <PlanApeMascot mood="attack" outfit={p.active_outfit ?? 'starter'} size="xs" />
                    <span>@{p.handle}</span>
                    <span className="font-mono text-rose-600 dark:text-rose-400">
                      -{p.damage_dealt} HP
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Mystery Reward Chests */}
      {unopenedChests.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
            <Gift className="h-4 w-4 text-amber-500" />
            <span>Mystery Reward Chests ({unopenedChests.length})</span>
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {unopenedChests.map((chest) => (
              <div
                key={chest.uuid}
                className="card-tactile border-amber-500/40 bg-amber-500/5 p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <motion.div
                    animate={{ rotate: [0, -6, 6, -3, 0], scale: [1, 1.06, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/20 text-2xl"
                  >
                    🎁
                  </motion.div>
                  <div>
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-700 dark:text-amber-300">
                      {chest.rarity} Chest
                    </span>
                    <p className="mt-1 text-sm font-extrabold text-text-primary">
                      Mystery Reward Waiting
                    </p>
                    <p className="text-[11px] font-semibold text-text-muted">
                      Source: {chest.source.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleOpenChest(chest.uuid)}
                  disabled={busyKey === `chest-${chest.uuid}`}
                  className="btn-tactile-gold shrink-0 px-3.5 py-2 text-xs"
                >
                  Open
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3 Daily Quests */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-primary" />
            <span>3 Daily Quests</span>
          </h2>
          <span className="text-xs font-semibold text-text-muted">
            Resets daily at midnight
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {dailyQuests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress_count / Math.max(1, q.target_count)) * 100));
            const ready = q.progress_count >= q.target_count && !q.claimed_at;
            const claimed = Boolean(q.claimed_at);

            return (
              <div
                key={q.uuid}
                className={cn(
                  'card-tactile p-4 flex flex-col justify-between gap-3',
                  ready && 'border-amber-500/50 bg-amber-500/5',
                  claimed && 'opacity-70',
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-extrabold text-text-primary">{q.title}</p>
                    {!claimed && !ready && (
                      <button
                        type="button"
                        onClick={() => void handleUseItem('quest_reroll', q.uuid)}
                        disabled={coins < questRerollCost || busyKey !== null}
                        title={`Reroll quest (${questRerollCost} coins)`}
                        className="rounded-lg border border-border p-1 text-text-muted hover:text-text-primary disabled:opacity-40"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-bg-secondary">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        claimed || ready ? 'bg-amber-500' : 'bg-accent-primary',
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-bold text-text-muted">
                    <span className="font-mono">
                      {q.progress_count}/{q.target_count}
                    </span>
                    <span className="font-mono text-amber-600 dark:text-amber-400">
                      +{q.reward_coins}🪙 · +{q.reward_xp} XP
                    </span>
                  </div>
                </div>

                {claimed ? (
                  <span className="rounded-xl bg-emerald-500/15 py-1.5 text-center text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    Claimed ✓
                  </span>
                ) : ready ? (
                  <button
                    type="button"
                    onClick={(e) => void handleClaimQuest(q.uuid, e.currentTarget)}
                    disabled={busyKey === `quest-${q.uuid}`}
                    className="btn-tactile-gold w-full py-2 text-xs"
                  >
                    Claim Reward
                  </button>
                ) : (
                  <span className="rounded-xl bg-bg-secondary py-1.5 text-center text-[11px] font-bold text-text-muted">
                    In Progress
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Coin Survival Fuel Bar */}
      <section className="card-tactile p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-text-primary">
              Coin Survival Fuel
            </h2>
            <p className="text-xs text-text-secondary">
              Use earned coins only for streaks, HP recovery &amp; boss raids (cosmetics are never sold).
            </p>
          </div>
          <span className="pill-stat font-mono text-amber-600 dark:text-amber-400">
            🪙 {coins} available
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {SURVIVAL_ITEMS.map((item) => {
            const affordable = coins >= item.costCoins;
            return (
              <div
                key={item.type}
                className="flex flex-col justify-between gap-2.5 rounded-2xl border border-border bg-bg-secondary/50 p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{item.emoji}</span>
                    <span className="font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400">
                      {item.costCoins} 🪙
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-extrabold text-text-primary">{item.name}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!affordable || busyKey !== null}
                  onClick={() => void handleUseItem(item.type)}
                  className={cn(
                    'w-full py-1.5 text-xs',
                    affordable ? 'btn-tactile-primary' : 'btn-tactile-secondary opacity-60',
                  )}
                >
                  Use ({item.costCoins} 🪙)
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
