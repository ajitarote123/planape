import { useState } from 'react';
import { formatMoneyPaise } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useMoneyStore } from '@/store/moneyStore';
import type { CurrencyCode } from '@/types';

interface PrivacyAmountProps {
  paise: number;
  currency?: CurrencyCode;
  compact?: boolean;
  showPlus?: boolean;
  hideDecimals?: boolean;
  peekOnClick?: boolean;
  className?: string;
}

export function PrivacyAmount({
  paise,
  currency,
  compact,
  showPlus,
  hideDecimals,
  peekOnClick = true,
  className,
}: PrivacyAmountProps) {
  const storeCurrency = useMoneyStore((s) => s.currency);
  const privacyBlur = useMoneyStore((s) => s.privacyBlur);
  const [peeking, setPeeking] = useState(false);

  const formatted = formatMoneyPaise(paise, currency ?? storeCurrency, {
    compact,
    showPlus,
    hideDecimals,
  });

  const isBlurred = privacyBlur && !peeking;

  return (
    <span
      onClick={peekOnClick && privacyBlur ? () => setPeeking((p) => !p) : undefined}
      title={privacyBlur ? (peeking ? 'Tap to hide' : 'Tap to peek') : undefined}
      className={cn(
        'font-mono num-tabular transition-all duration-150',
        isBlurred && 'privacy-blur',
        peekOnClick && privacyBlur && 'cursor-pointer',
        className,
      )}
    >
      {formatted}
    </span>
  );
}
