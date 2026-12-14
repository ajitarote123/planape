import { useState, type FormEvent } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/cn';

interface QuickAddHabitBarProps {
  habitsCount: number;
  tier2Active: boolean;
  onAddHabit: (draft: {
    name: string;
    icon: string;
    target_days_per_week: number;
  }) => Promise<void> | void;
}

const EMOJI_PRESETS = ['💧', '🏃', '📖', '🧘', '🥗', '💻', '😴', '✨'] as const;

const STARTER_SUGGESTIONS = [
  { icon: '💧', name: 'Drink 2L water', target: 7 },
  { icon: '🚶', name: '15-min walk', target: 5 },
  { icon: '📖', name: 'Read 10 pages', target: 5 },
] as const;

export function QuickAddHabitBar({
  habitsCount,
  tier2Active,
  onAddHabit,
}: QuickAddHabitBarProps) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>('💧');
  const [targetDays, setTargetDays] = useState<number>(7);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    try {
      await onAddHabit({
        name: clean,
        icon,
        target_days_per_week: targetDays,
      });
      setName('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add habit.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStarterTap = async (preset: (typeof STARTER_SUGGESTIONS)[number]) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onAddHabit({
        name: preset.name,
        icon: preset.icon,
        target_days_per_week: preset.target,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add habit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <form
        onSubmit={handleSubmit}
        className="card-tactile p-2.5 sm:p-3 transition-shadow focus-within:ring-2 focus-within:ring-accent-primary/30"
      >
        <div className="flex items-center gap-2">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bg-secondary text-lg"
            aria-hidden="true"
          >
            {icon}
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add a daily habit (e.g. Meditate 5 mins)..."
            aria-label="New habit name"
            maxLength={100}
            className="min-w-0 flex-1 bg-transparent px-1 py-1.5 text-sm sm:text-base font-medium text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={!name.trim() || submitting}
            className="btn-tactile-primary shrink-0 px-4 py-2 text-xs sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
          <div className="flex items-center gap-1" role="group" aria-label="Habit icon">
            {EMOJI_PRESETS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setIcon(emoji)}
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-lg text-sm transition-transform',
                  icon === emoji
                    ? 'bg-accent-primary/15 ring-1 ring-accent-primary scale-110'
                    : 'hover:bg-bg-secondary',
                )}
              >
                {emoji}
              </button>
            ))}
          </div>

          {tier2Active && (
            <div className="flex items-center gap-1 text-[11px] font-bold text-text-secondary">
              <span>Target:</span>
              {[3, 5, 7].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setTargetDays(days)}
                  className={cn(
                    'rounded-full border px-2 py-0.5 font-mono transition-colors',
                    targetDays === days
                      ? 'border-accent-primary bg-accent-primary/15 text-accent-primary'
                      : 'border-border bg-bg-secondary/60 text-text-muted hover:text-text-primary',
                  )}
                >
                  {days}d/wk
                </button>
              ))}
            </div>
          )}
        </div>
      </form>

      {habitsCount === 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-text-muted mr-1">
            <Sparkles className="h-3 w-3 text-emerald-500" />
            Quick start:
          </span>
          {STARTER_SUGGESTIONS.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => void handleStarterTap(s)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-card px-3 py-1 text-xs font-bold text-text-secondary hover:border-accent-primary hover:text-text-primary transition-colors"
            >
              <span>{s.icon}</span>
              <span>{s.name}</span>
              <Plus className="h-3 w-3 text-accent-primary" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
