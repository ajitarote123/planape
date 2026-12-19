import type { MascotMood, OutfitId, SkinId } from '@/types';

export interface ShareCardImageOptions {
  badgeLabel?: string;
  headline: string;
  subtitle?: string;
  handle?: string | null;
  userName?: string | null;
  isCloudBacked?: boolean;
  stats?: string[];
  shareUrl: string;
  skin?: SkinId;
  outfit?: OutfitId;
  mood?: MascotMood;
}

export interface GeneratedShareImage {
  blob: Blob;
  file: File;
  dataUrl: string;
}

const SKIN_PALETTES: Record<
  SkinId,
  { bgStart: string; bgEnd: string; cardBg: string; accent: string; accentSoft: string; gold: string }
> = {
  'classic-jungle': {
    bgStart: '#0B1310',
    bgEnd: '#1B4332',
    cardBg: 'rgba(14, 28, 22, 0.90)',
    accent: '#10B981',
    accentSoft: 'rgba(16, 185, 129, 0.16)',
    gold: '#FBBF24',
  },
  'sunset-saffron': {
    bgStart: '#180E0A',
    bgEnd: '#431407',
    cardBg: 'rgba(28, 16, 12, 0.90)',
    accent: '#F97316',
    accentSoft: 'rgba(249, 115, 22, 0.16)',
    gold: '#FDE047',
  },
  'midnight-arcade': {
    bgStart: '#090B16',
    bgEnd: '#1E1B4B',
    cardBg: 'rgba(14, 17, 36, 0.90)',
    accent: '#818CF8',
    accentSoft: 'rgba(129, 140, 248, 0.18)',
    gold: '#38BDF8',
  },
  'royal-gold': {
    bgStart: '#110F09',
    bgEnd: '#422006',
    cardBg: 'rgba(24, 20, 11, 0.90)',
    accent: '#F59E0B',
    accentSoft: 'rgba(245, 158, 11, 0.18)',
    gold: '#FDE68A',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        for (let j = i + 1; j < words.length; j += 1) {
          const next = `${current} ${words[j]}`;
          if (ctx.measureText(`${next}...`).width <= maxWidth) {
            current = next;
          } else {
            current = `${current}...`;
            break;
          }
        }
        lines.push(current);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawMascotOnCanvas(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  scale: number,
  outfit: OutfitId,
  mood: MascotMood,
) {
  ctx.save();
  ctx.translate(centerX - 48 * scale, centerY - 50 * scale);
  ctx.scale(scale, scale);

  if (outfit === 'golden-aura') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(48, 52, 42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.fill();
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FBBF24';
    ctx.stroke();
    ctx.restore();
  }

  // Ears
  const drawEar = (cx: number) => {
    ctx.beginPath();
    ctx.arc(cx, 48, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1B4332';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, 48, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE68A';
    ctx.fill();
  };
  drawEar(20);
  drawEar(76);

  // Head
  ctx.beginPath();
  ctx.arc(48, 50, 27, 0, Math.PI * 2);
  ctx.fillStyle = mood === 'exhausted' ? '#34D399' : '#10B981';
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#1B4332';
  ctx.stroke();

  // Zen Robe
  if (outfit === 'zen-robe') {
    ctx.beginPath();
    ctx.moveTo(27, 68);
    ctx.quadraticCurveTo(48, 76, 69, 68);
    ctx.lineTo(65, 78);
    ctx.quadraticCurveTo(48, 83, 31, 78);
    ctx.closePath();
    ctx.fillStyle = '#0EA5E9';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0369A1';
    ctx.stroke();
  }

  // Muzzle
  ctx.beginPath();
  ctx.ellipse(48, 59, 20, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1B4332';
  ctx.stroke();

  // Cheeks
  ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
  ctx.beginPath();
  ctx.arc(32, 56, 3.5, 0, Math.PI * 2);
  ctx.arc(64, 56, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  const drawEye = (cx: number) => {
    ctx.beginPath();
    ctx.arc(cx, 45, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 1.4, 43.5, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  };
  drawEye(39);
  drawEye(57);

  if (mood === 'attack' || mood === 'focus') {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(33, 38);
    ctx.lineTo(44, 41);
    ctx.moveTo(63, 38);
    ctx.lineTo(52, 41);
    ctx.stroke();
  }

  // Starter Monocle
  if (outfit === 'starter') {
    ctx.beginPath();
    ctx.arc(57, 45, 7.5, 0, Math.PI * 2);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();
  }

  // Shades
  if (outfit === 'shades') {
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 30, 39, 16, 11, 3.5);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 50, 39, 16, 11, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(46, 44);
    ctx.lineTo(50, 44);
    ctx.stroke();
  }

  // Crown
  if (outfit === 'crown') {
    ctx.beginPath();
    ctx.moveTo(32, 24);
    ctx.lineTo(36, 10);
    ctx.lineTo(44, 18);
    ctx.lineTo(48, 8);
    ctx.lineTo(52, 18);
    ctx.lineTo(60, 10);
    ctx.lineTo(64, 24);
    ctx.closePath();
    ctx.fillStyle = '#FBBF24';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#92400E';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(48, 18, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
  }

  // Nose & Mouth
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.arc(45.5, 54, 1.4, 0, Math.PI * 2);
  ctx.arc(50.5, 54, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  if (mood === 'cheering' || mood === 'generous') {
    ctx.beginPath();
    ctx.moveTo(39, 60);
    ctx.quadraticCurveTo(48, 69, 57, 60);
    ctx.closePath();
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(40, 60);
    ctx.quadraticCurveTo(48, 65.5, 56, 60);
    ctx.stroke();
  }

  ctx.restore();
}

export async function generatePlanApeShareImage(
  options: ShareCardImageOptions,
): Promise<GeneratedShareImage> {
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const palette = SKIN_PALETTES[options.skin ?? 'classic-jungle'] ?? SKIN_PALETTES['classic-jungle'];
  const outfit = options.outfit ?? 'starter';
  const mood = options.mood ?? 'cheering';

  // Background Gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Decorative Glow Orbs
  const drawGlow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawGlow(890, 180, 360, palette.accentSoft);
  drawGlow(180, 900, 320, palette.accentSoft);

  // Inner Card Frame
  drawRoundedRect(ctx, 64, 64, size - 128, size - 128, 48);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.accent;
  ctx.stroke();

  // Top Badges
  const topLabel = (options.badgeLabel || 'PLANAPE · OFFLINE-FIRST & E2EE').toUpperCase();
  ctx.font = '800 22px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
  const pillWidth = Math.min(size - 240, ctx.measureText(topLabel).width + 48);
  drawRoundedRect(ctx, (size - pillWidth) / 2, 118, pillWidth, 50, 25);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.accent;
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topLabel, size / 2, 144);

  // Mascot Circle Backdrop + PlanApe Mascot
  ctx.beginPath();
  ctx.arc(size / 2, 330, 134, 0, Math.PI * 2);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  drawMascotOnCanvas(ctx, size / 2, 330, 2.55, outfit, mood);

  // Identity Line
  const cleanHandle = options.isCloudBacked && options.handle ? options.handle.replace(/^@/, '') : '';
  const identityText = cleanHandle
    ? `@${cleanHandle}${options.userName && options.userName !== 'Friend' ? ` · ${options.userName}` : ''}`
    : options.userName && options.userName !== 'Friend'
      ? options.userName
      : 'PlanApe · Plan Smart. Live Free.';

  ctx.font = '700 28px "JetBrains Mono", "Segoe UI", monospace';
  ctx.fillStyle = palette.gold;
  ctx.fillText(identityText, size / 2, 496);

  // Headline
  ctx.font = '800 54px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#F8FAFC';
  const headlineLines = wrapLines(ctx, options.headline, size - 220, 2);
  let yCursor = 566;
  for (const line of headlineLines) {
    ctx.fillText(line, size / 2, yCursor);
    yCursor += 66;
  }

  // Subtitle
  const subText =
    options.subtitle?.trim() ||
    'Start in 5 seconds with tasks, daily habits, weekly RPG boss raids & private ₹ cashbook.';
  ctx.font = '500 28px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#CBD5E1';
  const subLines = wrapLines(ctx, subText, size - 240, 3);
  yCursor += 10;
  for (const line of subLines) {
    ctx.fillText(line, size / 2, yCursor);
    yCursor += 40;
  }

  // Stats Row
  const stats = (options.stats ?? []).filter(Boolean).slice(0, 3);
  if (stats.length > 0) {
    ctx.font = '700 24px "JetBrains Mono", "Segoe UI", monospace';
    const gap = 18;
    const widths = stats.map((s) => ctx.measureText(s).width + 44);
    const totalWidth = widths.reduce((sum, w) => sum + w, 0) + gap * (stats.length - 1);
    let xStart = (size - totalWidth) / 2;
    const pillY = Math.max(yCursor + 18, 790);

    stats.forEach((stat, idx) => {
      const pw = widths[idx];
      drawRoundedRect(ctx, xStart, pillY, pw, 52, 26);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(stat, xStart + pw / 2, pillY + 27);
      xStart += pw + gap;
    });
  }

  // Bottom Footer Bar inside Card
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(116, 896);
  ctx.lineTo(size - 116, 896);
  ctx.stroke();

  const displayUrl = options.shareUrl.replace(/^https?:\/\//, '');
  ctx.textAlign = 'left';
  ctx.font = '700 26px "JetBrains Mono", "Segoe UI", monospace';
  ctx.fillStyle = palette.accent;
  ctx.fillText(displayUrl, 118, 944);

  ctx.textAlign = 'right';
  ctx.font = '700 22px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('PlanApe PWA', size - 118, 944);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not encode share image.'))),
      'image/png',
    );
  });
  const file = new File([blob], 'planape-share.png', { type: 'image/png' });

  return { blob, file, dataUrl };
}
