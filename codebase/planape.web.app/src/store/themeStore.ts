import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SkinSlug } from '@/types';

type ColorMode = 'light' | 'dark';

interface ThemeState {
  colorMode: ColorMode;
  activeSkin: SkinSlug;
  privacyBlur: boolean;
  toggleColorMode: () => void;
  setSkin: (skin: SkinSlug) => void;
  togglePrivacyBlur: () => void;
  applyThemeToDom: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      colorMode: 'dark',
      activeSkin: 'classic-jungle',
      privacyBlur: false,

      toggleColorMode: () => {
        const next = get().colorMode === 'dark' ? 'light' : 'dark';
        set({ colorMode: next });
        get().applyThemeToDom();
      },

      setSkin: (skin) => {
        set({ activeSkin: skin });
        get().applyThemeToDom();
      },

      togglePrivacyBlur: () => set({ privacyBlur: !get().privacyBlur }),

      applyThemeToDom: () => {
        const { colorMode, activeSkin } = get();
        const root = document.documentElement;
        root.setAttribute('data-skin', activeSkin);
        if (colorMode === 'dark' || activeSkin !== 'classic-jungle') {
          root.classList.add('dark');
        } else {
          root.classList.remove('dark');
        }
      },
    }),
    { name: 'planape-theme' },
  ),
);
