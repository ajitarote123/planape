import { format, formatDistanceToNowStrict, isToday, isTomorrow, parseISO } from 'date-fns';
import { CURRENCY_OPTIONS } from '@/constants/categories';
import type { CurrencyCode } from '@/types';

export function formatMoneyPaise(
  paise: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; showPlus?: boolean; hideDecimals?: boolean },
): string {
  const meta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];
  const major = paise / 100;
  const absMajor = Math.abs(major);
  const hasCents = Math.abs(paise % 100) !== 0;

  let formatted: string;
  if (options?.compact && absMajor >= 1000) {
    formatted = new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(absMajor);
  } else {
    formatted = new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: options?.hideDecimals ? 0 : hasCents ? 2 : 0,
      maximumFractionDigits: options?.hideDecimals ? 0 : 2,
    }).format(absMajor);
  }

  if (paise < 0) return `-${formatted}`;
  if (options?.showPlus && paise > 0) return `+${formatted}`;
  return formatted;
}

export function parseMajorToPaise(value: string | number): number {
  const numeric = typeof value === 'number' ? value : Number.parseFloat(value.replace(/,/g, '').trim());
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.round(numeric * 100);
}

/**
 * Returns YYYY-MM-DD in local time, respecting a 2:00 AM night-owl grace window
 * when `respectNightOwlGrace` is enabled.
 */
export function getLocalIsoDate(date = new Date(), respectNightOwlGrace = false): string {
  const target = new Date(date);
  if (respectNightOwlGrace && target.getHours() < 2) {
    target.setDate(target.getDate() - 1);
  }
  return format(target, 'yyyy-MM-dd');
}

export function getCurrentMonthYear(date = new Date()): string {
  return format(date, 'yyyy-MM');
}

export function getWeekKey(date = new Date()): string {
  return format(date, "RRRR-'W'II");
}

export function formatDueLabel(isoString: string | null): string {
  if (!isoString) return '';
  try {
    const parsed = parseISO(isoString);
    if (isToday(parsed)) {
      const timeStr = format(parsed, 'h:mm a');
      return timeStr === '12:00 AM' ? 'Today' : `Today · ${timeStr}`;
    }
    if (isTomorrow(parsed)) {
      const timeStr = format(parsed, 'h:mm a');
      return timeStr === '12:00 AM' ? 'Tomorrow' : `Tomorrow · ${timeStr}`;
    }
    return format(parsed, 'd MMM · h:mm a');
  } catch {
    return '';
  }
}

export function formatRelativeTime(isoString: string | null | undefined): string {
  if (!isoString) return 'just now';
  try {
    return formatDistanceToNowStrict(parseISO(isoString), { addSuffix: true });
  } catch {
    return 'recently';
  }
}

export function getTimeGreeting(name?: string): string {
  const hour = new Date().getHours();
  const prefix =
    hour < 5
      ? 'Late focus'
      : hour < 12
        ? 'Good morning'
        : hour < 17
          ? 'Good afternoon'
          : 'Good evening';
  return name?.trim() ? `${prefix}, ${name.trim().split(' ')[0]}` : prefix;
}

export function getSafeTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz) return 'Asia/Kolkata';
    // PHP DateTimeZone without BC tables can reject the legacy alias Asia/Calcutta
    if (tz === 'Asia/Calcutta') return 'Asia/Kolkata';
    return tz;
  } catch {
    return 'Asia/Kolkata';
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
