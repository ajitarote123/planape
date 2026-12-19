import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ColorMode, OutfitId, SkinId, UserSettings } from '@/types';
import { syncAppIconsWithCosmetics } from '@/lib/appIcon';
import { setHapticsEnabled as applyHapticsFlag } from '@/lib/haptics';
import { setSoundMuted } from '@/lib/sound';

const SKIN_THEME_COLORS: Record<SkinId, { light: string; dark: string }> = {
  'classic-jungle': { light: '#10B981', dark: '#0B1310' },
  'sunset-saffron': { light: '#F97316', dark: '#150F0C' },
  'midnight-arcade': { light: '#6366F1', dark: '#090B16' },
  'royal-gold': { light: '#D97706', dark: '#110F09' },
};

interface ThemeState {
  colorMode: ColorMode;
  activeSkin: SkinId;
  activeOutfit: OutfitId;
  unlockedSkins: SkinId[];
  unlockedOutfits: OutfitId[];
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  setColorMode: (mode: ColorMode) => void;
  setActiveSkin: (skin: SkinId) => void;
  setActiveOutfit: (outfit: OutfitId) => void;
  toggleSound: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  unlockCosmetics: (payload: { skins?: SkinId[]; outfits?: OutfitId[] }) => void;
  hydrateFromSettings: (settings: Partial<UserSettings>) => void;
  applyThemeToDom: () => void;
  resetToDefaults: () => void;
}

let mediaListenerBound = false;

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      colorMode: 'system',
      activeSkin: 'classic-jungle',
      activeOutfit: 'starter',
      unlockedSkins: ['classic-jungle'],
      unlockedOutfits: ['starter'],
      soundEnabled: true,
      hapticsEnabled: true,

      setColorMode: (colorMode) => {
        set({ colorMode });
        get().applyThemeToDom();
      },

      setActiveSkin: (skin) => {
        if (!get().unlockedSkins.includes(skin)) return;
        set({ activeSkin: skin });
        get().applyThemeToDom();
      },

      setActiveOutfit: (outfit) => {
        if (!get().unlockedOutfits.includes(outfit)) return;
        set({ activeOutfit: outfit });
        get().applyThemeToDom();
      },

      toggleSound: () => {
        const next = !get().soundEnabled;
        set({ soundEnabled: next });
        setSoundMuted(!next);
      },

      setSoundEnabled: (enabled) => {
        set({ soundEnabled: enabled });
        setSoundMuted(!enabled);
      },

      setHapticsEnabled: (enabled) => {
        set({ hapticsEnabled: enabled });
        applyHapticsFlag(enabled);
      },

      unlockCosmetics: ({ skins, outfits }) =>
        set((state) => ({
          unlockedSkins: skins?.length
            ? Array.from(new Set([...state.unlockedSkins, ...skins]))
            : state.unlockedSkins,
          unlockedOutfits: outfits?.length
            ? Array.from(new Set([...state.unlockedOutfits, ...outfits]))
            : state.unlockedOutfits,
        })),

      hydrateFromSettings: (settings) => {
        set((state) => ({
          colorMode: settings.color_mode ?? state.colorMode,
          activeSkin: settings.active_skin ?? state.activeSkin,
          activeOutfit: settings.active_outfit ?? state.activeOutfit,
          soundEnabled: settings.sound_enabled ?? state.soundEnabled,
          hapticsEnabled: settings.haptics_enabled ?? state.hapticsEnabled,
          unlockedSkins: settings.unlocked_skins?.length
            ? Array.from(new Set(['classic-jungle', ...settings.unlocked_skins]))
            : state.unlockedSkins,
          unlockedOutfits: settings.unlocked_outfits?.length
            ? Array.from(new Set(['starter', ...settings.unlocked_outfits]))
            : state.unlockedOutfits,
        }));
        get().applyThemeToDom();
      },

      applyThemeToDom: () => {
        if (typeof document === 'undefined') return;
        const { colorMode, activeSkin, activeOutfit, soundEnabled, hapticsEnabled } = get();
        const prefersDark =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-color-scheme: dark)').matches;
        const isDark = colorMode === 'dark' || (colorMode === 'system' && prefersDark);

        const root = document.documentElement;
        root.classList.toggle('dark', isDark);
        root.setAttribute('data-skin', activeSkin);

        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
          const palette = SKIN_THEME_COLORS[activeSkin] ?? SKIN_THEME_COLORS['classic-jungle'];
          metaTheme.setAttribute('content', isDark ? palette.dark : palette.light);
        }

        syncAppIconsWithCosmetics(activeOutfit, activeSkin);

        setSoundMuted(!soundEnabled);
        applyHapticsFlag(hapticsEnabled);

        if (!mediaListenerBound && typeof window !== 'undefined' && window.matchMedia) {
          mediaListenerBound = true;
          const mql = window.matchMedia('(prefers-color-scheme: dark)');
          mql.addEventListener('change', () => {
            if (get().colorMode === 'system') {
              get().applyThemeToDom();
            }
          });
        }
      },

      resetToDefaults: () => {
        set({
          colorMode: 'system',
          activeSkin: 'classic-jungle',
          activeOutfit: 'starter',
          unlockedSkins: ['classic-jungle'],
          unlockedOutfits: ['starter'],
          soundEnabled: true,
          hapticsEnabled: true,
        });
        get().applyThemeToDom();
      },
    }),
    {
      name: 'planape-theme',
    },
  ),
);
