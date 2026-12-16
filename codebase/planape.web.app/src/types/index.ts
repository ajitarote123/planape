export type AuthSource = 'anonymous' | 'google' | 'apple_email';

export type ColorMode = 'light' | 'dark' | 'system';

export type SkinId = 'classic-jungle' | 'sunset-saffron' | 'midnight-arcade' | 'royal-gold';

export type OutfitId = 'starter' | 'shades' | 'crown' | 'zen-robe' | 'golden-aura';

export type CurrencyCode = 'INR' | 'USD' | 'EUR';

export type PowerMode = 'normal' | 'expedited' | 'direct';

export type ModuleSlug =
  | 'today'
  | 'habits'
  | 'schedule'
  | 'rpg_battle'
  | 'money'
  | 'community'
  | 'insights';

export type UnlockVia =
  | 'starter'
  | 'milestone'
  | 'smart_intent'
  | 'expedited'
  | 'direct'
  | 'sync_restore';

export interface UserProfile {
  id?: number;
  uuid: string;
  firebase_uid?: string | null;
  auth_source: AuthSource;
  handle: string;
  name: string;
  email?: string | null;
  avatar?: string | null;
  xp: number;
  level: number;
  coins: number;
  hp: number;
  max_hp?: number;
  energy: number;
  max_energy?: number;
  is_exhausted: boolean;
  rep_plus: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  freezes_available: number;
  combo_count: number;
  is_public_profile: boolean;
  power_mode: PowerMode;
  timezone: string;
  email_verified_at?: string | null;
  created_at?: string;
}

export interface UserSettings {
  color_mode: ColorMode;
  active_skin: SkinId;
  active_outfit: OutfitId;
  sound_enabled: boolean;
  haptics_enabled: boolean;
  privacy_blur: boolean;
  currency: CurrencyCode;
  monthly_spend_limit_paise: number;
  money_tier: 1 | 2;
  today_power_up: boolean;
  power_up_hidden: boolean;
  notifications_enabled: boolean;
  unlocked_skins: SkinId[];
  unlocked_outfits: OutfitId[];
}

export interface UserModuleState {
  slug: ModuleSlug;
  name?: string;
  description?: string;
  stage: number;
  is_default?: boolean;
  milestone_actions?: number;
  expedited_actions?: number;
  min_level?: number;
  unlocked: boolean;
  unlocked_at: string | null;
  unlocked_via: UnlockVia | null;
}

export interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export type TaskPriority = 'normal' | 'important' | 'urgent';

export interface TaskItem {
  uuid: string;
  title: string;
  notes?: string;
  status: 'todo' | 'done';
  priority?: TaskPriority;
  is_top_focus?: boolean;
  subtasks?: TaskSubtask[];
  due_at: string | null;
  start_time?: string | null;
  end_time?: string | null;
  reminder_at: string | null;
  reminder_label?: string | null;
  is_recurring: boolean;
  recurrence_rule: string | null;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at?: string | null;
}

export interface TaskEncryptedPayload {
  title: string;
  notes?: string;
  priority?: TaskPriority;
  is_top_focus?: boolean;
  subtasks?: TaskSubtask[];
  start_time?: string | null;
  end_time?: string | null;
  reminder_label?: string | null;
}

export interface HabitItem {
  uuid: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  target_days_per_week?: number;
  current_streak: number;
  longest_streak: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at?: string | null;
}

export interface HabitEncryptedPayload {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  target_days_per_week?: number;
}

export interface HabitLogItem {
  uuid: string;
  habit_uuid: string;
  log_date: string; // YYYY-MM-DD
  status: 'done' | 'rest';
  completed_at: string | null;
  updated_at: string;
  synced_at?: string | null;
}

export type PaymentMethodTag = 'upi' | 'cash' | 'card' | 'bank';

export interface TransactionItem {
  uuid: string;
  type: 'income' | 'expense';
  amount_paise: number;
  category: string;
  payment_tag: PaymentMethodTag;
  note?: string;
  is_recurring?: boolean;
  recurrence_rule?: string | null;
  transacted_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at?: string | null;
}

export interface TransactionEncryptedPayload {
  amount_paise: number;
  category: string;
  payment_tag: PaymentMethodTag;
  note?: string;
  is_recurring?: boolean;
  recurrence_rule?: string | null;
}

export interface BudgetItem {
  uuid: string;
  category: string;
  limit_paise: number;
  month_year: string; // YYYY-MM
  alert_80_sent_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at?: string | null;
}

export interface BudgetEncryptedPayload {
  category: string;
  limit_paise: number;
}

export interface SavingsJarItem {
  uuid: string;
  name: string;
  target_paise: number;
  saved_paise: number;
  icon?: string;
  color?: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at?: string | null;
}

export interface SavingsJarEncryptedPayload {
  name: string;
  target_paise: number;
  saved_paise: number;
  icon?: string;
  color?: string;
}

export type SyncEntityType =
  | 'tasks'
  | 'habits'
  | 'habit_logs'
  | 'transactions'
  | 'budgets'
  | 'savings_jars';

export interface SyncQueueItem {
  id?: number;
  uuid: string;
  entity_type: SyncEntityType;
  action: 'upsert' | 'delete';
  created_at: string;
  retry_count: number;
}

