import { useState } from 'react';
import { Copy, KeyRound, Loader2, LogIn, ShieldCheck, Share2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { copyTextToClipboard } from '@/lib/format';
import { createAndDownloadAnonymousBackup } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';

export function BackupNudgeBanner() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const backupPromptDismissed = useProgressionStore((s) => s.backupPromptDismissed);
  const dismissBackupPrompt = useProgressionStore((s) => s.dismissBackupPrompt);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const pushCelebration = useRpgStore((s) => s.pushCelebration);
  const { onUnlock, onError } = useSoundEffects();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createdRecovery, setCreatedRecovery] = useState<{
    handle: string;
    code: string;
    delivery: string;
  } | null>(null);

  if (!isUnlocked('habits') || isCloudBacked || backupPromptDismissed) {
    return null;
  }

  const handleCreateBackup = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const { session, backup, delivery } = await createAndDownloadAnonymousBackup();
      onUnlock();
      setCreatedRecovery({
        handle: session.user.handle,
        code: backup.recovery_code,
        delivery,
      });
      pushCelebration({
        kind: 'badge',
        title: 'Encrypted Cloud Backup Active!',
        subtitle: `Zero-knowledge sync is live for @${session.user.handle}. Keep your .planape file safe!`,
        badgeIcon: '🔐',
      });
    } catch (err) {
      onError();
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not reach backup server right now. Your data stays safe locally!';
      toast.error(msg);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <>
      <div className="card-tactile relative border-emerald-500/35 bg-emerald-500/10 px-3.5 py-3">
        <button
          type="button"
          onClick={dismissBackupPrompt}
          aria-label="Dismiss backup reminder"
          className="absolute right-2 top-2 rounded-xl p-1.5 text-text-muted hover:bg-bg-card/80 hover:text-text-primary transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pr-7">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-text-primary">Save your progress</p>
              <p className="text-sm text-text-secondary">
                Sync with Google, Apple, or anonymous .planape backup.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="btn-tactile-primary shrink-0 px-3.5 py-2 text-sm"
          >
            Back Up Now
          </button>
        </div>
      </div>

      {sheetOpen && (
        <div
          className="sheet-backdrop z-[105]"
          role="dialog"
          aria-modal="true"
          aria-label="Save Progress Options"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isCreating) setSheetOpen(false);
          }}
        >
          <div className="sheet-panel space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-text-primary">
                Protect Your Progress
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close backup sheet"
                className="rounded-xl p-2 text-text-muted hover:bg-bg-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createdRecovery ? (
              <div className="space-y-3">
                <p className="text-sm text-text-secondary">
                  Cloud sync is live for <span className="font-mono font-bold">@{createdRecovery.handle}</span>. Save this recovery code alongside your `.planape` file:
                </p>
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-bg-secondary px-3.5 py-3">
                  <span className="font-mono text-sm font-extrabold text-text-primary">
                    {createdRecovery.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void copyTextToClipboard(createdRecovery.code).then((ok) =>
                        ok ? toast.success('Recovery code copied!') : null,
                      );
                    }}
                    className="btn-tactile-secondary px-3 py-1.5 text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  className="btn-tactile-primary w-full py-3 text-sm"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <Link
                  to="/login"
                  onClick={() => setSheetOpen(false)}
                  className="btn-tactile-primary w-full py-3 text-sm"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Continue with Google or Apple Email</span>
                </Link>

                <button
                  type="button"
                  disabled={isCreating}
                  onClick={() => void handleCreateBackup()}
                  className="btn-tactile-secondary w-full py-3 text-sm"
                >
                  {isCreating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Share2 className="h-4 w-4" />
                  )}
                  <span>
                    {isCreating
                      ? 'Creating Encrypted Vault...'
                      : 'Anonymous Vault (Save / Share .planape)'}
                  </span>
                </button>

                <p className="flex items-start gap-2 text-sm text-text-muted pt-1">
                  <KeyRound className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Both options use end-to-end encryption. Anonymous Vault requires zero email—just keep your .planape file safe.
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
