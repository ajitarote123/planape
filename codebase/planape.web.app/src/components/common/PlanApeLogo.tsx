import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { SKIN_BADGE_THEMES } from '@/lib/appIcon';
import { cn } from '@/lib/cn';
import { useThemeStore } from '@/store/themeStore';
import type { MascotMood, OutfitId, SkinId } from '@/types';

interface PlanApeLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  mood?: MascotMood;
  outfit?: OutfitId;
  skin?: SkinId;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

const BADGE_SIZES = {
  xs: 'h-10 w-10 rounded-xl p-1',
  sm: 'h-12 w-12 rounded-2xl p-1',
  md: 'h-16 w-16 rounded-2xl p-1.5',
  lg: 'h-24 w-24 rounded-3xl p-2',
} as const;

const MASCOT_SIZES = {
  xs: 'h-full w-full',
  sm: 'h-full w-full',
  md: 'h-full w-full',
  lg: 'h-full w-full',
} as const;

export function PlanApeLogo({
  size = 'sm',
  mood = 'happy',
  outfit,
  skin,
  showWordmark = true,
  subtitle,
  className,
}: PlanApeLogoProps) {
  const storeOutfit = useThemeStore((s) => s.activeOutfit);
  const storeSkin = useThemeStore((s) => s.activeSkin);
  const resolvedOutfit = outfit ?? storeOutfit;
  const resolvedSkin = skin ?? storeSkin;
  const palette = SKIN_BADGE_THEMES[resolvedSkin] ?? SKIN_BADGE_THEMES['classic-jungle'];

  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center border shadow-sm transition-colors',
          BADGE_SIZES[size],
        )}
        style={{
          background: `linear-gradient(135deg, ${palette.bgStart}, ${palette.bgEnd})`,
          borderColor: palette.border,
        }}
      >
        <PlanApeMascot
          mood={mood}
          outfit={resolvedOutfit}
          size={size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'xs'}
          className={MASCOT_SIZES[size]}
        />
      </div>

      {showWordmark && (
        <div className="leading-tight text-left">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'font-extrabold tracking-tight text-text-primary',
                size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-lg' : 'text-base',
              )}
            >
              PlanApe
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] font-semibold text-text-muted">{subtitle}</p>
          )}
        </div>
      )}
    </div>
  );
}
