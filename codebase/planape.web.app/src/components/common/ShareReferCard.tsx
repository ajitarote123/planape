import { useState } from 'react';
import {
  Check,
  Copy,
  Gift,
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
  buildReferralInviteText,
  buildReferralUrl,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  getXShareUrl,
  sanitizeHandle,
  shareOrCopyText,
} from '@/lib/share';
import { useAuthStore } from '@/store/authStore';

interface ShareReferCardProps {
  compact?: boolean;
  className?: string;
  title?: string;
  subtitle?: string;
}

export function ShareReferCard({
  compact = false,
  className,
  title = 'Share & Refer Friends',
  subtitle,
}: ShareReferCardProps) {
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);

  const [customNote, setCustomNote] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const cleanHandle = isCloudBacked ? sanitizeHandle(user.handle) : '';
  const referralUrl = buildReferralUrl(user.handle, isCloudBacked);
  const inviteText = buildReferralInviteText({
    handle: user.handle,
    isCloudBacked,
    userName: user.name,
    customNote,
  });

  const resolvedSubtitle =
    subtitle ??
    (cleanHandle
      ? `Invite friends with your @${cleanHandle} link so they can start in 5 seconds and connect with you.`
      : 'Invite friends to try PlanApe — guest-first offline tasks, habits & private ₹ cashbook.');

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(referralUrl);
    if (ok) {
      setCopiedLink(true);
      toast.success('Referral link copied!');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error('Could not copy link.');
    }
  };

  const handleCopyInvite = async () => {
    const ok = await copyTextToClipboard(inviteText);
    if (ok) {
      setCopiedInvite(true);
      toast.success('Invite message copied!');
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } else {
      toast.error('Could not copy message.');
    }
  };

  const handleNativeShare = async () => {
    const result = await shareOrCopyText({
      title: 'PlanApe — Plan Smart. Live Free.',
      text: inviteText,
      url: referralUrl,
    });
    if (result === 'copied') {
      toast.success('Invite copied to clipboard!');
    } else if (result === 'failed') {
      toast.error('Could not open share dialog.');
    }
  };

  return (
    <section className={cn('card-tactile p-4 sm:p-5 space-y-3.5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-primary/15 text-accent-primary">
            <Gift className="h-5 w-5" />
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
          <span>Share App</span>
        </button>
      </div>

      {/* Referral URL Copy Bar */}
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-bg-secondary/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
            {cleanHandle ? 'Your Referral Link' : 'PlanApe Invite Link'}
          </p>
          <p className="truncate font-mono text-xs font-bold text-text-primary">{referralUrl}</p>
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
            onClick={() => void handleCopyInvite()}
            className="btn-tactile-secondary px-3 py-1.5 text-xs"
          >
            {copiedInvite ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            )}
            <span>{copiedInvite ? 'Copied Pitch' : 'Copy Message'}</span>
          </button>
        </div>
      </div>

      {!compact && (
        <div>
          <label className="mb-1 block text-[11px] font-bold text-text-muted">
            Optional personal note (included in shared message)
          </label>
          <input
            type="text"
            maxLength={140}
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="e.g. Join me on PlanApe for weekly boss raids & daily habits!"
            aria-label="Personal referral note"
            className="w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-xs font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>
      )}

      {/* Quick Social Share Links */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getWhatsAppShareUrl(inviteText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>

          <a
            href={getTelegramShareUrl(referralUrl, inviteText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-extrabold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 transition-colors"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Telegram</span>
          </a>

          <a
            href={getXShareUrl(referralUrl, 'Trying PlanApe 🦍 — offline-first encrypted tasks, habits, RPG boss battles & ₹ cashbook.')}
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
            Back up to get personal @handle →
          </Link>
        )}
      </div>
    </section>
  );
}
