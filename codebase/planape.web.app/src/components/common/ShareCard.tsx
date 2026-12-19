import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Instagram,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { copyTextToClipboard } from '@/lib/format';
import {
  buildShareMessage,
  buildShareUrl,
  canCopyImageToClipboard,
  copyImageToClipboard,
  downloadShareImage,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  getXShareUrl,
  sanitizeHandle,
  shareContent,
  shareToInstagram,
} from '@/lib/share';
import { generatePlanApeShareImage, type GeneratedShareImage } from '@/lib/shareImage';
import { useAuthStore } from '@/store/authStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';

interface ShareCardProps {
  compact?: boolean;
  className?: string;
  title?: string;
  subtitle?: string;
}

export function ShareCard({
  compact = false,
  className,
  title = 'Share PlanApe',
  subtitle,
}: ShareCardProps) {
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const activeSkin = useThemeStore((s) => s.activeSkin);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const level = useRpgStore((s) => s.level);
  const currentStreak = useRpgStore((s) => s.currentStreak);
  const badges = useRpgStore((s) => s.badges);

  const [customNote, setCustomNote] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [shareImage, setShareImage] = useState<GeneratedShareImage | null>(null);

  const cleanHandle = isCloudBacked ? sanitizeHandle(user.handle) : '';
  const shareUrl = buildShareUrl(user.handle, isCloudBacked);
  const shareText = buildShareMessage({
    handle: user.handle,
    isCloudBacked,
    userName: user.name,
    customNote,
  });

  const unlockedBadgeCount = badges.filter((b) => b.unlocked_at).length;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void generatePlanApeShareImage({
        badgeLabel: 'PLANAPE · OFFLINE-FIRST & E2EE',
        headline: 'Plan Smart. Live Free.',
        subtitle:
          customNote.trim() ||
          'Start in 5 seconds with tasks, daily habits, weekly RPG boss battles & a private ₹ cashbook.',
        handle: user.handle,
        userName: user.name,
        isCloudBacked,
        stats: [`Lvl ${level}`, `${currentStreak}d Streak`, `${unlockedBadgeCount} Badges`],
        shareUrl,
        skin: activeSkin,
        outfit: activeOutfit,
        mood: 'cheering',
      })
        .then((img) => {
          if (active) setShareImage(img);
        })
        .catch(() => {
          // Graceful fallback to text/URL sharing if canvas is unavailable
        });
    }, 120);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    customNote,
    user.handle,
    user.name,
    isCloudBacked,
    level,
    currentStreak,
    unlockedBadgeCount,
    shareUrl,
    activeSkin,
    activeOutfit,
  ]);

  const resolvedSubtitle =
    subtitle ??
    (cleanHandle
      ? `Share your @${cleanHandle} link and PlanApe card image with friends.`
      : 'Share PlanApe with friends — guest-first offline tasks, habits & private ₹ cashbook.');

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      toast.success('Share link copied!');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error('Could not copy link.');
    }
  };

  const handleCopyMessage = async () => {
    const ok = await copyTextToClipboard(shareText);
    if (ok) {
      setCopiedMessage(true);
      toast.success('Share message copied!');
      window.setTimeout(() => setCopiedMessage(false), 2000);
    } else {
      toast.error('Could not copy message.');
    }
  };

  const handleDownloadImage = () => {
    if (!shareImage) return;
    downloadShareImage(shareImage.blob, 'planape-share-card.png');
    toast.success('Share card image downloaded!');
  };

  const handleCopyImage = async () => {
    if (!shareImage) return;
    const ok = await copyImageToClipboard(shareImage.blob);
    if (ok) {
      setCopiedImage(true);
      toast.success('Share image copied to clipboard!');
      window.setTimeout(() => setCopiedImage(false), 2000);
    } else {
      toast.error('Browser does not allow direct image copy — use Save Image instead.');
    }
  };

  const handleNativeShare = async () => {
    const result = await shareContent({
      title: 'PlanApe — Plan Smart. Live Free.',
      text: shareText,
      url: shareUrl,
      imageFile: shareImage?.file ?? null,
    });
    if (result === 'copied') {
      toast.success('Share text & link copied to clipboard!');
    } else if (result === 'failed') {
      toast.error('Could not open share dialog.');
    }
  };

  const handleInstagramShare = async () => {
    const outcome = await shareToInstagram({
      title: 'PlanApe — Plan Smart. Live Free.',
      text: shareText,
      imageFile: shareImage?.file ?? null,
      imageBlob: shareImage?.blob ?? null,
    });
    if (outcome === 'downloaded') {
      toast.success('Card image downloaded & caption copied — ready to post on Instagram!');
    }
  };

  const imageCopySupported = canCopyImageToClipboard();

  return (
    <section className={cn('card-tactile p-4 sm:p-5 space-y-3.5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-primary/15 text-accent-primary">
            <Share2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-text-primary flex items-center gap-1.5">
              <span>{title}</span>
              {cleanHandle && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                  @{cleanHandle}
                </span>
              )}
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary mt-0.5">{resolvedSubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleNativeShare()}
          className="btn-tactile-primary px-3.5 py-2 text-xs shrink-0"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span>Share</span>
        </button>
      </div>

      {/* Generated Share Image Preview + Image Actions */}
      {shareImage && (
        <div className="rounded-2xl border border-border bg-bg-secondary/50 p-3 flex flex-col sm:flex-row items-center gap-3.5">
          <img
            src={shareImage.dataUrl}
            alt="PlanApe share card preview"
            className={cn(
              'rounded-xl border border-border/80 shadow-sm object-cover shrink-0',
              compact ? 'h-24 w-24' : 'h-32 w-32',
            )}
          />
          <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-text-primary">
              <ImageIcon className="h-3.5 w-3.5 text-accent-primary" />
              <span>Shareable Card Image Included</span>
            </div>
            <p className="text-xs text-text-secondary leading-snug">
              Attached automatically on supported mobile share sheets, or save/copy to post on Instagram, WhatsApp &amp; X.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
              <button
                type="button"
                onClick={handleDownloadImage}
                className="btn-tactile-secondary px-3 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save Image</span>
              </button>
              {imageCopySupported && (
                <button
                  type="button"
                  onClick={() => void handleCopyImage()}
                  className="btn-tactile-secondary px-3 py-1.5 text-xs"
                >
                  {copiedImage ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedImage ? 'Image Copied' : 'Copy Image'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share URL Copy Bar */}
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-bg-secondary/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
            {cleanHandle ? 'Your Share Link' : 'PlanApe Share Link'}
          </p>
          <p className="truncate font-mono text-xs font-bold text-text-primary">{shareUrl}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="btn-tactile-secondary px-3 py-1.5 text-xs"
          >
            {copiedLink ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMessage()}
            className="btn-tactile-secondary px-3 py-1.5 text-xs"
          >
            {copiedMessage ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            )}
            <span>{copiedMessage ? 'Copied' : 'Copy Caption'}</span>
          </button>
        </div>
      </div>

      {!compact && (
        <div>
          <label className="mb-1 block text-[11px] font-bold text-text-muted">
            Optional personal note (included on image card &amp; caption)
          </label>
          <input
            type="text"
            maxLength={140}
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="e.g. Join me on PlanApe for weekly boss raids & daily habits!"
            aria-label="Personal share note"
            className="w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-xs font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>
      )}

      {/* Social Share Channels */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getWhatsAppShareUrl(shareText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => void handleInstagramShare()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-pink-500/35 bg-gradient-to-r from-pink-500/10 via-fuchsia-500/10 to-amber-500/10 px-3 py-1.5 text-xs font-extrabold text-pink-700 dark:text-pink-300 hover:from-pink-500/20 hover:to-amber-500/20 transition-colors"
          >
            <Instagram className="h-3.5 w-3.5" />
            <span>Instagram</span>
          </button>

          <a
            href={getTelegramShareUrl(shareUrl, shareText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-extrabold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Telegram</span>
          </a>

          <a
            href={getXShareUrl(
              shareUrl,
              'Using PlanApe 🦍 — offline-first encrypted tasks, habits, RPG boss battles & ₹ cashbook.',
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-bg-secondary/70 px-3 py-1.5 text-xs font-extrabold text-text-primary hover:bg-bg-elevated transition-colors"
          >
            <span>Share on X</span>
          </a>
        </div>

        {!isCloudBacked && (
          <Link
            to="/settings?tab=account"
            className="text-xs font-bold text-accent-primary hover:underline"
          >
            Back up to get @handle →
          </Link>
        )}
      </div>
    </section>
  );
}
