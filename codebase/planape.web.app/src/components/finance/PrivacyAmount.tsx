import { formatInr } from '@/lib/format';
import { useThemeStore } from '@/store/themeStore';

export function PrivacyAmount({
  paise,
  className = '',
}: {
  paise: number;
  className?: string;
}) {
  const privacyBlur = useThemeStore((s) => s.privacyBlur);

  return (
    <span className={`font-mono ${privacyBlur ? 'privacy-blur' : ''} ${className}`}>
      {formatInr(paise)}
    </span>
  );
}
