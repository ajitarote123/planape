import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { shareOrDownloadPlanApeBackupFile } from '@/lib/backupFile';
import { buildFullBackupSnapshotForUser, syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';

interface SignOutSheetProps {
  open: boolean;
  mode: 'signout' | 'switch';
  pendingCount: number;
  onClose: () => void;
  onCompleted: (action: 'kept_offline' | 'wiped' | 'switched') => void;
}

export function SignOutSheet({
  open,
  mode,
  pendingCount,
  onClose,
  onCompleted,
}: SignOutSheetProps) {
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const signOut = useAuthStore((s) => s.signOut);

  const [busy, setBusy] = useState<'backup' | 'keep' | 'wipe' | null>(null);
  const [backedUpNow, setBackedUpNow] = useState(false);

  if (!open) return null;

  const handleSaveBackupFirst = async () => {
    if (busy) return;
    setBusy('backup');
    try {
      const backup = await buildFullBackupSnapshotForUser({
        userUuid: user.uuid,
        handle: user.handle,
        name: user.name,
      });
      const result = await shareOrDownloadPlanApeBackupFile(backup);
      if (result !== 'cancelled') {
        setBackedUpNow(true);
        toast.success('Backup .planape key saved!');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not export .planape backup.');
    } finally {
      setBusy(null);
    }
  };

  const handleKeepOfflineSignOut = async () => {
    if (busy) return;
    setBusy('keep');
    try {
      if (isCloudBacked && pendingCount > 0 && navigator.onLine) {
        await syncWithCloud();
      }
      await signOut(false);
      onCompleted('kept_offline');
    } finally {
      setBusy(null);
    }
  };

  const handleWipeAndSignOut = async () => {
    if (busy) return;
    setBusy('wipe');
    try {
      if (isCloudBacked && pendingCount > 0 && navigator.onLine) {
        const res = await syncWithCloud();
        if (res.status !== 'synced') {
          toast.error('Could not sync pending changes before wiping. Connect online or keep offline copy.');
          return;
        }
      }
      await signOut(true);
      onCompleted(mode === 'switch' ? 'switched' : 'wiped');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="sheet-backdrop z-[105]"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'switch' ? 'Switch Account' : 'Sign Out'}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="sheet-panel space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <LogOut className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-text-primary">
                {mode === 'switch' ? 'Switch Account Safely' : 'Sign Out of Cloud Sync'}
              </h2>
              <p className="text-sm text-text-secondary">
                Signed in as <span className="font-mono font-bold">@{user.handle}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={onClose}
            aria-label="Close sign out sheet"
            className="rounded-xl p-2 text-text-muted hover:bg-bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {pendingCount > 0 && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-start gap-2.5">
            <RefreshCw className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300 mt-0.5" />
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              You have {pendingCount} unsynced local change(s). We&apos;ll try to sync them automatically before signing out.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-2.5">
          <div className="flex items-start gap-2 text-sm text-text-primary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <span>
              Your encrypted tasks &amp; money entries need your <span className="font-mono font-bold">.planape</span> key file when signing in on a new device.
            </span>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleSaveBackupFirst()}
            className="btn-tactile-secondary w-full py-2.5 text-sm"
          >
            {busy === 'backup' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>
              {backedUpNow ? 'Backup Saved ✓ (Save Again)' : 'Save / Share .planape Key First'}
            </span>
          </button>
        </div>

        <div className="space-y-2.5">
          {mode === 'signout' && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleKeepOfflineSignOut()}
              className="w-full rounded-2xl border border-border bg-bg-secondary/70 p-3.5 text-left hover:border-accent-primary transition-colors flex items-start gap-3"
            >
              <Smartphone className="h-5 w-5 shrink-0 text-accent-primary mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-text-primary">
                  {busy === 'keep' ? 'Signing out...' : 'Sign Out (Keep Offline Copy)'}
                </p>
                <p className="text-sm text-text-secondary">
                  Best for your own phone. Pauses cloud sync while keeping local data &amp; keys on this device.
                </p>
              </div>
            </button>
          )}

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleWipeAndSignOut()}
            className="w-full rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-left hover:bg-rose-500/15 transition-colors flex items-start gap-3"
          >
            <Trash2 className="h-5 w-5 shrink-0 text-rose-500 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                {busy === 'wipe'
                  ? 'Clearing device...'
                  : mode === 'switch'
                    ? 'Clear This Device & Switch Account'
                    : 'Sign Out & Wipe This Device'}
              </p>
              <p className="text-sm text-text-secondary">
                Removes local tasks, habits, cashbook, unlocked progress &amp; keys from this phone (cloud copy stays safe).
              </p>
            </div>
          </button>
        </div>

        {!backedUpNow && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>Save your .planape key above before wiping if you haven&apos;t saved one yet.</span>
          </p>
        )}
      </div>
    </div>
  );
}
