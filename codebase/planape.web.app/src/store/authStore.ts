import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '@/lib/api';
import { signInWithAppleEmail, signInWithGoogle, signOutFirebase } from '@/lib/firebase';
import { useGamificationStore } from '@/store/gamificationStore';
import { useModuleStore } from '@/store/moduleStore';
import type { ModuleSlug, SkinSlug, UserProfile } from '@/types';

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isGuest: boolean;
  isLoading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithAppleEmail: (email: string, password: string, isRegister: boolean) => Promise<{ verificationSent: boolean }>;
  exchangeFirebaseToken: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isGuest: true,
      isLoading: false,

      exchangeFirebaseToken: async (idToken: string) => {
        const response = await api.post('/auth/firebase', { id_token: idToken });
        const { token, user, unlocked_modules, owned_skins, owned_labels } = response.data as {
          token: string;
          user: UserProfile;
          unlocked_modules?: ModuleSlug[];
          owned_skins?: SkinSlug[];
          owned_labels?: string[];
        };
        localStorage.setItem('planape_sanctum_token', token);
        useGamificationStore.getState().syncFromServer(user, owned_skins, owned_labels);
        if (unlocked_modules?.length) {
          useModuleStore.getState().mergeUnlocked(unlocked_modules);
        }
        set({ token, user, isGuest: false });
      },

      loginWithGoogle: async () => {
        set({ isLoading: true });
        try {
          const idToken = await signInWithGoogle();
          await get().exchangeFirebaseToken(idToken);
        } finally {
          set({ isLoading: false });
        }
      },

      loginWithAppleEmail: async (email: string, password: string, isRegister: boolean) => {
        set({ isLoading: true });
        try {
          const { idToken, verificationSent } = await signInWithAppleEmail(email, password, isRegister);
          if (idToken) {
            await get().exchangeFirebaseToken(idToken);
          }
          return { verificationSent };
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try {
          if (get().token) {
            await api.post('/auth/logout').catch(() => undefined);
          }
          await signOutFirebase().catch(() => undefined);
        } finally {
          localStorage.removeItem('planape_sanctum_token');
          set({ user: null, token: null, isGuest: true });
        }
      },
    }),
    {
      name: 'planape-auth',
      partialize: (state) => ({ user: state.user, token: state.token, isGuest: state.isGuest }),
    },
  ),
);
