import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Flame,
  HelpCircle,
  IndianRupee,
  Lock,
  RefreshCw,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { MODULE_STAGES } from '@/constants/modules';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { cn } from '@/lib/cn';
import { getTimeGreeting } from '@/lib/format';
import { useAuthStore } from '@/store/authStore';
import { useGuideStore } from '@/store/guideStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import { CelebrationOverlay } from '@/components/celebrations/CelebrationOverlay';
import { FlyingParticles } from '@/components/celebrations/FlyingParticles';
import { CreditsFooter } from '@/components/common/CreditsFooter';
import { PlanApeLogo } from '@/components/common/PlanApeLogo';
import { ShareSheet } from '@/components/common/ShareSheet';

interface NavPillar {
  id: 'today' | 'habits' | 'money' | 'progress';
  label: string;
  to: string;
  icon: typeof CheckCircle2;
}

export function AppShell() {
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const offlineOwnerUuid = useAuthStore((s) => s.offlineOwnerUuid);
  const openGuide = useGuideStore((s) => s.openGuide);
  const hasSeenGuide = useGuideStore((s) => s.hasSeenGuide);
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const getNextUnlockProgress = useProgressionStore((s) => s.getNextUnlockProgress);
  const coins = useRpgStore((s) => s.coins);
  const currentStreak = useRpgStore((s) => s.currentStreak);
  const level = useRpgStore((s) => s.level);
  const isExhausted = useRpgStore((s) => s.isExhausted);
  const mascotMood = useRpgStore((s) => s.mascotMood);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const soundEnabled = useThemeStore((s) => s.soundEnabled);
  const toggleSound = useThemeStore((s) => s.toggleSound);

  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const location = useLocation();
  const { canInstall, needRefresh, promptInstall, applyUpdate } = usePwaInstall();

  const nextUnlock = getNextUnlockProgress(level);

  const habitsUnlocked = isUnlocked('habits');
  const moneyUnlocked = isUnlocked('money');
  const progressUnlocked =
    isUnlocked('rpg_battle') || isUnlocked('community') || isUnlocked('insights');

  // Day-1 opens clean with NO bottom nav bar clutter until at least Habits unlocks!
  const visiblePillars: NavPillar[] = [];
  if (habitsUnlocked || moneyUnlocked || progressUnlocked) {
    visiblePillars.push({ id: 'today', label: 'Today', to: '/', icon: CheckCircle2 });
  }
  if (habitsUnlocked) {
    visiblePillars.push({ id: 'habits', label: 'Habits', to: '/habits', icon: Flame });
  }
  if (moneyUnlocked) {
    visiblePillars.push({ id: 'money', label: 'Money', to: '/money', icon: IndianRupee });
  }
  if (progressUnlocked) {
    visiblePillars.push({ id: 'progress', label: 'Progress', to: '/progress', icon: Trophy });
  }

  const showNavBar = visiblePillars.length > 1;
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

  return (
    <div className="min-h-dvh bg-bg-primary text-text-primary flex flex-col">
      {/* Global Sensory Layer */}
      <FlyingParticles />
      <CelebrationOverlay />

      {/* Top Tactile Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-glass pt-safe">
        <div className="mx-auto max-w-4xl px-3 py-2.5 sm:px-5 space-y-2 sm:space-y-0">
          <div className="flex items-center justify-between gap-2">
            {/* [Ape Emblem + Greeting] */}
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Link to="/" className="shrink-0" aria-label="PlanApe Home">
                <PlanApeLogo
                  mood={isExhausted ? 'exhausted' : mascotMood}
                  outfit={activeOutfit}
                  size="xs"
                  showWordmark={false}
                />
              </Link>
              <div className="min-w-0 leading-tight">
                <Link
                  to="/"
                  className="block text-sm sm:text-base font-extrabold text-text-primary hover:text-accent-primary transition-colors"
                >
                  {getTimeGreeting(user.name === 'Friend' ? undefined : user.name)}
                </Link>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-text-muted">
                  <span>Lvl {level}</span>
                  {isCloudBacked && user.handle ? (
                    <span>· @{user.handle}</span>
                  ) : offlineOwnerUuid ? (
                    <Link to="/login" className="text-amber-600 dark:text-amber-400 hover:underline">
                      · Sync Paused · Sign in
                    </Link>
                  ) : (
                    <Link to="/login" className="text-accent-primary hover:underline">
                      · Guest · Sign in
                    </Link>
                  )}
                  {isOffline && (
                    <span className="inline-flex items-center gap-0.5 text-amber-500">
                      <WifiOff className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right Controls: Desktop Stats + Guide + Sound + Settings */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:flex items-center gap-1.5">
                <div
                  className="pill-stat font-mono num-tabular text-orange-600 dark:text-orange-400"
                  title="Active Day Streak"
                >
                  <span>🔥</span>
                  <span>{currentStreak}</span>
                </div>

                <Link
                  to={progressUnlocked ? '/progress' : '/settings'}
                  className={cn(
                    'pill-stat font-mono num-tabular',
                    isExhausted
                      ? 'border-rose-400 text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400',
                  )}
                  title={
                    isExhausted
                      ? 'Ape is Exhausted (0 HP) — complete 2 tasks or drink a Potion!'
                      : 'Coins (RPG Survival & Community Fuel)'
                  }
                >
                  <span>🪙</span>
                  <span>{coins}</span>
                  {isExhausted && (
                    <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                  )}
                </Link>

                {nextUnlock.module && (
                  <button
                    type="button"
                    onClick={() => setRoadmapOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                    title="View upcoming unlock progress"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="num-tabular">{nextUnlock.label}</span>
                  </button>
                )}
              </div>

              {/* Install App / Update Pill when ready */}
              {needRefresh && (
                <button
                  type="button"
                  onClick={() => void applyUpdate()}
                  aria-label="Update PlanApe app"
                  title="New version available — tap to update"
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-2 text-xs font-extrabold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Update</span>
                </button>
              )}

              {canInstall && (
                <button
                  type="button"
                  onClick={() => {
                    void promptInstall().then((accepted) => {
                      if (accepted) toast.success('PlanApe installed!');
                    });
                  }}
                  aria-label="Install PlanApe app"
                  title="Install PlanApe as an offline app"
                  className="inline-flex items-center gap-1 rounded-xl border border-accent-primary/40 bg-accent-primary/15 px-2.5 py-2 text-xs font-extrabold text-accent-primary hover:bg-accent-primary/25 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Install</span>
                </button>
              )}

              {/* Obvious Non-Obstructive Guide Button */}
              <button
                type="button"
                onClick={() => openGuide(0)}
                aria-label="Open quick user guide"
                title="How PlanApe works"
                className="relative inline-flex items-center gap-1 rounded-xl border border-border bg-bg-card px-2.5 py-2 text-xs font-extrabold text-text-secondary hover:bg-bg-elevated hover:text-text-primary transition-colors"
              >
                <HelpCircle className="h-4 w-4 text-accent-primary" />
                <span>Guide</span>
                {!hasSeenGuide && (
                  <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-accent-primary ring-2 ring-bg-card animate-pulse" />
                )}
              </button>

              {/* 1-tap Sound Toggle */}
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                title={soundEnabled ? 'Sound On' : 'Sound Muted'}
                className="rounded-xl border border-border bg-bg-card p-2 text-text-secondary hover:bg-bg-elevated hover:text-text-primary transition-colors"
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-accent-primary" />
                ) : (
                  <VolumeX className="h-4 w-4 text-text-muted" />
                )}
              </button>

              {/* Settings Gear */}
              <Link
                to="/settings"
                aria-label="Settings"
                className={cn(
                  'rounded-xl border border-border bg-bg-card p-2 transition-colors',
                  location.pathname === '/settings'
                    ? 'border-accent-primary text-accent-primary bg-accent-primary/10'
                    : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
                )}
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Mobile Compact Stat Row (prevents greeting/text crowding on 360px screens) */}
          <div className="flex sm:hidden items-center gap-1.5 overflow-x-auto pb-0.5">
            <div className="pill-stat font-mono num-tabular text-orange-600 dark:text-orange-400">
              <span>🔥</span>
              <span>{currentStreak}d</span>
            </div>

            <Link
              to={progressUnlocked ? '/progress' : '/settings'}
              className={cn(
                'pill-stat font-mono num-tabular',
                isExhausted
                  ? 'border-rose-400 text-rose-600 dark:text-rose-400'
                  : 'text-amber-600 dark:text-amber-400',
              )}
            >
              <span>🪙</span>
              <span>{coins}</span>
              {isExhausted && <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />}
            </Link>

            {nextUnlock.module && (
              <button
                type="button"
                onClick={() => setRoadmapOpen(true)}
                className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                <span className="num-tabular">{nextUnlock.label}</span>
              </button>
            )}
          </div>
        </div>

        {/* Desktop / Tablet Dynamic Navigation Strip (only once 2+ pillars unlocked) */}
        {showNavBar && (
          <nav
            aria-label="Primary pillars"
            className="hidden md:flex mx-auto max-w-4xl items-center gap-2 px-5 pb-2.5"
          >
            {visiblePillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <NavLink
                  key={pillar.id}
                  to={pillar.to}
                  end={pillar.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all',
                      isActive
                        ? 'bg-accent-primary text-white shadow-sm'
                        : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary',
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{pillar.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content Area */}
      <main
        className={cn(
          'mx-auto w-full max-w-4xl flex-1 px-3 py-4 sm:px-5 sm:py-6',
          showNavBar ? 'pb-24 md:pb-8' : 'pb-10',
        )}
      >
        <Outlet />
        <CreditsFooter onOpenShare={() => setShareOpen(true)} />
      </main>

      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} />

      {/* Mobile Dynamic Bottom Nav Bar (hidden on pure Day 1, max 4 pillars as unlocked) */}
      {showNavBar && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-glass pb-safe"
        >
          <div
            className="mx-auto grid max-w-md px-2 pt-1.5"
            style={{ gridTemplateColumns: `repeat(${visiblePillars.length}, minmax(0, 1fr))` }}
          >
            {visiblePillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <NavLink
                  key={pillar.id}
                  to={pillar.to}
                  end={pillar.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold transition-all',
                      isActive
                        ? 'text-accent-primary bg-accent-primary/10'
                        : 'text-text-muted hover:text-text-primary',
                    )
                  }
                >
                  <Icon className="h-5 w-5" />
                  <span>{pillar.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}

      {/* Next Unlock Progression Ladder Modal */}
      {roadmapOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Unlock Progression Ladder"
        >
          <div className="card-tactile w-full max-w-md p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-accent-primary" />
                <h2 className="text-base font-extrabold">Your Unlock Journey</h2>
              </div>
              <button
                type="button"
                onClick={() => setRoadmapOpen(false)}
                className="rounded-xl p-1 text-text-muted hover:bg-bg-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {MODULE_STAGES.map((stageDef) => {
                const unlocked = isUnlocked(stageDef.slug);
                return (
                  <div
                    key={stageDef.slug}
                    className={cn(
                      'flex items-start gap-3 rounded-2xl border p-3',
                      unlocked
                        ? 'border-emerald-500/30 bg-emerald-500/10'
                        : 'border-border bg-bg-secondary/60',
                    )}
                  >
                    <div
                      className={cn(
                        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                        unlocked
                          ? 'bg-emerald-500 text-white'
                          : 'bg-bg-card text-text-muted border border-border',
                      )}
                    >
                      {unlocked ? '✓' : <Lock className="h-3 w-3" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-text-primary">{stageDef.title}</p>
                        {!unlocked && stageDef.rewardCoins > 0 && (
                          <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 font-mono">
                            +{stageDef.rewardCoins}🪙
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary mt-0.5">{stageDef.description}</p>
                      <p className="text-[11px] font-semibold text-text-muted mt-1">
                        {unlocked ? 'Unlocked' : `Unlock: ${stageDef.unlockHint}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
              <Link
                to="/settings"
                onClick={() => setRoadmapOpen(false)}
                className="text-xs font-bold text-accent-primary hover:underline"
              >
                Need everything right now? Power Mode →
              </Link>
              <button
                type="button"
                onClick={() => setRoadmapOpen(false)}
                className="btn-tactile-primary px-4 py-1.5 text-xs"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
