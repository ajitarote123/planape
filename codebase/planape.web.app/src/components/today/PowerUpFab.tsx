import { EyeOff, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { getSanctumToken, userApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { markSettingsDirty } from '@/lib/sync';
import { useProgressionStore } from '@/store/progressionStore';

export function PowerUpFab() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const todayPowerUp = useProgressionStore((s) => s.todayPowerUp);
  const powerUpHidden = useProgressionStore((s) => s.powerUpHidden);
  const toggleTodayPowerUp = useProgressionStore((s) => s.toggleTodayPowerUp);
  const setPowerUpHidden = useProgressionStore((s) => s.setPowerUpHidden);

  // Stay completely hidden on Day 1 Stage 0 unless unlocked or explicitly enabled
  if ((!isUnlocked('schedule') && !todayPowerUp) || powerUpHidden) {
    return null;
  }

  const syncFlag = (patch: { today_power_up?: boolean; power_up_hidden?: boolean }) => {
    if (getSanctumToken()) {
      void userApi.updateProfile(patch).catch(() => {
        markSettingsDirty();
      });
    } else {
      markSettingsDirty();
    }
  };

  const handleToggle = () => {
    const nextVal = !todayPowerUp;
    toggleTodayPowerUp(nextVal);
    syncFlag({ today_power_up: nextVal });
  };

  const handleHide = () => {
    setPowerUpHidden(true);
    syncFlag({ power_up_hidden: true, today_power_up: false });
    toast(
      (t) => (
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span>Power Up button hidden. Restore anytime in Settings.</span>
          <button
            type="button"
            onClick={() => {
              setPowerUpHidden(false);
              syncFlag({ power_up_hidden: false });
              toast.dismiss(t.id);
            }}
            className="font-extrabold text-emerald-600 underline"
          >
            Undo
          </button>
        </div>
      ),
      { duration: 4000 },
    );
  };

  return (
    <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-30 flex items-center rounded-full border border-border bg-bg-card/95 p-1 shadow-lg backdrop-blur-md">
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={todayPowerUp}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold transition-all',
          todayPowerUp
            ? 'bg-accent-primary text-white shadow-sm'
            : 'bg-bg-secondary text-text-primary hover:bg-bg-elevated',
        )}
      >
        <Zap className={cn('h-3.5 w-3.5', todayPowerUp ? 'fill-white' : 'text-amber-500')} />
        <span>{todayPowerUp ? 'Power View ON' : 'Power Up'}</span>
      </button>

      <button
        type="button"
        onClick={handleHide}
        aria-label="Hide Power Up button"
        title="Hide floating Power Up button"
        className="ml-0.5 rounded-full p-2 text-text-muted hover:bg-bg-secondary hover:text-text-primary transition-colors"
      >
        <EyeOff className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
