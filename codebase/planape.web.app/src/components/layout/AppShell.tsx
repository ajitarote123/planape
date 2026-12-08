import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckSquare,
  Coins,
  Download,
  Eye,
  EyeOff,
  Flame,
  Gem,
  Palette,
  Settings,
  Sparkles,
  UserCheck,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import planapeLogo from '@/assets/images/planape-logo.svg';
import { MODULE_CATALOG } from '@/constants/modules';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useAuthStore } from '@/store/authStore';
import { useGamificationStore } from '@/store/gamificationStore';
import { useModuleStore } from '@/store/moduleStore';
import { useThemeStore } from '@/store/themeStore';
import type { ModuleSlug } from '@/types';
import { FeatureLabDrawer } from './FeatureLabDrawer';

const MODULE_ICONS: Record<ModuleSlug, typeof CheckSquare> = {
  checklist: CheckSquare,
  scheduler: Bell,
  habits: Flame,
  finance: Wallet,
  dashboard: BarChart3,
  skin_store: Palette,
};

export function AppShell() {
  const { unlocked, setFeatureLabOpen } = useModuleStore();
  const { coins, gems, streakDays, freezesAvailable } = useGamificationStore();
  const { isGuest, user } = useAuthStore();
  const { privacyBlur, togglePrivacyBlur } = useThemeStore();
  const { showBanner, install, dismiss } = usePwaInstall();
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const visibleModules = MODULE_CATALOG.filter((mod) => unlocked.includes(mod.slug));
  const showNav = visibleModules.length > 1;

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-bg-primary/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={planapeLogo} alt="PlanApe" className="h-8 w-8 rounded-lg" />
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold tracking-tight text-base">PlanApe</span>
              {isGuest && (
                <span className="rounded-full bg-bg-secondary px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                  Guest
                </span>
              )}
              {!isOnline && (
                <span
                  className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-500"
                  title="Working offline — changes saved in IndexedDB"
                >
                  <WifiOff className="h-3 w-3" />
                  Offline
                </span>
              )}
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className="flex items-center gap-1.5 rounded-full border border-border bg-bg-card px-2.5 py-1 text-xs font-semibold"
              title={`Daily streak (${freezesAvailable} freeze available)`}
            >
              <Flame className="h-3.5 w-3.5 text-accent-fire" />
              <span>{streakDays}d</span>
              {freezesAvailable > 0 && <span className="text-sky-400">❄️{freezesAvailable}</span>}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-border bg-bg-card px-2.5 py-1 text-xs font-mono font-bold">
              <Coins className="h-3.5 w-3.5 text-accent-gold" />
              <span>{coins}</span>
            </div>

            {gems > 0 && (
              <div className="hidden sm:flex items-center gap-1 rounded-full border border-border bg-bg-card px-2.5 py-1 text-xs font-mono font-bold">
                <Gem className="h-3.5 w-3.5 text-accent-gem" />
                <span>{gems}</span>
              </div>
            )}

            <button
              type="button"
              onClick={togglePrivacyBlur}
              className="rounded-lg border border-border bg-bg-card p-2 text-text-secondary hover:text-text-primary"
              title="Toggle ₹ Privacy Blur"
              aria-label="Toggle privacy blur"
            >
              {privacyBlur ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setFeatureLabOpen(true)}
              className="flex items-center gap-1 rounded-lg border border-border bg-bg-card px-2.5 py-1.5 text-xs font-semibold text-accent-primary hover:bg-bg-secondary"
              title="Feature Lab — unlock or preview modules"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Feature Lab</span>
            </button>

            <Link
              to={isGuest ? '/login' : '/settings'}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-bg-card px-2.5 py-1.5 text-xs font-semibold hover:bg-bg-secondary"
            >
              {isGuest ? (
                <>
                  <UserCheck className="h-3.5 w-3.5 text-accent-primary" />
                  <span>Sync</span>
                </>
              ) : (
                <>
                  <Settings className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{user?.name?.split(' ')[0] || 'Account'}</span>
                </>
              )}
            </Link>
          </div>
        </div>

        {showNav && (
          <nav className="border-t border-border bg-bg-secondary/60">
            <div className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-4 py-1.5">
              {visibleModules.map((mod) => {
                const Icon = MODULE_ICONS[mod.slug];
                return (
                  <NavLink
                    key={mod.slug}
                    to={mod.route}
                    end={mod.route === '/'}
                    className={({ isActive }) =>
                      `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? 'bg-accent-primary text-white shadow-sm'
                          : 'text-text-secondary hover:bg-bg-card hover:text-text-primary'
                      }`
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{mod.name}</span>
                  </NavLink>
                );
              })}
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  `ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-accent-primary text-white'
                      : 'text-text-secondary hover:bg-bg-card hover:text-text-primary'
                  }`
                }
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Settings</span>
              </NavLink>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {showBanner && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-accent-primary/40 bg-accent-primary/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 shrink-0 text-accent-primary" />
              <span className="font-semibold">
                Install PlanApe on your home screen for instant offline access &amp; push reminders.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={install}
                className="rounded-lg bg-accent-primary px-3 py-1.5 font-bold text-white"
              >
                Install
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-lg p-1 text-text-secondary hover:text-text-primary"
                aria-label="Dismiss install prompt"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
        <Outlet />
      </main>

      <footer className="border-t border-border py-4 text-center text-xs text-text-muted">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4">
          <span>PlanApe — Built for Indian Freelance Developers</span>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-text-primary">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-text-primary">
              Terms
            </Link>
            <Link to="/settings" className="hover:text-text-primary">
              Settings
            </Link>
          </div>
        </div>
      </footer>

      <FeatureLabDrawer />
    </div>
  );
}
