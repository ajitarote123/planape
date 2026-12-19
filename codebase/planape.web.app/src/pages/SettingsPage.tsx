import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  ArrowLeftRight,
  Bell,
  Check,
  Cloud,
  Compass,
  Copy,
  Eye,
  EyeOff,
  FileJson,
  Lock,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { EncryptedVaultUnlockModal } from '@/components/auth/EncryptedVaultUnlockModal';
import { SignOutSheet } from '@/components/auth/SignOutSheet';
import { ArchivePanel } from '@/components/common/ArchivePanel';
import { CreditsCard } from '@/components/common/CreditsFooter';
import { PlanApeLogo } from '@/components/common/PlanApeLogo';
import { ShareCard } from '@/components/common/ShareCard';
import { ShareSheet } from '@/components/common/ShareSheet';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { CURRENCY_OPTIONS } from '@/constants/categories';
import { MODULE_MAP, POWER_MODE_NOTICE, POWER_MODE_OPTIONS } from '@/constants/modules';
import { APE_OUTFITS, EARNED_SKINS, getLevelFromXp } from '@/constants/rpg';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useSyncStatus } from '@/hooks/useSync';
import { userApi } from '@/lib/api';
import {
  downloadBlobFile,
  parsePlanApeBackupFile,
  shareOrDownloadPlanApeBackupFile,
} from '@/lib/backupFile';
import { cn } from '@/lib/cn';
import { ensureLocalKeyBundle, getStoredKeyBundle } from '@/lib/crypto';
import { db } from '@/lib/db';
import { requestFcmPushToken, signInWithGoogle } from '@/lib/firebase';
import { copyTextToClipboard } from '@/lib/format';
import {
  buildFullBackupSnapshotForUser,
  createAndDownloadAnonymousBackup,
  linkOrSignInWithFirebaseToken,
  markSettingsDirty,
  restoreFromPlanApeBackup,
  syncModuleUnlock,
  syncWithCloud,
} from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useGuideStore } from '@/store/guideStore';
import { useMoneyStore } from '@/store/moneyStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import type { ColorMode, CurrencyCode, OutfitId, PowerMode, SkinId, UserSettings } from '@/types';

type SettingsTab = 'account' | 'appearance' | 'preferences' | 'data';

const VALID_TABS: SettingsTab[] = ['account', 'appearance', 'preferences', 'data'];

