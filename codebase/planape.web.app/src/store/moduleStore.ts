import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModuleSlug } from '@/types';

interface ModuleState {
  unlocked: ModuleSlug[];
  featureLabOpen: boolean;
  unlockModule: (slug: ModuleSlug) => boolean;
  mergeUnlocked: (slugs: ModuleSlug[]) => void;
  toggleModule: (slug: ModuleSlug) => void;
  setFeatureLabOpen: (open: boolean) => void;
}

const CORE_PILLARS: ModuleSlug[] = ['scheduler', 'habits', 'finance'];

function withAutoDashboard(list: ModuleSlug[]): ModuleSlug[] {
  const next = new Set<ModuleSlug>(['checklist', ...list]);
  if (next.size >= 2 && CORE_PILLARS.some((pillar) => next.has(pillar))) {
    next.add('dashboard');
  }
  return Array.from(next);
}

export const useModuleStore = create<ModuleState>()(
  persist(
    (set, get) => ({
      unlocked: ['checklist'],
      featureLabOpen: false,

      unlockModule: (slug) => {
        const current = get().unlocked;
        if (current.includes(slug)) return false;
        set({ unlocked: withAutoDashboard([...current, slug]) });
        return true;
      },

      mergeUnlocked: (slugs) => {
        set({ unlocked: withAutoDashboard([...get().unlocked, ...slugs]) });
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
