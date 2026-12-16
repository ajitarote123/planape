import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserProfile } from '@/types';
import {
  authApi,
  getSanctumToken,
  registerOnAuthExpired,
  setSanctumToken,
  setStoredAuthMeta,
} from '@/lib/api';
import { clearKeyBundle, safeRandomUuid } from '@/lib/crypto';
import { clearAllLocalDatabaseData } from '@/lib/db';
import { signOutFirebase } from '@/lib/firebase';
import { getSafeTimezone } from '@/lib/format';
import { useMoneyStore } from './moneyStore';
import { useNotificationStore } from './notificationStore';
import { useProgressionStore } from './progressionStore';
import { useRpgStore } from './rpgStore';
import { useThemeStore } from './themeStore';

function createGuestProfile(): UserProfile {
  return {
    uuid: safeRandomUuid(),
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
    timezone: getSafeTimezone(),
  };
}

interface AuthState {
  user: UserProfile;
  isCloudBacked: boolean;
  offlineOwnerUuid: string | null;
  setUser: (user: UserProfile) => void;
  patchUser: (partial: Partial<UserProfile>) => void;
  setCloudBacked: (backed: boolean) => void;
  setOfflineOwnerUuid: (uuid: string | null) => void;
  signOut: (wipeLocalData?: boolean, skipServerLogout?: boolean) => Promise<void>;
}

export async function resetLocalAccountState(): Promise<void> {
  clearKeyBundle();
  try {
    localStorage.removeItem('planape-settings-dirty-v2');
    localStorage.removeItem('planape-fcm-banner-dismissed-v2');
  } catch {
    // Ignore storage errors
  }
  await clearAllLocalDatabaseData();
  useProgressionStore.getState().resetToDefaults();
  useRpgStore.getState().resetToDefaults();
  useMoneyStore.getState().resetToDefaults();
  useThemeStore.getState().resetToDefaults();
  useNotificationStore.getState().resetToDefaults();
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: createGuestProfile(),
      isCloudBacked: Boolean(getSanctumToken()),
      offlineOwnerUuid: null,

      setUser: (user) =>
        set((state) => ({
          user,
          isCloudBacked: Boolean(getSanctumToken()),
          offlineOwnerUuid: getSanctumToken() ? null : state.offlineOwnerUuid,
        })),

      patchUser: (partial) =>
        set((state) => ({
          user: { ...state.user, ...partial },
        })),

      setCloudBacked: (backed) => set({ isCloudBacked: backed }),

      setOfflineOwnerUuid: (uuid) => set({ offlineOwnerUuid: uuid }),

      signOut: async (wipeLocalData = false, skipServerLogout = false) => {
        if (!skipServerLogout && getSanctumToken()) {
          await authApi.logout().catch(() => {});
        }
        try {
          await signOutFirebase();
        } catch {
          // Ignore if not signed into Firebase
        }
        setSanctumToken(null);
        setStoredAuthMeta(null);

        if (wipeLocalData) {
          await resetLocalAccountState();
          set({
            user: createGuestProfile(),
            isCloudBacked: false,
            offlineOwnerUuid: null,
          });
        } else {
          set((state) => ({
            user: {
              ...state.user,
              auth_source: 'anonymous',
              email: null,
              firebase_uid: null,
            },
            isCloudBacked: false,
            offlineOwnerUuid: state.user.uuid,
          }));
        }
      },
    }),
    {
      name: 'planape-auth-v2',
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setCloudBacked(Boolean(getSanctumToken()));
        }
      },
    },
  ),
);

registerOnAuthExpired(() => {
  useAuthStore.getState().setCloudBacked(false);
});
