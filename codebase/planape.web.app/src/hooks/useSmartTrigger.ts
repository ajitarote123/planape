import { useCallback, useState } from 'react';
import { MODULE_MAP } from '@/constants/modules';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import type { ModuleSlug, SmartIntentMatch } from '@/types';

// High-confidence patterns avoiding false positives like #404, 100%, or v2.5
const HABIT_PATTERN =
  /\b(every\s+(?:morning|evening|night|day|week)|daily|habit|routine|meditate|stretch|workout|drink\s+water)\b/i;

const SCHEDULE_TIME_PATTERN =
  /(?:^|\s)(?:at\s+)?([1-9]|1[0-2])(?::[0-5]\d)?\s*(?:am|pm)\b|(?:^|\s)([01]?\d|2[0-3]):[0-5]\d\b/i;

const SCHEDULE_DATE_PATTERN =
  /\b(tomorrow|tonight|next\s+week|this\s+weekend|remind(?:\s+me)?|reminder|deadline|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;

const MONEY_CURRENCY_PATTERN =
  /(?:₹\s*\d[\d,]*(?:\.\d{1,2})?|\b(?:rs\.?|inr)\s*\d[\d,]*(?:\.\d{1,2})?|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:rs\.?|rupees?|inr)\b|\b(?:paid|spent|expense|bill|recharge|upi)\s+(?:₹|rs\.?)?\s*\d[\d,]*(?:\.\d{1,2})?)/i;

const FALSE_POSITIVE_GUARD = /#\d+|:\d{4}\b|\bv\d+\.\d+|\b\d+(?:\.\d+)?%/i;

export function detectSmartIntent(
  input: string,
  isUnlocked: (slug: ModuleSlug) => boolean,
  dismissed: ModuleSlug[],
): SmartIntentMatch | null {
  const text = input.trim();
  if (text.length < 3) return null;

  // Strip code/error tags like #404 before currency/time matching
  const cleaned = text.replace(FALSE_POSITIVE_GUARD, ' ');

  if (!isUnlocked('money') && !dismissed.includes('money')) {
    const moneyHit = cleaned.match(MONEY_CURRENCY_PATTERN);
    if (moneyHit) {
      const def = MODULE_MAP.money;
      return {
        targetSlug: 'money',
        stage: def.stage,
        matchedText: moneyHit[0].trim(),
        reason: `Detected money expression "${moneyHit[0].trim()}"`,
        title: def.smartIntentTitle || 'Track expenses in Money?',
        ctaLabel: def.smartIntentCta || 'Unlock Money now',
      };
    }
  }

  if (!isUnlocked('habits') && !dismissed.includes('habits')) {
    const habitHit = cleaned.match(HABIT_PATTERN);
    if (habitHit) {
      const def = MODULE_MAP.habits;
      return {
        targetSlug: 'habits',
        stage: def.stage,
        matchedText: habitHit[0].trim(),
        reason: `Detected recurring habit cue "${habitHit[0].trim()}"`,
        title: def.smartIntentTitle || 'Build a daily routine?',
        ctaLabel: def.smartIntentCta || 'Unlock Habits now',
      };
    }
  }

  if (!isUnlocked('schedule') && !dismissed.includes('schedule')) {
    const timeHit = cleaned.match(SCHEDULE_TIME_PATTERN) || cleaned.match(SCHEDULE_DATE_PATTERN);
    if (timeHit) {
      const def = MODULE_MAP.schedule;
      return {
        targetSlug: 'schedule',
        stage: def.stage,
        matchedText: timeHit[0].trim(),
        reason: `Detected schedule cue "${timeHit[0].trim()}"`,
        title: def.smartIntentTitle || 'Want due times & reminders?',
        ctaLabel: def.smartIntentCta || 'Unlock Schedule & Power-Up',
      };
    }
  }

  return null;
}

export function useSmartTrigger() {
  const [match, setMatch] = useState<SmartIntentMatch | null>(null);
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const dismissedSmartIntents = useProgressionStore((s) => s.dismissedSmartIntents);
  const unlockModule = useProgressionStore((s) => s.unlockModule);
  const dismissSmartIntent = useProgressionStore((s) => s.dismissSmartIntent);
  const pushCelebration = useRpgStore((s) => s.pushCelebration);

  const analyze = useCallback(
    (text: string): SmartIntentMatch | null => {
      const detected = detectSmartIntent(text, isUnlocked, dismissedSmartIntents);
      setMatch(detected);
      return detected;
    },
    [isUnlocked, dismissedSmartIntents],
  );

  const acceptTrigger = useCallback(() => {
    if (!match) return null;
    const def = MODULE_MAP[match.targetSlug];
    const didUnlock = unlockModule(match.targetSlug, 'smart_intent');
    if (didUnlock) {
      pushCelebration({
        kind: 'unlock',
        title: `${def.title} Unlocked!`,
        subtitle: def.description,
        unlockedModule: def.slug,
        rewardCoins: def.rewardCoins,
        rewardXp: def.rewardXp,
      });
    }
    setMatch(null);
    return def;
  }, [match, unlockModule, pushCelebration]);

  const dismissTrigger = useCallback(() => {
    if (!match) return;
    dismissSmartIntent(match.targetSlug);
    setMatch(null);
  }, [match, dismissSmartIntent]);

  const clearMatch = useCallback(() => setMatch(null), []);

  return {
    match,
    analyze,
    acceptTrigger,
    dismissTrigger,
    clearMatch,
  };
}
