import { useRef, useState, type ChangeEvent } from 'react';
import { KeyRound, Loader2, ShieldAlert, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { parsePlanApeBackupFile } from '@/lib/backupFile';
import { applyDecryptionKeysAndResync } from '@/lib/sync';

interface EncryptedVaultUnlockModalProps {
  open: boolean;
  skippedCount: number;
  handle: string;
  onClose: () => void;
  onUnlocked: () => void;
}

export function EncryptedVaultUnlockModal({
  open,
  skippedCount,
  handle,
  onClose,
  onUnlocked,
}: EncryptedVaultUnlockModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const raw = await file.text();
      const backup = parsePlanApeBackupFile(raw);
      const res = await applyDecryptionKeysAndResync(backup);
      if (res.skippedUndecryptableCount > 0) {
        toast('Imported key, but some items still belong to a different key file.', { icon: '🔐' });
      } else {
        toast.success(`Decrypted & restored your vault for @${handle}!`);
      }
      onUnlocked();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not read .planape backup file.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div
      className="sheet-backdrop z-[110]"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock Encrypted Cloud Vault"
    >
      <div className="sheet-panel space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-text-primary">
                Unlock Your Encrypted Items
              </h2>
              <p className="text-sm text-text-secondary">
                Found {skippedCount} encrypted item(s) on @{handle}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vault unlock"
            className="rounded-xl p-2 text-text-muted hover:bg-bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-sm text-text-primary flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300 mt-0.5" />
          <span>
            Because PlanApe uses zero-knowledge encryption, your tasks, habits, and cashbook entries are locked with the <span className="font-mono font-bold">.planape</span> key from your original device.
          </span>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".planape,.json,application/json,*/*"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="btn-tactile-primary w-full py-3 text-sm"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>{busy ? 'Decrypting...' : 'Import .planape Key File'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="btn-tactile-secondary w-full py-2.5 text-sm"
          >
            Skip for Now (Start Fresh on This Phone)
          </button>
        </div>
      </div>
    </div>
  );
}
