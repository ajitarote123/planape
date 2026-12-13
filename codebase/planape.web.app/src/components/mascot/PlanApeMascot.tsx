import { motion } from 'framer-motion';
import type { MascotMood, OutfitId } from '@/types';
import { cn } from '@/lib/cn';

interface PlanApeMascotProps {
  mood?: MascotMood;
  outfit?: OutfitId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-9 w-9',
  sm: 'h-12 w-12',
  md: 'h-16 w-16',
  lg: 'h-24 w-24',
  xl: 'h-32 w-32',
} as const;

export function PlanApeMascot({
  mood = 'happy',
  outfit = 'starter',
  size = 'md',
  className,
}: PlanApeMascotProps) {
  const isCheering = mood === 'cheering';
  const isAttack = mood === 'attack';
  const isExhausted = mood === 'exhausted';
  const isSleeping = mood === 'sleeping';
  const isFocus = mood === 'focus';
  const isGenerous = mood === 'generous';

  const bodyAnimation = isCheering
    ? { y: [0, -8, 0, -5, 0], rotate: [0, -4, 4, -2, 0] }
    : isAttack
      ? { scale: [1, 1.08, 0.96, 1.04, 1], x: [0, 4, -2, 0] }
      : isExhausted
        ? { y: [0, 2, 0], rotate: [0, -2, 2, 0] }
        : isSleeping
          ? { y: [0, 1.5, 0] }
          : { y: [0, -2.5, 0] };

  const transition = {
    duration: isCheering || isAttack ? 0.9 : 2.6,
    repeat: Infinity,
    ease: 'easeInOut' as const,
  };

  return (
    <motion.div
      className={cn('relative inline-flex items-center justify-center select-none', SIZE_MAP[size], className)}
      animate={bodyAnimation}
      transition={transition}
      aria-label={`PlanApe mascot (${mood})`}
    >
      <svg viewBox="0 0 96 96" fill="none" className="h-full w-full overflow-visible">
        {/* Golden Aura Outfit */}
        {outfit === 'golden-aura' && (
          <motion.circle
            cx="48"
            cy="52"
            r="42"
            stroke="#FBBF24"
            strokeWidth="3"
            strokeDasharray="6 5"
            fill="rgba(251, 191, 36, 0.14)"
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '48px 52px' }}
          />
        )}

        {/* Generous glow */}
        {isGenerous && (
          <circle cx="48" cy="52" r="38" fill="rgba(245, 158, 11, 0.18)" />
        )}

        {/* Ears */}
        <circle cx="20" cy="48" r="11" fill="#D97706" stroke="#1B4332" strokeWidth="2.5" />
        <circle cx="20" cy="48" r="6" fill="#FDE68A" />
        <circle cx="76" cy="48" r="11" fill="#D97706" stroke="#1B4332" strokeWidth="2.5" />
        <circle cx="76" cy="48" r="6" fill="#FDE68A" />

        {/* Head Base */}
        <circle
          cx="48"
          cy="50"
          r="27"
          fill={isExhausted ? '#34D399' : '#10B981'}
          stroke="#1B4332"
          strokeWidth="2.8"
        />

        {/* Zen Robe Collar */}
        {outfit === 'zen-robe' && (
          <path
            d="M27 68C34 76 62 76 69 68L65 78C56 83 40 83 31 78Z"
            fill="#0EA5E9"
            stroke="#0369A1"
            strokeWidth="2"
          />
        )}

        {/* Face Mask / Muzzle */}
        <ellipse cx="48" cy="44" rx="18" ry="12" fill="#ECFDF5" opacity="0.22" />
        <ellipse cx="48" cy="59" rx="20" ry="15" fill="#FEF3C7" stroke="#1B4332" strokeWidth="2" />

        {/* Cheeks */}
        {!isExhausted && (
          <>
            <circle cx="32" cy="56" r="3.5" fill="#FB7185" opacity="0.45" />
            <circle cx="64" cy="56" r="3.5" fill="#FB7185" opacity="0.45" />
          </>
        )}

        {/* Eyes */}
        {isSleeping ? (
          <>
            <path d="M35 45C37 48 41 48 43 45" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M53 45C55 48 59 48 61 45" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
          </>
        ) : isExhausted ? (
          <>
            <path d="M35 42L42 48M42 42L35 48" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M54 42L61 48M61 42L54 48" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
            {/* Sweat drop */}
            <path
              d="M70 32C70 32 74 38 74 41C74 43.2 72.2 45 70 45C67.8 45 66 43.2 66 41C66 38 70 32 70 32Z"
              fill="#38BDF8"
            />
          </>
        ) : (
          <>
            <circle cx="39" cy="45" r="4.2" fill="#0F172A" />
            <circle cx="57" cy="45" r="4.2" fill="#0F172A" />
            <circle cx="37.6" cy="43.5" r="1.4" fill="#FFFFFF" />
            <circle cx="55.6" cy="43.5" r="1.4" fill="#FFFFFF" />
            {(isAttack || isFocus) && (
              <>
                <path d="M33 38L44 41" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M63 38L52 41" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
              </>
            )}
          </>
        )}

        {/* Starter Monocle Accent (subtle nod to original PlanApe icon) */}
        {outfit === 'starter' && !isSleeping && !isExhausted && (
          <circle cx="57" cy="45" r="7.5" stroke="#F59E0B" strokeWidth="2.2" fill="none" />
        )}

        {/* Cool Shades Outfit */}
        {outfit === 'shades' && (
          <g>
            <rect x="30" y="39" width="16" height="11" rx="3.5" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
            <rect x="50" y="39" width="16" height="11" rx="3.5" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
            <line x1="46" y1="44" x2="50" y2="44" stroke="#F59E0B" strokeWidth="2.4" />
            <line x1="33" y1="42" x2="38" y2="47" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.55" />
            <line x1="53" y1="42" x2="58" y2="47" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.55" />
          </g>
        )}

        {/* Boss Crown Outfit */}
        {outfit === 'crown' && (
          <g>
            <path
              d="M32 24L36 10L44 18L48 8L52 18L60 10L64 24Z"
              fill="#FBBF24"
              stroke="#92400E"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="48" cy="18" r="2" fill="#EF4444" />
          </g>
        )}

        {/* Nose & Mouth */}
        <circle cx="45.5" cy="54" r="1.4" fill="#92400E" />
        <circle cx="50.5" cy="54" r="1.4" fill="#92400E" />

        {isCheering || isGenerous ? (
          <path
            d="M39 60C42 68 54 68 57 60Z"
            fill="#DC2626"
            stroke="#0F172A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : isExhausted ? (
          <path
            d="M41 64C44 60 52 60 55 64"
            stroke="#0F172A"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ) : isAttack ? (
          <path
            d="M40 62L45 60L51 63L56 60"
            stroke="#0F172A"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M40 60C43 64.5 53 64.5 56 60"
            stroke="#0F172A"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        )}

        {/* Cheering Sparkles */}
        {isCheering && (
          <g>
            <path d="M14 24L16 18L18 24L24 26L18 28L16 34L14 28L8 26Z" fill="#FBBF24" />
            <path d="M80 18L81.5 13L83 18L88 19.5L83 21L81.5 26L80 21L75 19.5Z" fill="#10B981" />
          </g>
        )}

        {/* Sleeping Zzz */}
        {isSleeping && (
          <text x="72" y="26" fill="#6366F1" fontSize="12" fontWeight="800">
            Zzz
          </text>
        )}
      </svg>
    </motion.div>
  );
}
