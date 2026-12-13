import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

interface TopFocusSpotlightProps {
  activeFocusCount: number;
  completedFocusCount: number;
}

export function TopFocusSpotlight({
  activeFocusCount,
  completedFocusCount,
}: TopFocusSpotlightProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/25 text-amber-600 dark:text-amber-300">
          <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-text-primary">Today&apos;s Top 3 Focus</p>
          <p className="truncate text-[11px] text-text-secondary">
            {activeFocusCount === 0
              ? 'Tap ⭐ on up to 3 important tasks to spotlight what matters most.'
              : `${activeFocusCount} active in focus${completedFocusCount > 0 ? ` · ${completedFocusCount} finished today` : ''}`}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1" aria-label={`${activeFocusCount} of 3 focus slots used`}>
        {[0, 1, 2].map((slot) => (
          <Star
            key={slot}
            className={cn(
              'h-4 w-4 transition-colors',
              slot < activeFocusCount
                ? 'fill-amber-400 text-amber-500'
                : 'text-text-muted/40',
            )}
          />
        ))}
      </div>
    </div>
  );
}
