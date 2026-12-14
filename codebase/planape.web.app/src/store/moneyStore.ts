import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CurrencyCode, UserSettings } from '@/types';

interface MoneyState {
  moneyTier: 1 | 2;
  privacyBlur: boolean;
  currency: CurrencyCode;
  monthlySpendLimitPaise: number;
  setMoneyTier: (tier: 1 | 2) => void;
  togglePrivacyBlur: () => void;
  setPrivacyBlur: (blur: boolean) => void;
  setCurrency: (currency: CurrencyCode) => void;
  setMonthlySpendLimitPaise: (paise: number) => void;
  hydrateFromSettings: (settings: Partial<UserSettings>) => void;
  resetToDefaults: () => void;
}

export const useMoneyStore = create<MoneyState>()(
  persist(
    (set) => ({
      moneyTier: 1,
      privacyBlur: false,
      currency: 'INR',
      monthlySpendLimitPaise: 2_000_000, // ₹20,000 starter monthly cap

      setMoneyTier: (moneyTier) => set({ moneyTier }),
      togglePrivacyBlur: () => set((state) => ({ privacyBlur: !state.privacyBlur })),
      setPrivacyBlur: (privacyBlur) => set({ privacyBlur }),
      setCurrency: (currency) => set({ currency }),
      setMonthlySpendLimitPaise: (monthlySpendLimitPaise) =>
        set({ monthlySpendLimitPaise: Math.max(0, Math.round(monthlySpendLimitPaise)) }),
      hydrateFromSettings: (settings) =>
        set((state) => ({
          moneyTier: settings.money_tier ?? state.moneyTier,
          privacyBlur: settings.privacy_blur ?? state.privacyBlur,
          currency: settings.currency ?? state.currency,
          monthlySpendLimitPaise:
            settings.monthly_spend_limit_paise ?? state.monthlySpendLimitPaise,
        })),
      resetToDefaults: () =>
        set({
          moneyTier: 1,
          privacyBlur: false,
          currency: 'INR',
          monthlySpendLimitPaise: 2_000_000,
        }),
    }),
    {
      name: 'planape-money-v2',
    },
  ),
);
