import { Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { MODULE_CATALOG } from '@/constants/modules';
import { useGamificationStore } from '@/store/gamificationStore';
import { useModuleStore } from '@/store/moduleStore';

export function FeatureLabDrawer() {
  const { unlocked, featureLabOpen, setFeatureLabOpen, toggleModule, unlockModule } = useModuleStore();
  const { awardModuleUnlock } = useGamificationStore();

  if (!featureLabOpen) return null;

  const handleToggle = (slug: (typeof MODULE_CATALOG)[number]['slug'], name: string) => {
    const wasUnlocked = unlocked.includes(slug);
    if (!wasUnlocked) {
      const newlyUnlocked = unlockModule(slug);
      if (newlyUnlocked) {
        awardModuleUnlock();
        toast.success(`${name} unlocked! +15 coins`);
      }
    } else {
      toggleModule(slug);
      toast(`${name} hidden from nav`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-border bg-bg-primary p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent-primary" />
            <div>
              <h2 className="text-base font-bold">Feature Lab</h2>
              <p className="text-xs text-text-secondary">
                Modules reveal naturally as you type — or toggle any anytime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFeatureLabOpen(false)}
            className="rounded-lg p-1.5 text-text-secondary hover:bg-bg-secondary"
            aria-label="Close Feature Lab"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {MODULE_CATALOG.map((mod) => {
            const isActive = unlocked.includes(mod.slug);
            return (
              <div
                key={mod.slug}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-bg-card p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{mod.name}</span>
                    {isActive && (
                      <span className="rounded-full bg-accent-primary/15 px-2 py-0.5 text-[10px] font-bold text-accent-primary">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">{mod.description}</p>
                  <p className="mt-1 text-[11px] text-text-muted">Trigger: {mod.unlockHint}</p>
                </div>

                <button
                  type="button"
                  disabled={mod.alwaysUnlocked}
                  onClick={() => handleToggle(mod.slug, mod.name)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mod.alwaysUnlocked
                      ? 'cursor-not-allowed bg-bg-secondary text-text-muted'
                      : isActive
                        ? 'border border-border bg-bg-secondary text-text-primary hover:opacity-80'
                        : 'bg-accent-primary text-white hover:opacity-90'
                  }`}
                >
                  {mod.alwaysUnlocked ? 'Core' : isActive ? 'Hide' : 'Enable'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
