import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface GuideState {
  isOpen: boolean;
  activeStep: number;
  hasSeenGuide: boolean;
  day1HintDismissed: boolean;
  openGuide: (step?: number) => void;
  closeGuide: () => void;
  setActiveStep: (step: number) => void;
  dismissDay1Hint: () => void;
}

export const useGuideStore = create<GuideState>()(
  persist(
    (set) => ({
      isOpen: false,
      activeStep: 0,
      hasSeenGuide: false,
      day1HintDismissed: false,

      openGuide: (step = 0) =>
        set({
          isOpen: true,
          activeStep: step,
          hasSeenGuide: true,
        }),

      closeGuide: () =>
        set({
          isOpen: false,
          hasSeenGuide: true,
        }),

      setActiveStep: (step) => set({ activeStep: step }),

      dismissDay1Hint: () => set({ day1HintDismissed: true }),
    }),
    {
      name: 'planape-guide-v2',
      partialize: (state) => ({
        hasSeenGuide: state.hasSeenGuide,
        day1HintDismissed: state.day1HintDismissed,
      }),
    },
  ),
);
