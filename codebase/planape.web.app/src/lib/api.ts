import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type {
  AuthSource,
  BadgeItem,
  BorrowRequest,
  BossParticipant,
  CoinDonation,
  CoinLoan,
  DailyQuest,
  FeedItem,
  GamificationEvent,
  ModuleSlug,
  OutfitId,
  PowerMode,
  PublicProfile,
  RewardChest,
  RpgStats,
  SkinId,
  SurvivalItemType,
  UnlockVia,
  UserModuleState,
  UserProfile,
  UserSettings,
  WeeklyBoss,
} from '@/types';
import { getStoredKeyBundle, signChallengeWithPrivateKey } from './crypto';
import { firebaseAuth, waitForFirebaseAuthReady } from './firebase';
import { getSafeTimezone } from './format';

const TOKEN_STORAGE_KEY = 'planape-sanctum-token-v2';
const AUTH_META_STORAGE_KEY = 'planape-auth-meta-v2';

export interface StoredAuthMeta {
  auth_source: AuthSource;
  uuid: string;
  handle: string;
}

export function getSanctumToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSanctumToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getStoredAuthMeta(): StoredAuthMeta | null {
  try {
    const raw = localStorage.getItem(AUTH_META_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredAuthMeta) : null;
  } catch {
    return null;
  }
}

