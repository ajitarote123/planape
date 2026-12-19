import type { OutfitId, SkinId } from '@/types';

export const SKIN_BADGE_THEMES: Record<
  SkinId,
  { bgStart: string; bgEnd: string; border: string; glow: string }
> = {
  'classic-jungle': {
    bgStart: '#1B4332',
    bgEnd: '#0B2018',
    border: '#34D399',
    glow: 'rgba(16, 185, 129, 0.18)',
  },
  'sunset-saffron': {
    bgStart: '#7C2D12',
    bgEnd: '#2A0E06',
    border: '#FB923C',
    glow: 'rgba(249, 115, 22, 0.22)',
  },
  'midnight-arcade': {
    bgStart: '#312E81',
    bgEnd: '#0F1028',
    border: '#818CF8',
    glow: 'rgba(99, 102, 241, 0.24)',
  },
  'royal-gold': {
    bgStart: '#78350F',
    bgEnd: '#251305',
    border: '#FBBF24',
    glow: 'rgba(245, 158, 11, 0.22)',
  },
};

export function buildPlanApeIconSvg(
  outfit: OutfitId = 'starter',
  skin: SkinId = 'classic-jungle',
): string {
  const palette = SKIN_BADGE_THEMES[skin] ?? SKIN_BADGE_THEMES['classic-jungle'];
  const yOffset = outfit === 'crown' ? 4 : 0;

  const auraSvg =
    outfit === 'golden-aura'
      ? `<circle cx="48" cy="${49 + yOffset}" r="36" fill="rgba(251,191,36,0.16)" stroke="#FBBF24" stroke-width="2.4" stroke-dasharray="5 4"/>`
      : '';

  const zenRobeSvg =
    outfit === 'zen-robe'
      ? `<path d="M27 ${68 + yOffset}C34 ${76 + yOffset} 62 ${76 + yOffset} 69 ${68 + yOffset}L65 ${78 + yOffset}C56 ${83 + yOffset} 40 ${83 + yOffset} 31 ${78 + yOffset}Z" fill="#0EA5E9" stroke="#0369A1" stroke-width="2"/>`
      : '';

  const monocleSvg =
    outfit === 'starter'
      ? `<circle cx="57" cy="${44 + yOffset}" r="7.8" stroke="#F59E0B" stroke-width="2.5" fill="none"/>`
      : '';

  const shadesSvg =
    outfit === 'shades'
      ? `<g>
          <rect x="30" y="${38 + yOffset}" width="16" height="11" rx="3.5" fill="#0F172A" stroke="#F59E0B" stroke-width="2"/>
          <rect x="50" y="${38 + yOffset}" width="16" height="11" rx="3.5" fill="#0F172A" stroke="#F59E0B" stroke-width="2"/>
          <line x1="46" y1="${43 + yOffset}" x2="50" y2="${43 + yOffset}" stroke="#F59E0B" stroke-width="2.4"/>
        </g>`
      : '';

  const crownSvg =
    outfit === 'crown'
      ? `<g>
          <path d="M32 28L36 14L44 22L48 12L52 22L60 14L64 28Z" fill="#FBBF24" stroke="#92400E" stroke-width="2.2" stroke-linejoin="round"/>
          <circle cx="48" cy="22" r="2" fill="#EF4444"/>
        </g>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="96" y2="96" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${palette.bgStart}"/>
      <stop offset="100%" stop-color="${palette.bgEnd}"/>
    </linearGradient>
  </defs>
  <rect x="3" y="3" width="90" height="90" rx="22" fill="url(#bg)" stroke="${palette.border}" stroke-opacity="0.7" stroke-width="2.2"/>
  <circle cx="48" cy="48" r="34" fill="${palette.glow}"/>
  ${auraSvg}
  <circle cx="20" cy="${48 + yOffset}" r="11" fill="#D97706" stroke="#0B1F17" stroke-width="2.6"/>
  <circle cx="20" cy="${48 + yOffset}" r="6" fill="#FDE68A"/>
  <circle cx="76" cy="${48 + yOffset}" r="11" fill="#D97706" stroke="#0B1F17" stroke-width="2.6"/>
  <circle cx="76" cy="${48 + yOffset}" r="6" fill="#FDE68A"/>
  <circle cx="48" cy="${50 + yOffset}" r="27" fill="#10B981"/>
  ${zenRobeSvg}
  <ellipse cx="48" cy="${41 + yOffset}" rx="18" ry="11" fill="#ECFDF5" fill-opacity="0.22"/>
  <ellipse cx="48" cy="${57 + yOffset}" rx="19" ry="14" fill="#FEF3C7" stroke="#0B1F17" stroke-width="2"/>
  <circle cx="48" cy="${50 + yOffset}" r="27" stroke="#0B1F17" stroke-width="2.8"/>
  <circle cx="32" cy="${54 + yOffset}" r="3.2" fill="#FB7185" fill-opacity="0.45"/>
  <circle cx="64" cy="${54 + yOffset}" r="3.2" fill="#FB7185" fill-opacity="0.45"/>
  <circle cx="39" cy="${44 + yOffset}" r="4.3" fill="#0F172A"/>
  <circle cx="37.6" cy="${42.5 + yOffset}" r="1.4" fill="#FFFFFF"/>
  <circle cx="57" cy="${44 + yOffset}" r="4.3" fill="#0F172A"/>
  <circle cx="55.6" cy="${42.5 + yOffset}" r="1.4" fill="#FFFFFF"/>
  ${monocleSvg}
  ${shadesSvg}
  ${crownSvg}
  <circle cx="45.5" cy="${52.8 + yOffset}" r="1.4" fill="#92400E"/>
  <circle cx="50.5" cy="${52.8 + yOffset}" r="1.4" fill="#92400E"/>
  <path d="M40 ${58.5 + yOffset}C43 ${63 + yOffset} 53 ${63 + yOffset} 56 ${58.5 + yOffset}" stroke="#0F172A" stroke-width="2.8" stroke-linecap="round"/>
</svg>`;
}

export function renderPlanApeIconPngDataUrl(
  outfit: OutfitId = 'starter',
  skin: SkinId = 'classic-jungle',
  size = 192,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Document unavailable'));
      return;
    }
    const svg = buildPlanApeIconSvg(outfit, skin);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to render icon SVG'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

let lastIconSignature = '';

export function syncAppIconsWithCosmetics(outfit: OutfitId, skin: SkinId): void {
  if (typeof document === 'undefined') return;
  const sig = `${outfit}:${skin}`;
  if (sig === lastIconSignature) return;
  lastIconSignature = sig;

  const svg = buildPlanApeIconSvg(outfit, skin);
  const svgUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (favicon) {
    favicon.href = svgUri;
  }

  void renderPlanApeIconPngDataUrl(outfit, skin, 192)
    .then((pngUrl) => {
      if (lastIconSignature !== sig) return;
      const appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
      if (appleIcon) {
        appleIcon.href = pngUrl;
      }
    })
    .catch(() => {
      // Retain static apple-touch-icon if canvas render is unavailable
    });
}

export function syncAppBadgeCount(count: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(count).catch(() => {});
    } else if (typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => {});
    }
  } catch {
    // App Badging API unsupported on this platform
  }
}
