import { useState } from 'react';
import { Download, Loader2, ShieldCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSoundEffects } from '@/hooks/useSoundEffects';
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

  const [isCreating, setIsCreating] = useState(false);

  // Show once Stage 1 (Habits) unlocks while the user is still a local-only guest
  if (!isUnlocked('habits') || isCloudBacked || backupPromptDismissed) {
    return null;
  }

  const handleCreateBackup = async () => {
    if (isCreating) return;
    setIsCreating(true);

    try {
      const { session } = await createAndDownloadAnonymousBackup();
      onUnlock();
      pushCelebration({
        kind: 'badge',
        title: 'Encrypted Cloud Backup Active!',
        subtitle: `Zero-knowledge sync is live for @${session.user.handle}. Keep your downloaded .planape file safe!`,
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
    <div className="card-tactile relative overflow-hidden border-emerald-500/30 bg-emerald-500/10 p-4">
      <button
        type="button"
        onClick={dismissBackupPrompt}
        aria-label="Dismiss backup reminder"
        className="absolute right-2.5 top-2.5 rounded-xl p-1.5 text-text-muted hover:bg-bg-card/80 hover:text-text-primary transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pr-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-text-primary">
              Protect your progress — no email needed
            </h3>
            <p className="mt-0.5 text-xs text-text-secondary">
              End-to-end encrypted cloud sync + downloadable <span className="font-mono font-semibold">.planape</span> keypair backup.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCreateBackup}
          disabled={isCreating}
          className="btn-tactile-primary shrink-0 px-3.5 py-2 text-xs"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Encrypting & Syncing...</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              <span>Create Anonymous Encrypted Cloud Backup</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
