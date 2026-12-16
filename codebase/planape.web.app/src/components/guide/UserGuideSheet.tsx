import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Flame,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { cn } from '@/lib/cn';
import { syncModuleUnlock } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useGuideStore } from '@/store/guideStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useThemeStore } from '@/store/themeStore';

interface GuideStep {
  id: string;
  badge: string;
  title: string;
  summary: string;
  bullets: string[];
  mood: 'happy' | 'focus' | 'cheering' | 'attack' | 'generous';
  icon: typeof CalendarClock;
  accentBg: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'today',
    badge: '1 · Today & Time Slots',
    title: 'Plan your day in 5 seconds',
    summary:
      'Start with a simple checklist. Tap any task to edit, or tap the calendar icon to pick a specific date and time slot.',
    bullets: [
      'Pick Today, Tomorrow, or any calendar date + start/end time slot.',
      'Tap any date on the calendar bar to see tasks done that day and your daily % score.',
      'Deleted something by mistake? Restore it anytime from Archive in Settings.',
    ],
    mood: 'happy',
    icon: CalendarClock,
    accentBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  },
  {
    id: 'habits',
    badge: '2 · Daily Habits',
    title: 'Build streaks without burnout',
    summary:
      'Complete 2 tasks to unlock Habits. Log a 1-tap check-in daily or tap Rest Day when you need a break without breaking your streak.',
    bullets: [
      'Each check-in boosts your streak flame, XP, and Coins.',
      '2 AM night-owl grace keeps late check-ins counting for today.',
      'Consistency heatmap unlocks as you grow.',
    ],
    mood: 'focus',
    icon: Flame,
    accentBg: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
  },
  {
    id: 'money',
    badge: '3 · Private ₹ Cashbook',
    title: 'Track spending & budgets privately',
    summary:
      'Log daily expenses in ₹ (or type "₹250 lunch" in Today to unlock early). All entries are encrypted on your device.',
    bullets: [
      'Tap Privacy Blur anytime to hide ₹ numbers in public.',
      'Tap any Cashbook entry to edit amount, category, date, or payment tag.',
      'Set category budgets and Savings Jars in Tier 2.',
    ],
    mood: 'generous',
    icon: IndianRupee,
    accentBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'rpg',
    badge: '4 · Quests, Boss & Pace',
    title: 'Turn everyday wins into RPG loot',
    summary:
      'Every task, habit, and expense powers your Ape for Daily Quests and Weekly Boss battles—zero real-money shop.',
    bullets: [
      'Earn outfits and color skins only through streaks, levels, and boss wins.',
      'Want all pillars open right away without waiting? Turn on Direct Unlock below or in Settings.',
    ],
    mood: 'attack',
    icon: Trophy,
    accentBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  },
  {
    id: 'sync',
    badge: '5 · Sync, Switch & Backup',
    title: 'Your data stays yours everywhere',
    summary:
      'Use PlanApe offline as a Guest, or back up with Google, Apple Email, or a portable .planape encryption key file.',
    bullets: [
      'End-to-end encrypted: the server never sees your task titles or ₹ entries.',
      'Keep your .planape file safe to unlock your vault when signing in on a new phone.',
      'Sign out cleanly anytime with options to keep offline data or wipe the device.',
    ],
    mood: 'cheering',
    icon: ShieldCheck,
    accentBg: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
  },
];

export function UserGuideSheet() {
  const isOpen = useGuideStore((s) => s.isOpen);
  const activeStep = useGuideStore((s) => s.activeStep);
  const closeGuide = useGuideStore((s) => s.closeGuide);
  const setActiveStep = useGuideStore((s) => s.setActiveStep);

  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const powerMode = useProgressionStore((s) => s.powerMode);
  const setPowerMode = useProgressionStore((s) => s.setPowerMode);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const patchUser = useAuthStore((s) => s.patchUser);
  const { onUnlock } = useSoundEffects();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeGuide();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeGuide]);

  const step = GUIDE_STEPS[activeStep] ?? GUIDE_STEPS[0];
  const StepIcon = step.icon;
  const isLast = activeStep >= GUIDE_STEPS.length - 1;

  const handleDirectUnlock = () => {
    setPowerMode('direct');
    patchUser({ power_mode: 'direct' });
    if (isCloudBacked) {
      void syncModuleUnlock({ unlock_all: true, unlocked_via: 'direct' });
    }
    onUnlock();
    toast.success('All features unlocked! Explore Today, Habits, Money & Progress.');
    closeGuide();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="sheet-backdrop z-[110]"
          role="dialog"
          aria-modal="true"
          aria-label="PlanApe Quick User Guide"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeGuide();
          }}
        >
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="sheet-panel space-y-4"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2">
              <div className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold', step.accentBg)}>
                <StepIcon className="h-3.5 w-3.5" />
                <span>{step.badge}</span>
              </div>

              <button
                type="button"
                onClick={closeGuide}
                aria-label="Close user guide"
                className="rounded-xl p-2 text-text-muted hover:bg-bg-secondary hover:text-text-primary transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Step Dots / Jump Pills */}
            <div className="grid grid-cols-5 gap-1.5">
              {GUIDE_STEPS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  aria-label={`Guide step ${idx + 1}: ${item.title}`}
                  className={cn(
                    'h-2 rounded-full transition-all',
                    idx === activeStep
                      ? 'bg-accent-primary'
                      : idx < activeStep
                        ? 'bg-accent-primary/40'
                        : 'bg-bg-secondary hover:bg-border-strong',
                  )}
                />
              ))}
            </div>

            {/* Mascot + Title + Readable Prose */}
            <div className="flex flex-col items-center text-center space-y-2.5 pt-1">
              <PlanApeMascot mood={step.mood} outfit={activeOutfit} size="md" />
              <h2 className="text-xl font-extrabold text-text-primary leading-snug">
                {step.title}
              </h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                {step.summary}
              </p>
            </div>

            {/* Bullets */}
            <ul className="space-y-2 rounded-2xl border border-border bg-bg-secondary/60 p-3.5">
              {step.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2.5 text-sm font-medium text-text-primary leading-snug"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-accent-primary mt-0.5" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            {/* Optional Direct Unlock CTA on Step 4 */}
            {step.id === 'rpg' && powerMode !== 'direct' && (
              <button
                type="button"
                onClick={handleDirectUnlock}
                className="w-full rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-extrabold text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2 hover:bg-amber-500/15 transition-colors"
              >
                <Zap className="h-4 w-4 text-amber-500" />
                <span>Unlock All Features Now (Direct Mode)</span>
              </button>
            )}

            {/* Navigation Footer */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={activeStep === 0}
                onClick={() => setActiveStep(Math.max(0, activeStep - 1))}
                className="btn-tactile-secondary px-3.5 py-2.5 text-sm disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <span className="font-mono text-xs font-bold text-text-muted">
                {activeStep + 1} / {GUIDE_STEPS.length}
              </span>

              {isLast ? (
                <button
                  type="button"
                  onClick={closeGuide}
                  className="btn-tactile-primary px-4 py-2.5 text-sm"
                >
                  <span>Start Using PlanApe</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveStep(Math.min(GUIDE_STEPS.length - 1, activeStep + 1))}
                  className="btn-tactile-primary px-4 py-2.5 text-sm"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
