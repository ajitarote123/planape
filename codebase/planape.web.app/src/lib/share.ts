import { copyTextToClipboard } from '@/lib/format';

const REFERRER_STORAGE_KEY = 'planape-referred-by-v1';
const HANDLE_REGEX = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

export const CREDIT_PARTNERS = {
  leadFirm: {
    name: 'Mandal Softwares',
    url: 'https://mandalsoft.in',
    role: 'Development Software Firm',
  },
  associateStudio: {
    name: 'Etora Web Studio',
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

export function buildReferralUrl(handle?: string | null, isCloudBacked = false): string {
  const origin = getAppOrigin();
  const clean = isCloudBacked ? sanitizeHandle(handle) : '';
  return clean ? `${origin}/?ref=${encodeURIComponent(clean)}` : `${origin}/`;
}

export function buildProfileUrl(handle?: string | null): string {
  const origin = getAppOrigin();
  const clean = sanitizeHandle(handle) || 'local-ape';
  return `${origin}/@${clean}`;
}

export function buildReferralInviteText(options: {
  handle?: string | null;
  isCloudBacked?: boolean;
  userName?: string | null;
  customNote?: string;
}): string {
  const url = buildReferralUrl(options.handle, options.isCloudBacked);
  const clean = options.isCloudBacked ? sanitizeHandle(options.handle) : '';
  const senderLabel = clean
    ? `@${clean}`
    : options.userName && options.userName !== 'Friend'
      ? options.userName
      : null;

  const intro = senderLabel
    ? `${senderLabel} invited you to try PlanApe 🦍 — plan tasks, build habits, battle weekly bosses & track ₹ cashbook privately (offline-first & end-to-end encrypted).`
    : 'Try PlanApe 🦍 — start in 5 seconds with a clean checklist, then unlock habits, RPG boss battles & a private ₹ cashbook (offline-first & E2EE).';

  const note = options.customNote?.trim();
  return note ? `${intro}\n"${note}"\n${url}` : `${intro}\n${url}`;
}

export async function shareOrCopyText(payload: {
  title: string;
  text: string;
  url?: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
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
      // Fall through to clipboard copy when Web Share fails or is unsupported
    }
  }

  const combined =
    payload.url && !payload.text.includes(payload.url)
      ? `${payload.text}\n${payload.url}`
      : payload.text;
  const ok = await copyTextToClipboard(combined);
  return ok ? 'copied' : 'failed';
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
    const raw = localStorage.getItem(REFERRER_STORAGE_KEY);
    const clean = sanitizeHandle(raw);
    return clean || null;
  } catch {
    return null;
  }
}

export function clearStoredReferrer(): void {
  try {
    localStorage.removeItem(REFERRER_STORAGE_KEY);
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
    localStorage.setItem(REFERRER_STORAGE_KEY, clean);
    return clean;
  } catch {
    return null;
  }
}