export function setStoredAuthMeta(meta: StoredAuthMeta | null): void {
  try {
    if (meta) {
      localStorage.setItem(AUTH_META_STORAGE_KEY, JSON.stringify(meta));
    } else {
      localStorage.removeItem(AUTH_META_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (configured && configured.trim().length > 0) {
    return configured.replace(/\/+$/, '');
  }
  return '/api/v1';
}

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getSanctumToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;
let onAuthExpiredCallback: (() => void) | null = null;

export function registerOnAuthExpired(handler: () => void): void {
  onAuthExpiredCallback = handler;
}

function unwrapApiErrorMessage(error: AxiosError): string | null {
  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out while contacting PlanApe server. Your data stays safe locally.';
    }
    return 'Unable to reach PlanApe server right now. Your data stays safe locally.';
  }

  const data = error.response.data as
    | {
        message?: unknown;
        error?: unknown;
        errors?: Record<string, unknown>;
      }
    | string
    | undefined;

  if (typeof data === 'string' && data.trim().length > 0) {
    if (data.trim().startsWith('<')) {
      return `Server returned HTTP ${error.response.status}. Check that the API server is running properly.`;
    }
    return data.trim();
  }

  if (data && typeof data === 'object') {
    if (data.errors && typeof data.errors === 'object') {
      for (const value of Object.values(data.errors)) {
        if (Array.isArray(value)) {
          const first = value.find((item) => typeof item === 'string' && item.trim().length > 0);
          if (typeof first === 'string') return first;
        } else if (typeof value === 'string' && value.trim().length > 0) {
          return value;
        }
      }
    }

    const rawMsg =
      typeof data.message === 'string' && data.message.trim().length > 0
        ? data.message
        : typeof data.error === 'string' && data.error.trim().length > 0
          ? data.error
          : null;

    if (rawMsg) {
      if (
        error.response.status >= 500 &&
        /SQLSTATE|PDOException|QueryException|No such table|no column named/i.test(rawMsg)
      ) {
        console.error('PlanApe API database/server error:', rawMsg);
        return 'Backup server database error occurred. Please check backend migrations/health or try again.';
      }
      return rawMsg;
    }
  }

  return null;
}

function isPermanentAuthFailure(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const status = err.response?.status;
  return status === 401 || status === 404;
}

async function attemptTokenRefresh(): Promise<string | null> {
  const meta = getStoredAuthMeta();

  await waitForFirebaseAuthReady();
  if (firebaseAuth.currentUser) {
    try {
      const freshIdToken = await firebaseAuth.currentUser.getIdToken(true);
      const response = await axios.post<{ token: string }>(
        `${getApiBaseUrl()}/auth/firebase`,
        { id_token: freshIdToken, timezone: getSafeTimezone() },
        { headers: { Accept: 'application/json', 'Content-Type': 'application/json' } },
      );
      const token = response.data?.token ?? null;
      if (token) setSanctumToken(token);
      return token;
    } catch (err) {
      if (isPermanentAuthFailure(err)) {
        setSanctumToken(null);
        setStoredAuthMeta(null);
        onAuthExpiredCallback?.();
      }
      return null;
    }
  }

  const bundle = getStoredKeyBundle();
  if ((meta?.auth_source === 'anonymous' || (!meta && bundle)) && bundle) {
    try {
      let challengeData:
        | { challenge: string; uuid?: string; handle?: string }
        | undefined;

      try {
        const challengeRes = await axios.post<{
          challenge: string;
          uuid?: string;
          handle?: string;
        }>(
          `${getApiBaseUrl()}/auth/anonymous/challenge`,
          { uuid: meta?.uuid || bundle.userUuid, handle: meta?.handle },
          { headers: { Accept: 'application/json', 'Content-Type': 'application/json' } },
        );
        challengeData = challengeRes.data;
      } catch (firstErr) {
        if (axios.isAxiosError(firstErr) && firstErr.response?.status === 404 && bundle.ecdsaPublicPem) {
          const fallbackRes = await axios.post<{
            challenge: string;
            uuid?: string;
            handle?: string;
          }>(
            `${getApiBaseUrl()}/auth/anonymous/challenge`,
            { public_key: bundle.ecdsaPublicPem },
            { headers: { Accept: 'application/json', 'Content-Type': 'application/json' } },
          );
          challengeData = fallbackRes.data;
        } else {
          throw firstErr;
        }
      }

      const challenge = challengeData?.challenge;
      if (!challenge) return null;

      const signature = await signChallengeWithPrivateKey(challenge, bundle.ecdsaPrivateJwk);
      const verifyRes = await axios.post<{
        token: string;
        user?: { uuid: string; handle: string };
      }>(
        `${getApiBaseUrl()}/auth/anonymous/verify`,
        {
          uuid: challengeData?.uuid || meta?.uuid || bundle.userUuid,
          handle: challengeData?.handle || meta?.handle,
          challenge,
          signature,
        },
        { headers: { Accept: 'application/json', 'Content-Type': 'application/json' } },
      );

      const token = verifyRes.data?.token ?? null;
      if (token) {
        setSanctumToken(token);
        if (verifyRes.data?.user) {
          setStoredAuthMeta({
            auth_source: 'anonymous',
            uuid: verifyRes.data.user.uuid,
            handle: verifyRes.data.user.handle,
          });
        }
      }
      return token;
    } catch (err) {
      if (isPermanentAuthFailure(err)) {
        setSanctumToken(null);
        setStoredAuthMeta(null);
        onAuthExpiredCallback?.();
      }
      return null;
    }
  }

  return null;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuthPath = original?.url?.includes('/auth/');
    if (error.response?.status === 401 && original && !original._retry && !isAuthPath) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = attemptTokenRefresh().finally(() => {
            refreshPromise = null;
          });
        }
        const nextToken = await refreshPromise;
        if (nextToken) {
          original.headers.Authorization = `Bearer ${nextToken}`;
          return apiClient(original);
        }
      } catch {
        // Refresh failed; caller handles unauthenticated state
      }
    }
    const unwrapped = unwrapApiErrorMessage(error);
    if (unwrapped) {
      error.message = unwrapped;
    }
    return Promise.reject(error);
  },
);

export interface AuthSessionResponse {
  token: string;
  user: UserProfile;
  settings: UserSettings;
  modules: UserModuleState[];
  linked_anonymous?: boolean;
}

