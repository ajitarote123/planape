import { copyTextToClipboard } from '@/lib/format';

const INVITER_STORAGE_KEY = 'planape-referred-by-v1';
const HANDLE_REGEX = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

export const CREDIT_PARTNERS = {
  leadFirm: {
    name: 'Mandal Softwares',
    shortCode: 'MS',
    domain: 'mandalsoft.in',
    url: 'https://mandalsoft.in',
    role: 'Development Software Firm',
  },
  associateStudio: {
    name: 'Etora Web Studio',
    shortCode: 'EW',
    domain: 'etora.site',
    url: 'https://etora.site',
    role: 'Frontend Design & Development',
  },
} as const;

export function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://planape.web.app';
}

export function sanitizeHandle(raw?: string | null): string {
  const clean = (raw ?? '').trim().toLowerCase().replace(/^@+/, '');
  return HANDLE_REGEX.test(clean) ? clean : '';
}

export function buildShareUrl(handle?: string | null, isCloudBacked = false): string {
  const origin = getAppOrigin();
  const clean = isCloudBacked ? sanitizeHandle(handle) : '';
  return clean ? `${origin}/?ref=${encodeURIComponent(clean)}` : `${origin}/`;
}

export function buildProfileUrl(handle?: string | null): string {
  const origin = getAppOrigin();
  const clean = sanitizeHandle(handle) || 'local-ape';
  return `${origin}/@${clean}`;
}

export function buildShareMessage(options: {
  handle?: string | null;
  isCloudBacked?: boolean;
  userName?: string | null;
  customNote?: string;
}): string {
  const url = buildShareUrl(options.handle, options.isCloudBacked);
  const clean = options.isCloudBacked ? sanitizeHandle(options.handle) : '';
  const senderLabel = clean
    ? `@${clean}`
    : options.userName && options.userName !== 'Friend'
      ? options.userName
      : null;

  const intro = senderLabel
    ? `${senderLabel} is using PlanApe 🦍 — plan tasks in 5 seconds, build habits, battle weekly bosses & track ₹ cashbook privately (offline-first & E2EE).`
    : 'PlanApe 🦍 — start in 5 seconds with one simple list, unlock habits, RPG boss battles & a private ₹ cashbook (offline-first & E2EE).';

  const note = options.customNote?.trim();
  return note ? `${intro}\n"${note}"\n${url}` : `${intro}\n${url}`;
}

export function canShareFiles(files: File[]): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

export async function shareContent(payload: {
  title: string;
  text: string;
  url?: string;
  imageFile?: File | null;
}): Promise<'shared_with_image' | 'shared' | 'copied' | 'failed'> {
  const fullText =
    payload.url && !payload.text.includes(payload.url)
      ? `${payload.text}\n${payload.url}`
      : payload.text;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    if (payload.imageFile && canShareFiles([payload.imageFile])) {
      try {
        await navigator.share({
          title: payload.title,
          text: fullText,
          files: [payload.imageFile],
        });
        return 'shared_with_image';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'shared_with_image';
        }
        // Fall through to standard link/text share if file sharing fails on this target
      }
    }

    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        ...(payload.url ? { url: payload.url } : {}),
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
      // Fall through to clipboard copy
    }
  }

  const ok = await copyTextToClipboard(fullText);
  return ok ? 'copied' : 'failed';
}

export function downloadShareImage(blob: Blob, filename = 'planape-share.png'): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function canCopyImageToClipboard(): boolean {
  return (
    typeof ClipboardItem !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.write === 'function'
  );
}

export async function copyImageToClipboard(blob: Blob): Promise<boolean> {
  if (!canCopyImageToClipboard()) return false;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function shareToInstagram(payload: {
  title: string;
  text: string;
  imageFile?: File | null;
  imageBlob?: Blob | null;
}): Promise<'native_sheet' | 'downloaded'> {
  void copyTextToClipboard(payload.text);

  if (payload.imageFile && canShareFiles([payload.imageFile])) {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        files: [payload.imageFile],
      });
      return 'native_sheet';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'native_sheet';
      }
    }
  }

  if (payload.imageBlob) {
    downloadShareImage(payload.imageBlob, 'planape-instagram-card.png');
  }
  if (typeof window !== 'undefined') {
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
  }
  return 'downloaded';
}

export function getWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function getTelegramShareUrl(url: string, text: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

export function getXShareUrl(url: string, text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

export function getStoredReferrer(): string | null {
  try {
    const raw = localStorage.getItem(INVITER_STORAGE_KEY);
    const clean = sanitizeHandle(raw);
    return clean || null;
  } catch {
    return null;
  }
}

export function clearStoredReferrer(): void {
  try {
    localStorage.removeItem(INVITER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function captureReferralFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const refParam = url.searchParams.get('ref');
    if (!refParam) return null;

    const clean = sanitizeHandle(refParam);
    url.searchParams.delete('ref');
    const cleanedSearch = url.searchParams.toString();
    const nextRelative = `${url.pathname}${cleanedSearch ? `?${cleanedSearch}` : ''}${url.hash}`;
    window.history.replaceState({}, '', nextRelative);

    if (!clean) return null;
    localStorage.setItem(INVITER_STORAGE_KEY, clean);
    return clean;
  } catch {
    return null;
  }
}
