import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModuleSlug } from '@/types';

interface ModuleState {
  unlocked: ModuleSlug[];
  featureLabOpen: boolean;
  unlockModule: (slug: ModuleSlug) => boolean;
  toggleModule: (slug: ModuleSlug) => void;
  setFeatureLabOpen: (open: boolean) => void;
}

const CORE_PILLARS: ModuleSlug[] = ['scheduler', 'habits', 'finance'];

export const useModuleStore = create<ModuleState>()(
  persist(
    (set, get) => ({
      unlocked: ['checklist'],
      featureLabOpen: false,

      unlockModule: (slug) => {
        const current = get().unlocked;
        if (current.includes(slug)) return false;
        const next = new Set<ModuleSlug>([...current, slug]);

        // Auto-unlock Dashboard once checklist + at least 1 other core pillar are active
        if (next.size >= 2 && CORE_PILLARS.some((pillar) => next.has(pillar))) {
          next.add('dashboard');
        }

        set({ unlocked: Array.from(next) });
        return true;
      },

      toggleModule: (slug) => {
        if (slug === 'checklist') return;
        const current = get().unlocked;
        const exists = current.includes(slug);
        const next = exists ? current.filter((item) => item !== slug) : [...current, slug];
        set({ unlocked: next });
      },

      setFeatureLabOpen: (open) => set({ featureLabOpen: open }),
    }),
    {
      name: 'planape-modules',
      partialize: (state) => ({ unlocked: state.unlocked }),
    },
  ),
);