export interface RpgApiResponse {
  rpg: RpgStats;
  daily_quests: DailyQuest[];
  active_boss: WeeklyBoss | null;
  boss_participants: BossParticipant[];
  unopened_chests: RewardChest[];
  badges: BadgeItem[];
  item_catalog?: Array<{
    item: SurvivalItemType;
    name: string;
    cost_coins: number;
    description: string;
  }>;
  unlocked_skins: SkinId[];
  unlocked_outfits: OutfitId[];
}

export interface SyncBatchTaskWire {
  uuid: string;
  ciphertext: string;
  encryption_iv: string;
  status: 'todo' | 'done';
  due_at: string | null;
  reminder_at: string | null;
  is_recurring: boolean;
  recurrence_rule: string | null;
  sort_order: number;
  completed_at: string | null;
  created_at?: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SyncBatchHabitWire {
  uuid: string;
  ciphertext: string;
  encryption_iv: string;
  current_streak: number;
  longest_streak: number;
  archived_at: string | null;
  created_at?: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SyncBatchHabitLogWire {
  uuid: string;
  habit_uuid: string;
  log_date: string;
  status: 'done' | 'rest';
  completed_at: string | null;
  updated_at?: string;
}

export interface SyncBatchTransactionWire {
  uuid: string;
  ciphertext: string;
  encryption_iv: string;
  type: 'income' | 'expense';
  transacted_at: string;
  created_at?: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SyncBatchBudgetWire {
  uuid: string;
  ciphertext: string;
  encryption_iv: string;
  month_year: string;
  alert_80_sent_at: string | null;
  created_at?: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SyncBatchSavingsJarWire {
  uuid: string;
  ciphertext: string;
  encryption_iv: string;
  created_at?: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SyncBatchRequest {
  last_synced_at: string | null;
  tasks?: SyncBatchTaskWire[];
  habits?: SyncBatchHabitWire[];
  habit_logs?: SyncBatchHabitLogWire[];
  transactions?: SyncBatchTransactionWire[];
  budgets?: SyncBatchBudgetWire[];
  savings_jars?: SyncBatchSavingsJarWire[];
  gamification_events?: GamificationEvent[];
  settings?: Partial<UserSettings>;
  unlocked_modules?: Array<{ slug: ModuleSlug; unlocked_via: UnlockVia; unlocked_at?: string | null }>;
}

export interface SyncBatchResponse {
  server_time: string;
  tasks?: SyncBatchTaskWire[];
  habits?: SyncBatchHabitWire[];
  habit_logs?: SyncBatchHabitLogWire[];
  transactions?: SyncBatchTransactionWire[];
  budgets?: SyncBatchBudgetWire[];
  savings_jars?: SyncBatchSavingsJarWire[];
  conflicts?: unknown[];
  user?: UserProfile;
  settings?: UserSettings;
  modules?: UserModuleState[];
  rpg?: Partial<RpgStats>;
  daily_quests?: DailyQuest[];
  active_boss?: WeeklyBoss | null;
  unopened_chests?: RewardChest[];
  badges?: BadgeItem[];
  sync_summary?: Record<string, unknown>;
  new_chests?: RewardChest[];
  new_badges?: BadgeItem[];
  newly_unlocked_skins?: SkinId[];
  newly_unlocked_outfits?: OutfitId[];
}

export const authApi = {
  async registerAnonymous(payload: {
    uuid?: string;
    public_key: string;
    name?: string;
    timezone?: string;
  }): Promise<AuthSessionResponse> {
    const { data } = await apiClient.post<AuthSessionResponse>('/auth/anonymous', payload);
    return data;
  },

  async requestAnonymousChallenge(payload: {
    uuid?: string;
    handle?: string;
    public_key?: string;
  }): Promise<{
    challenge: string;
    nonce?: string;
    expires_at?: string;
    uuid?: string;
    handle?: string;
  }> {
    const { data } = await apiClient.post('/auth/anonymous/challenge', payload);
    return data;
  },

  async verifyAnonymousChallenge(payload: {
    uuid?: string;
    handle?: string;
    public_key?: string;
    challenge: string;
    signature: string;
  }): Promise<AuthSessionResponse> {
    const { data } = await apiClient.post<AuthSessionResponse>('/auth/anonymous/verify', payload);
    return data;
  },

  async loginWithFirebase(payload: {
    id_token: string;
    timezone?: string;
  }): Promise<AuthSessionResponse> {
    const { data } = await apiClient.post<AuthSessionResponse>('/auth/firebase', payload);
    return data;
  },

  async logout(): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>('/auth/logout');
    return data;
  },
};

export const userApi = {
  async getProfile(): Promise<{
    user: UserProfile;
    settings: UserSettings;
    modules: UserModuleState[];
    rpg?: RpgStats;
  }> {
    const { data } = await apiClient.get('/user');
    return data;
  },

  async updateProfile(
    payload: {
      name?: string;
      handle?: string;
      avatar?: string | null;
      is_public_profile?: boolean;
      power_mode?: PowerMode;
      timezone?: string;
    } & Partial<UserSettings>,
  ): Promise<{ user: UserProfile; settings: UserSettings }> {
    const { data } = await apiClient.put('/user', payload);
    return data;
  },

  async registerFcmToken(token: string, platform = 'web'): Promise<{ registered: boolean }> {
    const { data } = await apiClient.post<{ registered: boolean }>('/user/fcm-token', {
      token,
      platform,
    });
    return data;
  },

  async exportData(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.get<Record<string, unknown>>('/user/export');
    return data;
  },

  async deleteAccount(): Promise<{ deleted: boolean }> {
    const { data } = await apiClient.delete<{ deleted: boolean }>('/user');
    return data;
  },
};

export const modulesApi = {
  async list(): Promise<{ modules: UserModuleState[]; power_mode: PowerMode }> {
    const { data } = await apiClient.get<{ modules: UserModuleState[]; power_mode: PowerMode }>(
      '/modules',
    );
    return data;
  },

  async unlock(payload: {
    slug?: ModuleSlug;
    unlocked_via?: UnlockVia;
    unlock_all?: boolean;
  }): Promise<{
    modules: UserModuleState[];
    newly_unlocked: ModuleSlug[];
    bonus_coins: number;
    bonus_xp: number;
    new_chests: RewardChest[];
    new_badges?: BadgeItem[];
    user?: UserProfile;
    settings?: UserSettings;
  }> {
    const { data } = await apiClient.post('/modules/unlock', payload);
    return data;
  },
};

export const syncApi = {
  async batch(payload: SyncBatchRequest): Promise<SyncBatchResponse> {
    const { data } = await apiClient.post<SyncBatchResponse>('/sync/batch', payload);
    return data;
  },
};

export const rpgApi = {
  async getState(): Promise<RpgApiResponse> {
    const { data } = await apiClient.get<RpgApiResponse>('/rpg');
    return data;
  },

  async useItem(
    item: SurvivalItemType,
    quest_uuid?: string,
  ): Promise<{
    item: SurvivalItemType;
    coins_spent: number;
    rpg: RpgStats;
    active_boss?: WeeklyBoss | null;
    daily_quests?: DailyQuest[];
    new_chests?: RewardChest[];
    new_badges?: BadgeItem[];
  }> {
    const { data } = await apiClient.post('/rpg/use-item', { item, quest_uuid });
    return data;
  },

  async claimQuest(uuid: string): Promise<{
    quest: DailyQuest;
    coins_awarded: number;
    xp_awarded: number;
    coins_auto_repaid?: number;
    rpg: RpgStats;
    new_chests?: RewardChest[];
    new_badges?: BadgeItem[];
  }> {
    const { data } = await apiClient.post(`/rpg/quests/${encodeURIComponent(uuid)}/claim`);
    return data;
  },

  async openChest(uuid: string): Promise<{
    chest: RewardChest;
    coins_awarded: number;
    coins_auto_repaid?: number;
    xp_awarded: number;
    unlocked_skin: SkinId | null;
    unlocked_outfit: OutfitId | null;
    rpg: RpgStats;
    new_chests?: RewardChest[];
    new_badges?: BadgeItem[];
  }> {
    const { data } = await apiClient.post(`/rpg/chests/${encodeURIComponent(uuid)}/open`);
    return data;
  },

  async joinCoopBoss(payload?: {
    boss_uuid?: string;
    friend_handle?: string;
  }): Promise<{
    active_boss: WeeklyBoss;
    boss_participants: BossParticipant[];
  }> {
    const { data } = await apiClient.post('/rpg/boss/coop-join', payload ?? {});
    return data;
  },
};

export const communityApi = {
  async getPublicProfile(handle: string): Promise<PublicProfile> {
    const clean = handle.replace(/^@/, '');
    const { data } = await apiClient.get<PublicProfile>(`/u/${encodeURIComponent(clean)}`);
    return data;
  },

  async follow(handle: string): Promise<{ following: boolean; followers_count: number }> {
    const clean = handle.replace(/^@/, '');
    const { data } = await apiClient.post<{ following: boolean; followers_count: number }>(
      `/community/follow/${encodeURIComponent(clean)}`,
    );
    return data;
  },

  async unfollow(handle: string): Promise<{ following: boolean; followers_count: number }> {
    const clean = handle.replace(/^@/, '');
    const { data } = await apiClient.delete<{ following: boolean; followers_count: number }>(
      `/community/follow/${encodeURIComponent(clean)}`,
    );
    return data;
  },

  async getFeed(): Promise<{ feed: FeedItem[] }> {
    const { data } = await apiClient.get<{ feed: FeedItem[] }>('/community/feed');
    return data;
  },

  async listBorrowRequests(): Promise<{ requests: BorrowRequest[] }> {
    const { data } = await apiClient.get<{ requests: BorrowRequest[] }>(
      '/community/borrow-requests',
    );
    return data;
  },

  async createBorrowRequest(payload: {
    amount_coins: number;
    reason: string;
  }): Promise<{ request: BorrowRequest }> {
    const { data } = await apiClient.post<{ request: BorrowRequest }>(
      '/community/borrow-requests',
      payload,
    );
    return data;
  },

  async cancelBorrowRequest(uuid: string): Promise<{ request: BorrowRequest }> {
    const { data } = await apiClient.delete<{ request: BorrowRequest }>(
      `/community/borrow-requests/${encodeURIComponent(uuid)}`,
    );
    return data;
  },

  async lendCoins(
    uuid: string,
    amount_coins?: number,
  ): Promise<{ request: BorrowRequest; loan: CoinLoan; coins_remaining: number }> {
    const { data } = await apiClient.post(
      `/community/borrow-requests/${encodeURIComponent(uuid)}/lend`,
      amount_coins !== undefined ? { amount_coins } : {},
    );
    return data;
  },

  async repayLoan(
    uuid: string,
    amount_coins?: number,
  ): Promise<{ loan: CoinLoan; coins_remaining: number; new_badges?: BadgeItem[] }> {
    const { data } = await apiClient.post(
      `/community/loans/${encodeURIComponent(uuid)}/repay`,
      amount_coins !== undefined ? { amount_coins } : {},
    );
    return data;
  },

  async getLedger(): Promise<{
    loans_borrowed: CoinLoan[];
    loans_lent: CoinLoan[];
    open_borrow_request: BorrowRequest | null;
    donations_sent: CoinDonation[];
    donations_received: CoinDonation[];
  }> {
    const { data } = await apiClient.get('/community/ledger');
    return data;
  },

  async donateCoins(payload: {
    recipient_handle: string;
    amount_coins: number;
    note?: string;
  }): Promise<{
    donation: CoinDonation;
    rep_awarded: number;
    donor_rep_plus: number;
    coins_remaining: number;
    new_badges?: BadgeItem[];
  }> {
    const { data } = await apiClient.post('/community/donate', {
      ...payload,
      recipient_handle: payload.recipient_handle.replace(/^@/, ''),
    });
    return data;
  },
};
