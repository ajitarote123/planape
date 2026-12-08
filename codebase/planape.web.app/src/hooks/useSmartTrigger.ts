import { useMemo } from 'react';
import type { ModuleSlug } from '@/types';

export interface SmartTriggerSuggestion {
  module: ModuleSlug;
  label: string;
  extractedAmountInr?: number;
  matchedHint: string;
}

const FINANCE_CURRENCY_REGEX =
  /(?:₹\s*(\d+(?:,\d+)*(?:\.\d+)?))|\b(\d+(?:,\d+)*(?:\.\d+)?)\s?(?:rs|inr)\b|\brs\.?\s*(\d+(?:,\d+)*(?:\.\d+)?)\b|(?:^|\s)[+-](\d+)(k|l)?\b|\b(?:paid|spent|received|earned|billed|expense|income|salary|upi)\s+(\d+)(k|l)?\b/i;

const PLANNER_TIME_REGEX =
  /\b(\d{1,2}(?::\d{2})?\s?(?:am|pm)|today|tomorrow|tmrw|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;

const HABIT_REGEX = /\b(daily|every day|every morning|weekdays|habit)\b/i;

function parseMatchedAmount(match: RegExpMatchArray): number | undefined {
  const raw = match[1] || match[2] || match[3] || match[4] || match[6];
  if (!raw) return undefined;
  const numeric = Number(raw.replace(/,/g, ''));
  if (Number.isNaN(numeric) || numeric <= 0) return undefined;
  const suffix = (match[5] || match[7] || '').toLowerCase();
  if (suffix === 'k') return numeric * 1000;
  if (suffix === 'l') return numeric * 100000;
  return numeric;
}

export function useSmartTrigger(input: string, unlockedModules: ModuleSlug[]): SmartTriggerSuggestion | null {
  return useMemo(() => {
    const trimmed = input.trim();
    if (trimmed.length < 3) return null;

    if (!unlockedModules.includes('finance')) {
      const finMatch = trimmed.match(FINANCE_CURRENCY_REGEX);
      if (finMatch) {
        const amount = parseMatchedAmount(finMatch);
        return {
          module: 'finance',
          label: amount ? `💰 Unlock & Log ₹${amount.toLocaleString('en-IN')} in Finance?` : '💰 Unlock Finance Cashbook?',
          extractedAmountInr: amount,
          matchedHint: finMatch[0].trim(),
        };
      }
    }

    if (!unlockedModules.includes('scheduler')) {
      const timeMatch = trimmed.match(PLANNER_TIME_REGEX);
      if (timeMatch) {
        return {
          module: 'scheduler',
          label: `🔔 Set Reminder (${timeMatch[0]}) & Unlock Planner?`,
          matchedHint: timeMatch[0].trim(),
        };
      }
    }

    if (!unlockedModules.includes('habits')) {
      const habitMatch = trimmed.match(HABIT_REGEX);
      if (habitMatch) {
        return {
          module: 'habits',
          label: '🔥 Track as Daily Habit & Unlock Habits?',
          matchedHint: habitMatch[0].trim(),
        };
      }
    }

    return null;
  }, [input, unlockedModules]);
}