export function SettingsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as SettingsTab | null;
  const activeTab: SettingsTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'account';

  const setActiveTab = (tab: SettingsTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const offlineOwnerUuid = useAuthStore((s) => s.offlineOwnerUuid);
  const patchUser = useAuthStore((s) => s.patchUser);
  const signOut = useAuthStore((s) => s.signOut);

  const openGuide = useGuideStore((s) => s.openGuide);

  const colorMode = useThemeStore((s) => s.colorMode);
  const activeSkin = useThemeStore((s) => s.activeSkin);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const unlockedSkins = useThemeStore((s) => s.unlockedSkins);
  const unlockedOutfits = useThemeStore((s) => s.unlockedOutfits);
  const soundEnabled = useThemeStore((s) => s.soundEnabled);
  const hapticsEnabled = useThemeStore((s) => s.hapticsEnabled);
  const setColorMode = useThemeStore((s) => s.setColorMode);
  const setActiveSkin = useThemeStore((s) => s.setActiveSkin);
  const setActiveOutfit = useThemeStore((s) => s.setActiveOutfit);
  const setSoundEnabled = useThemeStore((s) => s.setSoundEnabled);
  const setHapticsEnabled = useThemeStore((s) => s.setHapticsEnabled);

  const currency = useMoneyStore((s) => s.currency);
  const privacyBlur = useMoneyStore((s) => s.privacyBlur);
  const monthlySpendLimitPaise = useMoneyStore((s) => s.monthlySpendLimitPaise);
  const moneyTier = useMoneyStore((s) => s.moneyTier);
  const setCurrency = useMoneyStore((s) => s.setCurrency);
  const setPrivacyBlur = useMoneyStore((s) => s.setPrivacyBlur);

  const powerMode = useProgressionStore((s) => s.powerMode);
  const todayPowerUp = useProgressionStore((s) => s.todayPowerUp);
  const powerUpHidden = useProgressionStore((s) => s.powerUpHidden);
  const setPowerMode = useProgressionStore((s) => s.setPowerMode);
  const setPowerUpHidden = useProgressionStore((s) => s.setPowerUpHidden);

  const level = useRpgStore((s) => s.level);
  const pushCelebration = useRpgStore((s) => s.pushCelebration);

  const pushPermission = useNotificationStore((s) => s.pushPermission);
  const fcmRegistered = useNotificationStore((s) => s.fcmRegistered);
  const setPushPermission = useNotificationStore((s) => s.setPushPermission);
  const setFcmRegistered = useNotificationStore((s) => s.setFcmRegistered);

  const { isSyncing, pendingCount, syncNow } = useSyncStatus();
  const { canInstall, isInstalled, isIosSafari, isInApp, swRegistered, needRefresh, promptInstall, applyUpdate } =
    usePwaInstall();
  const { onUnlock, onCoinEarn, onError } = useSoundEffects();

  const [recoveryCode, setRecoveryCode] = useState<string>(
    () => getStoredKeyBundle()?.recoveryCode ?? '',
  );
  const [showRecoveryCode, setShowRecoveryCode] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(false);
  const [signOutMode, setSignOutMode] = useState<'signout' | 'switch' | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [vaultUnlock, setVaultUnlock] = useState<{
    open: boolean;
    skippedCount: number;
    handle: string;
  }>({ open: false, skippedCount: 0, handle: '' });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void ensureLocalKeyBundle(user.uuid).then((b) => setRecoveryCode(b.recoveryCode));
  }, [user.uuid]);

  useEffect(() => {
    if (location.hash === '#credits') {
      const el = document.getElementById('credits');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const buildCurrentSettingsSnapshot = (): UserSettings => ({
    color_mode: colorMode,
    active_skin: activeSkin,
    active_outfit: activeOutfit,
    sound_enabled: soundEnabled,
    haptics_enabled: hapticsEnabled,
    privacy_blur: privacyBlur,
    currency,
    monthly_spend_limit_paise: monthlySpendLimitPaise,
    money_tier: moneyTier,
    today_power_up: todayPowerUp,
    power_up_hidden: powerUpHidden,
    notifications_enabled: fcmRegistered,
    unlocked_skins: unlockedSkins,
    unlocked_outfits: unlockedOutfits,
  });

  const pushSettingsToBackend = (partial: Partial<UserSettings> & { power_mode?: PowerMode }) => {
    if (!isCloudBacked) {
      markSettingsDirty();
      return;
    }
    void userApi.updateProfile(partial).catch(() => {
      markSettingsDirty();
    });
  };

  const handleManualSync = async () => {
    const res = await syncNow(false);
    if (res.status === 'synced') {
      if (res.skippedUndecryptableCount && res.skippedUndecryptableCount > 0) {
        setVaultUnlock({
          open: true,
          skippedCount: res.skippedUndecryptableCount,
          handle: user.handle,
        });
      } else {
        toast.success('Encrypted cloud sync complete!');
      }
    } else if (res.status === 'offline') {
      toast('You are offline — changes queued safely for sync.');
    } else if (res.status === 'error') {
      onError();
      toast.error(res.error || 'Sync failed.');
    }
  };

  const handleCreateAnonBackup = async () => {
    if (busyKey) return;
    setBusyKey('anon-backup');
    try {
      const { session, backup } = await createAndDownloadAnonymousBackup(user.name);
      setRecoveryCode(backup.recovery_code);
      onUnlock();
      toast.success(`Cloud backup active as @${session.user.handle}!`);
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not create anonymous cloud backup.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDownloadBackupFile = async () => {
    setBusyKey('download-file');
    try {
      const backup = await buildFullBackupSnapshotForUser({
        userUuid: user.uuid,
        handle: user.handle,
        name: user.name,
      });
      setRecoveryCode(backup.recovery_code);
      const delivery = await shareOrDownloadPlanApeBackupFile(backup);
      if (delivery !== 'cancelled') {
        onCoinEarn();
        toast.success('Saved .planape Identity & E2EE Backup File!');
      }
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not generate .planape backup file.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleImportBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyKey('import-file');
    try {
      const rawText = await file.text();
      const backup = parsePlanApeBackupFile(rawText);
      const res = await restoreFromPlanApeBackup(backup);
      setRecoveryCode(backup.recovery_code || '');
      onUnlock();
      toast.success(
        res.cloudRestored
          ? `Restored @${res.handle} & synced encrypted cloud vault!`
          : `Restored local keys & snapshot for @${res.handle}!`,
      );
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Invalid .planape backup file.');
    } finally {
      setBusyKey(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleGoogleLink = async () => {
    setBusyKey('google-link');
    try {
      const authRes = await signInWithGoogle();
      if (authRes.redirected || !authRes.idToken) {
        return;
      }
      const res = await linkOrSignInWithFirebaseToken(authRes.idToken);
      onUnlock();
      toast.success(
        res.linked_anonymous
          ? `Linked @${res.user.handle} to Google!`
          : `Signed in as @${res.user.handle}`,
      );
      const skipped = res.syncResult?.skippedUndecryptableCount ?? 0;
      if (skipped > 0) {
        setVaultUnlock({ open: true, skippedCount: skipped, handle: res.user.handle });
      }
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportJson = async () => {
    setBusyKey('export-json');
    try {
      let payload: Record<string, unknown>;
      if (isCloudBacked) {
        const [serverExport, tasks, habits, transactions, budgets, savingsJars] = await Promise.all([
          userApi.exportData().catch(() => ({})),
          db.tasks.toArray(),
          db.habits.toArray(),
          db.transactions.toArray(),
          db.budgets.toArray(),
          db.savings_jars.toArray(),
        ]);
        payload = {
          ...serverExport,
          decrypted_local_snapshot: { tasks, habits, transactions, budgets, savings_jars: savingsJars },
        };
      } else {
        const [tasks, habits, habitLogs, transactions, budgets, savingsJars] = await Promise.all([
          db.tasks.toArray(),
          db.habits.toArray(),
          db.habit_logs.toArray(),
          db.transactions.toArray(),
          db.budgets.toArray(),
          db.savings_jars.toArray(),
        ]);
        payload = {
          exported_at: new Date().toISOString(),
          user,
          settings: buildCurrentSettingsSnapshot(),
          tasks,
          habits,
          habit_logs: habitLogs,
          transactions,
          budgets,
          savings_jars: savingsJars,
        };
      }

      downloadBlobFile(
        JSON.stringify(payload, null, 2),
        `planape-export-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json',
      );
      toast.success('Full JSON data export downloaded!');
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'JSON export failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteAccount = async () => {
    setBusyKey('delete-account');
    try {
      if (isCloudBacked) {
        await userApi.deleteAccount();
      }
      await signOut(true, true);
      toast.success('Account and local data deleted cleanly.');
      navigate('/', { replace: true });
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setBusyKey(null);
      setDeleteConfirmStep(false);
    }
  };

  const handleSelectPowerMode = (mode: PowerMode) => {
    if (mode === powerMode) return;
    const newlyUnlocked = setPowerMode(mode, level);
    patchUser({ power_mode: mode });
    pushSettingsToBackend({ power_mode: mode });

    if (mode === 'direct') {
      if (isCloudBacked) {
        void syncModuleUnlock({ unlock_all: true, unlocked_via: 'direct' });
      }
      onUnlock();
      toast.success('Direct Unlock enabled — all modules opened immediately.');
      return;
    }

    if (mode === 'expedited') {
      if (newlyUnlocked.length > 0) {
        onUnlock();
        for (const slug of newlyUnlocked) {
          const def = MODULE_MAP[slug];
          pushCelebration({
            kind: 'unlock',
            title: `${def.title} Unlocked!`,
            subtitle: def.description,
            unlockedModule: slug,
            rewardCoins: def.rewardCoins,
            rewardXp: def.rewardXp,
          });
          if (isCloudBacked) {
            void syncModuleUnlock({ slug, unlocked_via: 'expedited' });
          } else if (def.rewardCoins > 0 || def.rewardXp > 0) {
            const cur = useRpgStore.getState();
            const nextXp = cur.xp + def.rewardXp;
            useRpgStore.getState().hydrateRpgStats({
              coins: cur.coins + def.rewardCoins,
              xp: nextXp,
              level: getLevelFromXp(nextXp),
            });
          }
        }
      } else {
        toast.success('Expedited Unlock enabled — remaining thresholds halved!');
      }
      return;
    }

    toast.success('Natural Journey mode active!');
  };

  const handleColorMode = (mode: ColorMode) => {
    setColorMode(mode);
    pushSettingsToBackend({ color_mode: mode });
  };

  const handleEquipSkin = async (skinId: SkinId) => {
    const prevSkin = activeSkin;
    setActiveSkin(skinId);
    if (isCloudBacked) {
      try {
        await userApi.updateProfile({ active_skin: skinId });
      } catch {
        await syncWithCloud();
        try {
          await userApi.updateProfile({ active_skin: skinId });
        } catch (err) {
          setActiveSkin(prevSkin);
          toast.error(err instanceof Error ? err.message : 'Could not equip skin.');
        }
      }
    }
  };

  const handleEquipOutfit = async (outfitId: OutfitId) => {
    const prevOutfit = activeOutfit;
    setActiveOutfit(outfitId);
    if (isCloudBacked) {
      try {
        await userApi.updateProfile({ active_outfit: outfitId });
      } catch {
        await syncWithCloud();
        try {
          await userApi.updateProfile({ active_outfit: outfitId });
        } catch (err) {
          setActiveOutfit(prevOutfit);
          toast.error(err instanceof Error ? err.message : 'Could not equip outfit.');
        }
      }
    }
  };

  const handleEnablePush = async () => {
    setBusyKey('push');
    try {
      const fcmToken = await requestFcmPushToken();
      if (typeof Notification !== 'undefined') {
        setPushPermission(Notification.permission);
      }
      if (!fcmToken) {
        toast.error(
          'Push permission was declined or VAPID key is not configured in this browser.',
        );
        return;
      }
      if (isCloudBacked) {
        await userApi.registerFcmToken(fcmToken, 'web');
        pushSettingsToBackend({ notifications_enabled: true });
      }
      setFcmRegistered(true);
      toast.success('Push reminders enabled!');
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not enable push notifications.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCopyRecovery = async () => {
    if (!recoveryCode) return;
    const ok = await copyTextToClipboard(recoveryCode);
    if (ok) {
      toast.success('Recovery code copied!');
    } else {
      toast.error('Copy failed');
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof ShieldCheck }> = [
    { id: 'account', label: 'Account', icon: ShieldCheck },
    { id: 'appearance', label: 'Theme', icon: Palette },
    { id: 'preferences', label: 'Controls', icon: SlidersHorizontal },
    { id: 'data', label: 'Archive & Data', icon: ArchiveRestore },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Settings</h1>
          <p className="text-sm font-semibold text-text-secondary">
            Quick tabs for Account, Theme, Controls, and Archive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="btn-tactile-primary px-3.5 py-2 text-xs"
          >
            <Share2 className="h-4 w-4" />
            <span>Share</span>
          </button>

          <button
            type="button"
            onClick={() => openGuide(0)}
            className="btn-tactile-secondary px-3.5 py-2 text-xs"
          >
            <Compass className="h-4 w-4 text-accent-primary" />
            <span>Open User Guide</span>
          </button>
        </div>
      </div>

      {/* Mobile-First 4-Tab Bar (Zero Endless Scrolling) */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-2xl border border-border bg-bg-secondary p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-all',
                active
                  ? 'bg-bg-card text-accent-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ACCOUNT & SYNC */}
      {activeTab === 'account' && (
        <div className="space-y-4">
        <section className="card-tactile p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-text-primary">
                  Encrypted Backup &amp; Identity
                </h2>
                <p className="text-sm text-text-secondary">
                  {isCloudBacked
                    ? `Synced (${user.auth_source === 'anonymous' ? 'Anonymous ECDSA' : user.auth_source.replace('_', ' ')}) as @${user.handle}${user.email ? ` · ${user.email}` : ''}`
                    : offlineOwnerUuid
                      ? `Sync paused for @${user.handle} (offline copy kept on this device).`
                      : 'Running offline as a Local Guest on this device.'}
                </p>
              </div>
            </div>

            {isCloudBacked && (
              <button
                type="button"
                onClick={() => void handleManualSync()}
                disabled={isSyncing}
                className="btn-tactile-secondary px-3.5 py-2 text-xs"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
                <span>{isSyncing ? 'Syncing...' : `Sync (${pendingCount} queued)`}</span>
              </button>
            )}
          </div>

          {recoveryCode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-bg-secondary/60 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                  Local Recovery Code
                </p>
                <p className="font-mono text-sm font-extrabold text-text-primary">
                  {showRecoveryCode ? recoveryCode : '••••-••••-••••-••••'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowRecoveryCode((s) => !s)}
                  aria-label="Toggle recovery code"
                  className="rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-xs font-bold text-text-secondary"
                >
                  {showRecoveryCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyRecovery()}
                  aria-label="Copy recovery code"
                  className="rounded-xl border border-border bg-bg-card px-2.5 py-1.5 text-xs font-bold text-text-secondary"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {!isCloudBacked && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => void handleCreateAnonBackup()}
                className="btn-tactile-primary text-sm"
              >
                <Cloud className="h-4 w-4" />
                <span>
                  {busyKey === 'anon-backup'
                    ? 'Creating...'
                    : 'Create Anonymous Cloud Backup'}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleDownloadBackupFile()}
              className={cn(
                'text-sm',
                isCloudBacked ? 'btn-tactile-primary' : 'btn-tactile-secondary',
              )}
            >
              <Share2 className="h-4 w-4" />
              <span>Save / Share .planape File</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".planape,.json,application/json,*/*"
              onChange={(e) => void handleImportBackupFile(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => fileInputRef.current?.click()}
              className="btn-tactile-secondary text-sm"
            >
              <Upload className="h-4 w-4" />
              <span>
                {busyKey === 'import-file' ? 'Restoring...' : 'Restore .planape Backup'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {(!isCloudBacked || user.auth_source === 'anonymous') && (
                <>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void handleGoogleLink()}
                    className="btn-tactile-secondary px-3.5 py-2 text-xs"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>{isCloudBacked ? 'Link Google Account' : 'Sign In with Google'}</span>
                  </button>
                  <Link to="/login" className="btn-tactile-secondary px-3.5 py-2 text-xs">
                    <span>Apple Email / Login Page</span>
                  </Link>
                </>
              )}

              {(isCloudBacked || offlineOwnerUuid) && (
                <button
                  type="button"
                  onClick={() => setSignOutMode('switch')}
                  className="btn-tactile-secondary px-3.5 py-2 text-xs"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Switch Account</span>
                </button>
              )}

              {isCloudBacked && (
                <button
                  type="button"
                  onClick={() => setSignOutMode('signout')}
                  className="btn-tactile-secondary px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </section>

        <ShareCard />
        </div>
      )}

      {/* TAB 2: APPEARANCE & SENSORY */}
      {activeTab === 'appearance' && (
        <section className="card-tactile p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
                <Palette className="h-4 w-4 text-accent-primary" />
                <span>Theme, Earned Skins &amp; Wearables</span>
              </h2>
              <p className="text-sm text-text-secondary">
                Switch light/dark mode or equip cosmetics — your live icon &amp; logo update with your equipped wearable!
              </p>
            </div>
            <PlanApeLogo
              mood="happy"
              outfit={activeOutfit}
              skin={activeSkin}
              size="sm"
              subtitle="Live Icon"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = colorMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleColorMode(item.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2 text-sm font-extrabold transition-all',
                    active
                      ? 'border-accent-primary bg-accent-primary text-white'
                      : 'border-border bg-bg-secondary/60 text-text-secondary hover:text-text-primary',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Earned Theme Skins
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EARNED_SKINS.map((skin) => {
                const unlocked = unlockedSkins.includes(skin.id);
                const active = activeSkin === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => void handleEquipSkin(skin.id)}
                    className={cn(
                      'rounded-2xl border p-3 text-left transition-all',
                      active
                        ? 'border-accent-primary bg-accent-primary/10'
                        : unlocked
                          ? 'border-border bg-bg-secondary/50 hover:border-accent-primary/60'
                          : 'border-border bg-bg-secondary/20 opacity-60 cursor-not-allowed',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex -space-x-1">
                        {skin.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="h-3.5 w-3.5 rounded-full border border-white/80"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {active ? (
                        <Check className="h-3.5 w-3.5 text-accent-primary" />
                      ) : !unlocked ? (
                        <Lock className="h-3.5 w-3.5 text-text-muted" />
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-xs font-extrabold text-text-primary">{skin.name}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-text-muted">
                      {unlocked ? (active ? 'Equipped' : 'Tap to equip') : skin.unlockCondition}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Earned PlanApe Outfits
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {APE_OUTFITS.map((outfit) => {
                const unlocked = unlockedOutfits.includes(outfit.id);
                const active = activeOutfit === outfit.id;
                return (
                  <button
                    key={outfit.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => void handleEquipOutfit(outfit.id)}
                    className={cn(
                      'flex flex-col items-center rounded-2xl border p-2.5 text-center transition-all',
                      active
                        ? 'border-accent-primary bg-accent-primary/10'
                        : unlocked
                          ? 'border-border bg-bg-secondary/50 hover:border-accent-primary/60'
                          : 'border-border bg-bg-secondary/20 opacity-60 cursor-not-allowed',
                    )}
                  >
                    <PlanApeMascot
                      mood={unlocked ? 'happy' : 'sleeping'}
                      outfit={outfit.id}
                      size="xs"
                    />
                    <p className="mt-1.5 text-xs font-extrabold text-text-primary">
                      {outfit.name}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-text-muted">
                      {unlocked ? (active ? 'Equipped' : 'Wear') : outfit.unlockCondition}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-border border-t border-border pt-2">
            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-text-primary">Tactile Sound Effects</p>
                <p className="text-sm text-text-muted">
                  Synthesized chimes &amp; combo pops.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  pushSettingsToBackend({ sound_enabled: next });
                }}
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors',
                  soundEnabled ? 'border-emerald-500 bg-emerald-500' : 'border-border bg-bg-secondary',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    soundEnabled ? 'translate-x-6' : 'translate-x-1',
                  )}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3">
              <div>
                <p className="text-sm font-bold text-text-primary">Haptic Vibration</p>
                <p className="text-sm text-text-muted">Subtle mobile buzz on check-offs.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hapticsEnabled}
                onClick={() => {
                  const next = !hapticsEnabled;
                  setHapticsEnabled(next);
                  pushSettingsToBackend({ haptics_enabled: next });
                }}
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors',
                  hapticsEnabled ? 'border-emerald-500 bg-emerald-500' : 'border-border bg-bg-secondary',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    hapticsEnabled ? 'translate-x-6' : 'translate-x-1',
                  )}
                />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: CONTROLS, POWER MODE, MONEY & NOTIFICATIONS */}
      {activeTab === 'preferences' && (
        <div className="space-y-4">
          <section className="card-tactile p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500" />
                  <span>Power Mode (Unlock Pace)</span>
                </h2>
                <p className="text-sm text-text-secondary">
                  Prefer all features open immediately? Choose your unlock pace below.
                </p>
              </div>
              <span className="pill-stat font-mono text-xs capitalize">{powerMode}</span>
            </div>

            <div className="rounded-2xl border border-amber-500/45 bg-amber-500/10 p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <p className="text-sm font-extrabold text-amber-900 dark:text-amber-200">
                {POWER_MODE_NOTICE}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {POWER_MODE_OPTIONS.map((opt) => {
                const active = powerMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => handleSelectPowerMode(opt.mode)}
                    className={cn(
                      'flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all',
                      active
                        ? 'border-accent-primary bg-accent-primary/10 shadow-sm'
                        : 'border-border bg-bg-secondary/40 hover:border-accent-primary/50',
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-extrabold text-text-primary">{opt.title}</span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-extrabold',
                            active
                              ? 'bg-accent-primary text-white'
                              : 'bg-bg-card text-text-muted',
                          )}
                        >
                          {active ? 'Active' : opt.badge}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-text-secondary">{opt.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card-tactile p-4 sm:p-5 divide-y divide-border">
            <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
              <div>
                <p className="text-sm font-bold text-text-primary">Cashbook Currency</p>
                <p className="text-sm text-text-muted">Stored with exact paise/cents precision.</p>
              </div>
              <select
                value={currency}
                onChange={(e) => {
                  const next = e.target.value as CurrencyCode;
                  setCurrency(next);
                  pushSettingsToBackend({ currency: next });
                }}
                aria-label="Currency"
                className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm font-extrabold text-text-primary"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-text-primary">Money Privacy Blur</p>
                <p className="text-sm text-text-muted">
                  Mask ₹ amounts in public; tap any figure to peek.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={privacyBlur}
                onClick={() => {
                  const next = !privacyBlur;
                  setPrivacyBlur(next);
                  pushSettingsToBackend({ privacy_blur: next });
                }}
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors',
                  privacyBlur ? 'border-emerald-500 bg-emerald-500' : 'border-border bg-bg-secondary',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    privacyBlur ? 'translate-x-6' : 'translate-x-1',
                  )}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-text-primary">
                  Floating Power-Up Button on Today
                </p>
                <p className="text-sm text-text-muted">
                  Top 3 Focus, priority pills, subtasks &amp; drag-reorder.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!powerUpHidden}
                onClick={() => {
                  const nextHidden = !powerUpHidden;
                  setPowerUpHidden(nextHidden);
                  pushSettingsToBackend({ power_up_hidden: nextHidden });
                }}
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors',
                  !powerUpHidden ? 'border-emerald-500 bg-emerald-500' : 'border-border bg-bg-secondary',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    !powerUpHidden ? 'translate-x-6' : 'translate-x-1',
                  )}
                />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
              <div>
                <p className="text-sm font-bold text-text-primary flex items-center gap-1.5">
                  <Bell className="h-4 w-4 text-accent-primary" />
                  <span>Push Reminders (FCM)</span>
                </p>
                <p className="text-sm text-text-muted">
                  {fcmRegistered || pushPermission === 'granted'
                    ? 'Browser push reminders are active.'
                    : 'Opt in for task alerts & 80% budget nudges.'}
                </p>
              </div>
              <button
                type="button"
                disabled={busyKey === 'push'}
                onClick={() => void handleEnablePush()}
                className={cn(
                  'text-xs px-3.5 py-2',
                  fcmRegistered || pushPermission === 'granted'
                    ? 'btn-tactile-secondary'
                    : 'btn-tactile-primary',
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {busyKey === 'push'
                    ? 'Enabling...'
                    : fcmRegistered || pushPermission === 'granted'
                      ? 'Refresh Push Token'
                      : 'Enable Push Alerts'}
                </span>
              </button>
            </div>
          </section>

          <section className="card-tactile p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-primary/15 text-accent-primary">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-extrabold text-text-primary">Install PlanApe App (PWA)</p>
                    {isInstalled ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                        Installed ✓
                      </span>
                    ) : swRegistered ? (
                      <span className="rounded-full bg-bg-secondary px-2 py-0.5 text-[11px] font-bold text-text-muted">
                        Offline Ready
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-text-secondary mt-0.5">
                    {isInstalled
                      ? 'PlanApe is running as an installed app with offline support.'
                      : canInstall
                        ? 'Install as a fast offline app on your home screen or desktop.'
                        : isIosSafari
                          ? 'In Safari tap Share ⬆️ → “Add to Home Screen” for instant offline access.'
                          : isInApp
                            ? 'In-app browsers block PWA installation. Open PlanApe in Chrome, Edge, or Safari.'
                            : 'Use your browser’s address-bar Install icon or menu (⋮ / ⋯) → “Install PlanApe” / “Add to Home Screen”.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {needRefresh && (
                  <button
                    type="button"
                    onClick={() => void applyUpdate()}
                    className="btn-tactile-secondary px-3.5 py-2 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Update App</span>
                  </button>
                )}

                {canInstall && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => {
                      void promptInstall().then((accepted) => {
                        if (accepted) toast.success('PlanApe installed!');
                      });
                    }}
                    className="btn-tactile-primary px-4 py-2 text-sm"
                  >
                    <span>Install App</span>
                  </button>
                )}

                {isInApp && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => {
                      void copyTextToClipboard(window.location.href).then((ok) =>
                        ok ? toast.success('Link copied! Open in Chrome or Safari.') : null,
                      );
                    }}
                    className="btn-tactile-secondary px-3.5 py-2 text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Link</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: ARCHIVE, EXPORT & DANGER ZONE */}
      {activeTab === 'data' && (
        <div className="space-y-4">
          <ArchivePanel />

          <section className="card-tactile p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-text-primary">Export &amp; Privacy</h2>
                <p className="text-sm text-text-secondary">
                  Download a readable JSON copy of your local &amp; synced data anytime.
                </p>
              </div>

              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => void handleExportJson()}
                className="btn-tactile-secondary px-4 py-2 text-sm"
              >
                <FileJson className="h-4 w-4" />
                <span>Export JSON</span>
              </button>
            </div>

            <div className="border-t border-border pt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-4 text-sm font-bold text-text-muted">
                <Link to="/privacy" className="hover:text-text-primary">
                  Privacy Policy
                </Link>
                <span>·</span>
                <Link to="/terms" className="hover:text-text-primary">
                  Terms of Service
                </Link>
              </div>

              {!deleteConfirmStep ? (
                <button
                  type="button"
                  onClick={() => setDeleteConfirmStep(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-extrabold text-rose-600 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Account</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-rose-600">Erase everything?</span>
                  <button
                    type="button"
                    disabled={busyKey === 'delete-account'}
                    onClick={() => void handleDeleteAccount()}
                    className="btn-tactile-danger px-3.5 py-2 text-xs"
                  >
                    Yes, Delete All
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmStep(false)}
                    className="btn-tactile-secondary px-3.5 py-2 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <CreditsCard />

      <SignOutSheet
        open={signOutMode !== null}
        mode={signOutMode ?? 'signout'}
        pendingCount={pendingCount}
        onClose={() => setSignOutMode(null)}
        onCompleted={(action) => {
          setSignOutMode(null);
          if (action === 'kept_offline') {
            toast.success('Signed out (offline copy kept on this phone)');
            navigate('/', { replace: true });
          } else if (action === 'wiped') {
            toast.success('Signed out & device cleared safely');
            navigate('/login', { replace: true });
          } else {
            toast.success('Ready to sign into another account');
            navigate('/login', { replace: true });
          }
        }}
      />

      <EncryptedVaultUnlockModal
        open={vaultUnlock.open}
        skippedCount={vaultUnlock.skippedCount}
        handle={vaultUnlock.handle}
        onClose={() => setVaultUnlock({ open: false, skippedCount: 0, handle: '' })}
        onUnlocked={() => setVaultUnlock({ open: false, skippedCount: 0, handle: '' })}
      />

      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}