export interface EncryptedEnvelope {
  ciphertext: string;
  encryption_iv: string;
}

export type GamificationEventType =
  | 'task_complete'
  | 'habit_done'
  | 'habit_rest'
  | 'expense_log'
  | 'focus_bonus';

export interface GamificationEvent {
  uuid: string;
  event_type: GamificationEventType;
  entity_uuid: string | null;
  coins_awarded?: number;
  xp_awarded?: number;
  boss_damage?: number;
  occurred_at: string;
  synced?: boolean;
}

export interface RpgStats {
  xp: number;
  level: number;
  xp_for_current_level?: number;
  xp_for_next_level?: number;
  coins: number;
  hp: number;
  max_hp: number;
  energy: number;
  max_energy: number;
  is_exhausted: boolean;
  exhausted_recovery_count?: number;
  rep_plus: number;
  current_streak: number;
  longest_streak: number;
  freezes_available: number;
  combo_count: number;
  daily_coins_earned?: number;
  daily_coin_cap?: number;
  boss_shield_until?: string | null;
}

export type SurvivalItemType =
  | 'potion'
  | 'freeze'
  | 'boss_strike'
  | 'boss_shield'
  | 'quest_reroll';

export interface DailyQuest {
  uuid: string;
  quest_date: string;
  quest_type: string;
  title: string;
  target_count: number;
  progress_count: number;
  reward_coins: number;
  reward_xp: number;
  claimed_at: string | null;
}

export interface RewardChest {
  uuid: string;
  source: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  reward_coins: number;
  reward_xp: number;
  unlocked_skin: SkinId | null;
  unlocked_outfit: OutfitId | null;
  opened_at: string | null;
}

export interface BossParticipant {
  handle: string;
  name: string;
  damage_dealt: number;
  active_outfit?: OutfitId;
}

export interface WeeklyBoss {
  uuid: string;
  week_key: string;
  name: string;
  title?: string;
  max_hp: number;
  current_hp: number;
  level: number;
  is_coop: boolean;
  owner_user_id?: number | null;
  defeated_at: string | null;
  participants?: BossParticipant[];
}

export interface BadgeItem {
  slug: string;
  name: string;
  description: string;
  icon: string;
  category: 'streak' | 'rpg' | 'social' | 'money' | 'milestone';
  unlocked_at: string | null;
}

export interface BorrowRequest {
  uuid: string;
  borrower_handle: string;
  borrower_name: string;
  borrower_level: number;
  borrower_outfit?: OutfitId;
  amount_coins: number;
  funded_coins: number;
  reason: string;
  status: 'open' | 'funded' | 'cancelled';
  created_at: string;
}

export interface CoinLoan {
  uuid: string;
  borrow_request_uuid: string;
  borrower_handle: string;
  lender_handle: string;
  direction?: 'borrowed' | 'lent';
  principal_coins: number;
  repaid_coins: number;
  status: 'active' | 'repaid';
  created_at: string;
  repaid_at: string | null;
}

export interface CoinDonation {
  uuid: string;
  donor_handle: string;
  recipient_handle: string;
  amount_coins: number;
  rep_awarded: number;
  note: string | null;
  created_at: string;
}

export interface FeedItem {
  id: string;
  type: string;
  actor: {
    handle: string;
    name: string;
    avatar?: string | null;
    level: number;
    active_outfit?: OutfitId;
  };
  title: string;
  meta?: Record<string, unknown>;
  occurred_at: string;
}

export interface PublicProfile {
  handle: string;
  name: string;
  avatar?: string | null;
  level: number;
  xp: number;
  rep_plus: number;
  current_streak: number;
  longest_streak: number;
  active_outfit: OutfitId;
  active_skin: SkinId;
  is_following?: boolean;
  followers_count?: number;
  following_count?: number;
  badges: BadgeItem[];
  bosses_defeated: number;
}

export interface SmartIntentMatch {
  targetSlug: ModuleSlug;
  stage: number;
  matchedText: string;
  reason: string;
  title: string;
  ctaLabel: string;
}

export type MascotMood =
  | 'happy'
  | 'cheering'
  | 'focus'
  | 'attack'
  | 'exhausted'
  | 'sleeping'
  | 'generous';

export interface CelebrationPayload {
  id: string;
  kind: 'unlock' | 'level_up' | 'chest' | 'boss_victory' | 'badge' | 'streak';
  title: string;
  subtitle: string;
  badgeIcon?: string;
  rewardCoins?: number;
  rewardXp?: number;
  unlockedModule?: ModuleSlug;
  unlockedSkin?: SkinId | null;
  unlockedOutfit?: OutfitId | null;
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface PlanApeBackupFile {
  format: 'planape-e2ee-backup';
  version: 2;
  exported_at: string;
  user_uuid: string;
  handle: string;
  name: string;
  recovery_code: string;
  keys: {
    aes_key_jwk: JsonWebKey;
    ecdsa_public_pem: string;
    ecdsa_public_jwk: JsonWebKey;
    ecdsa_private_jwk: JsonWebKey;
  };
  snapshot?: {
    tasks: TaskItem[];
    habits: HabitItem[];
    habit_logs: HabitLogItem[];
    transactions: TransactionItem[];
    budgets: BudgetItem[];
    savings_jars: SavingsJarItem[];
    settings: UserSettings;
  };
}
