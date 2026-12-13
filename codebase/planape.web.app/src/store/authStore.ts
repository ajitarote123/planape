import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserProfile } from '@/types';
import { getSanctumToken, setSanctumToken, setStoredAuthMeta } from '@/lib/api';
import { clearKeyBundle } from '@/lib/crypto';
import { clearAllLocalDatabaseData } from '@/lib/db';
import { signOutFirebase } from '@/lib/firebase';

function createGuestProfile(): UserProfile {
  return {
    uuid: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `guest-${Date.now()}`,
    auth_source: 'anonymous',
    handle: 'local-ape',
    name: 'Friend',
    xp: 0,
    level: 1,
    coins: 0,
    hp: 100,
    max_hp: 100,
    energy: 100,
    max_energy: 100,
    is_exhausted: false,
    rep_plus: 0,
    current_streak: 0,
    longest_streak: 0,
    last_active_date: null,
    freezes_available: 0,
    combo_count: 0,
    is_public_profile: false,
    power_mode: 'normal',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
  };
}

interface AuthState {
  user: UserProfile;
  isCloudBacked: boolean;
  setUser: (user: UserProfile) => void;
  patchUser: (partial: Partial<UserProfile>) => void;
  setCloudBacked: (backed: boolean) => void;
  signOut: (wipeLocalData?: boolean) => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: createGuestProfile(),
      isCloudBacked: Boolean(getSanctumToken()),

      setUser: (user) =>
        set({
          user,
          isCloudBacked: Boolean(getSanctumToken()),
        }),

      patchUser: (partial) =>
        set((state) => ({
          user: { ...state.user, ...partial },
        })),

      setCloudBacked: (backed) => set({ isCloudBacked: backed }),

      signOut: async (wipeLocalData = false) => {
        try {
          await signOutFirebase();
        } catch {
          // Ignore if not signed into Firebase
        }
        setSanctumToken(null);
        setStoredAuthMeta(null);

        if (wipeLocalData) {
          clearKeyBundle();
          await clearAllLocalDatabaseData();
          set({ user: createGuestProfile(), isCloudBacked: false });
        } else {
          set((state) => ({
            user: {
              ...state.user,
              auth_source: 'anonymous',
              email: null,
              firebase_uid: null,
            },
            isCloudBacked: false,
          }));
        }
      },
    }),
    {
      name: 'planape-auth-v2',
    },
  ),
);
