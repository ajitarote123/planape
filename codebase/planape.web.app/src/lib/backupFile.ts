import type {
  BudgetItem,
  HabitItem,
  HabitLogItem,
  PlanApeBackupFile,
  SavingsJarItem,
  TaskItem,
  TransactionItem,
  UserSettings,
} from '@/types';
import { ensureLocalKeyBundle, saveKeyBundle, type LocalKeyBundle } from './crypto';

export async function buildPlanApeBackupFile(params: {
  userUuid: string;
  handle: string;
  name: string;
  snapshot?: {
    tasks: TaskItem[];
    habits: HabitItem[];
    habit_logs: HabitLogItem[];
    transactions: TransactionItem[];
    budgets: BudgetItem[];
    savings_jars: SavingsJarItem[];
    settings: UserSettings;
  };
}): Promise<PlanApeBackupFile> {
  const bundle = await ensureLocalKeyBundle(params.userUuid);

  return {
    format: 'planape-e2ee-backup',
    version: 2,
    exported_at: new Date().toISOString(),
    user_uuid: bundle.userUuid,
    handle: params.handle,
    name: params.name,
    recovery_code: bundle.recoveryCode,
    keys: {
      aes_key_jwk: bundle.aesKeyJwk,
      ecdsa_public_pem: bundle.ecdsaPublicPem,
      ecdsa_public_jwk: bundle.ecdsaPublicJwk,
      ecdsa_private_jwk: bundle.ecdsaPrivateJwk,
    },
    snapshot: params.snapshot,
  };
}

export function downloadBlobFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildPlanApeBackupFilename(backup: PlanApeBackupFile): string {
  const safeHandle = (backup.handle || 'guest').replace(/[^a-z0-9-_]/gi, '-');
  const datePart = new Date().toISOString().slice(0, 10);
  return `planape-${safeHandle}-${datePart}.planape`;
}

export function downloadPlanApeBackupFile(backup: PlanApeBackupFile): void {
  downloadBlobFile(
    JSON.stringify(backup, null, 2),
    buildPlanApeBackupFilename(backup),
    'application/json',
  );
}

export async function shareOrDownloadPlanApeBackupFile(
  backup: PlanApeBackupFile,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const json = JSON.stringify(backup, null, 2);
  const filename = buildPlanApeBackupFilename(backup);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File !== 'undefined') {
    try {
      const file = new File([json], filename, { type: 'application/json' });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        await navigator.share({
          title: 'PlanApe Encrypted Backup (.planape)',
          text: `Recovery Code: ${backup.recovery_code}`,
          files: [file],
        });
        return 'shared';
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  downloadBlobFile(json, filename, 'application/json');
  return 'downloaded';
}

export function parsePlanApeBackupFile(rawText: string): PlanApeBackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('This file is not valid JSON. Please pick a valid .planape backup file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid .planape backup structure.');
  }

  const candidate = parsed as Partial<PlanApeBackupFile>;
  if (candidate.format !== 'planape-e2ee-backup' || candidate.version !== 2) {
    throw new Error('Unsupported backup format. Expected a PlanApe V2 .planape file.');
  }

  if (
    !candidate.user_uuid ||
    !candidate.keys?.aes_key_jwk ||
    candidate.keys.aes_key_jwk.kty !== 'oct' ||
    !candidate.keys?.ecdsa_private_jwk ||
    candidate.keys.ecdsa_private_jwk.kty !== 'EC' ||
    typeof candidate.keys?.ecdsa_public_pem !== 'string' ||
    !candidate.keys.ecdsa_public_pem.includes('BEGIN PUBLIC KEY')
  ) {
    throw new Error('This .planape file is missing required encryption or identity keys.');
  }

  return candidate as PlanApeBackupFile;
}

export function applyBackupKeysLocally(backup: PlanApeBackupFile): LocalKeyBundle {
  const bundle: LocalKeyBundle = {
    userUuid: backup.user_uuid,
    recoveryCode: backup.recovery_code || '',
    aesKeyJwk: backup.keys.aes_key_jwk,
    ecdsaPublicPem: backup.keys.ecdsa_public_pem,
    ecdsaPublicJwk: backup.keys.ecdsa_public_jwk,
    ecdsaPrivateJwk: backup.keys.ecdsa_private_jwk,
  };
  saveKeyBundle(bundle);
  return bundle;
}
