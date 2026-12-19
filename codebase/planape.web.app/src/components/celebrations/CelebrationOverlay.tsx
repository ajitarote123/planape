import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Share2, Sparkles, Trophy, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { MODULE_MAP } from '@/constants/modules';
import { APE_OUTFITS, EARNED_SKINS } from '@/constants/rpg';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { buildShareUrl, shareContent } from '@/lib/share';
import { generatePlanApeShareImage } from '@/lib/shareImage';
import { useAuthStore } from '@/store/authStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { ConfettiCanvas } from './ConfettiCanvas';

export function CelebrationOverlay() {
  const current = useRpgStore((s) => s.celebrationQueue[0]);
  const shiftCelebration = useRpgStore((s) => s.shiftCelebration);
  const activeSkin = useThemeStore((s) => s.activeSkin);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const level = useRpgStore((s) => s.level);
  const currentStreak = useRpgStore((s) => s.currentStreak);
  const { onUnlock, onLevelUp, onChestOpen } = useSoundEffects();
  const navigate = useNavigate();

  useEffect(() => {
    if (!current) return;
    if (current.kind === 'level_up') {
      onLevelUp();
    } else if (current.kind === 'chest') {
      onChestOpen();
    } else {
      onUnlock();
    }
  }, [current, onUnlock, onLevelUp, onChestOpen]);

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') shiftCelebration();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, shiftCelebration]);

  const unlockedSkinDef = current?.unlockedSkin
    ? EARNED_SKINS.find((s) => s.id === current.unlockedSkin)
    : null;
  const unlockedOutfitDef = current?.unlockedOutfit
    ? APE_OUTFITS.find((o) => o.id === current.unlockedOutfit)
    : null;
  const moduleDef = current?.unlockedModule ? MODULE_MAP[current.unlockedModule] : null;

  const handleOpenUnlocked = () => {
    if (moduleDef?.route) {
      navigate(moduleDef.route);
    }
    shiftCelebration();
  };

  const handleShareMilestone = async () => {
    if (!current) return;
    const url = buildShareUrl(user.handle, isCloudBacked);
    let imageFile: File | null = null;
    try {
      const stats: string[] = [];
      if (current.rewardCoins) stats.push(`+${current.rewardCoins} Coins`);
      if (current.rewardXp) stats.push(`+${current.rewardXp} XP`);
      stats.push(`Lvl ${level}`, `${currentStreak}d Streak`);

      const img = await generatePlanApeShareImage({
        badgeLabel:
          current.kind === 'boss_victory'
            ? 'WEEKLY BOSS DEFEATED'
            : current.kind === 'level_up'
              ? 'LEVEL UP MILESTONE'
              : 'PLANAPE MILESTONE',
        headline: current.title,
        subtitle: current.subtitle,
        handle: user.handle,
        userName: user.name,
        isCloudBacked,
        stats,
        shareUrl: url,
        skin: activeSkin,
        outfit: current.unlockedOutfit ?? activeOutfit,
        mood: current.kind === 'boss_victory' ? 'attack' : 'cheering',
      });
      imageFile = img.file;
    } catch {
      // Fallback to text/URL share
    }

    const res = await shareContent({
      title: `PlanApe Milestone: ${current.title}`,
      text: `🦍 ${current.title} in PlanApe! ${current.subtitle}`,
      url,
      imageFile,
    });
    if (res === 'copied') {
      toast.success('Milestone & share link copied!');
    }
  };

  return (
    <>
      <ConfettiCanvas active={Boolean(current)} />
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="celebration-title"
          >
            <motion.div
              initial={{ scale: 0.85, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 12, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 24 }}
              className="card-tactile relative w-full max-w-md overflow-hidden p-6 text-center"
            >
              <button
                type="button"
                onClick={shiftCelebration}
                aria-label="Close celebration"
                className="absolute right-3 top-3 rounded-xl p-1.5 text-text-muted hover:bg-bg-secondary hover:text-text-primary"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full bg-accent-primary/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-accent-primary">
                {current.kind === 'boss_victory' ? (
                  <Trophy className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {current.kind === 'unlock'
                    ? 'New Pillar Unlocked'
                    : current.kind === 'level_up'
                      ? 'Level Up!'
                      : current.kind === 'chest'
                        ? 'Mystery Chest'
                        : current.kind === 'boss_victory'
                          ? 'Boss Defeated!'
                          : current.kind === 'badge'
                            ? 'Badge Earned'
                            : 'Streak Milestone'}
                </span>
              </div>

              <div className="my-3 flex justify-center">
                <PlanApeMascot
                  mood={current.kind === 'boss_victory' ? 'attack' : 'cheering'}
                  outfit={current.unlockedOutfit ?? activeOutfit}
                  size="xl"
                />
              </div>

              <h2 id="celebration-title" className="text-2xl font-extrabold text-text-primary">
                {current.title}
              </h2>
              <p className="mt-1.5 text-sm text-text-secondary">{current.subtitle}</p>

              {(current.rewardCoins || current.rewardXp || unlockedSkinDef || unlockedOutfitDef) && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {Boolean(current.rewardCoins) && (
                    <span className="pill-stat font-mono num-tabular text-amber-600 dark:text-amber-400">
                      🪙 +{current.rewardCoins} Coins
                    </span>
                  )}
                  {Boolean(current.rewardXp) && (
                    <span className="pill-stat font-mono num-tabular text-indigo-600 dark:text-indigo-400">
                      ⚡ +{current.rewardXp} XP
                    </span>
                  )}
                  {unlockedOutfitDef && (
                    <span className="pill-stat text-emerald-600 dark:text-emerald-400">
                      🦍 Outfit: {unlockedOutfitDef.name}
                    </span>
                  )}
                  {unlockedSkinDef && (
                    <span className="pill-stat text-purple-600 dark:text-purple-400">
                      🎨 Skin: {unlockedSkinDef.name}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                {moduleDef && moduleDef.route !== '/' && (
                  <button
                    type="button"
                    onClick={handleOpenUnlocked}
                    className="btn-tactile-primary flex-1"
                  >
                    <span>Explore {moduleDef.shortLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={shiftCelebration}
                  className={
                    moduleDef && moduleDef.route !== '/'
                      ? 'btn-tactile-secondary flex-1'
                      : 'btn-tactile-primary flex-1'
                  }
                >
                  Awesome! Keep Going
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareMilestone()}
                  className="btn-tactile-secondary px-4"
                  aria-label="Share milestone"
                >
                  <Share2 className="h-4 w-4 text-accent-primary" />
                  <span>Share</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
