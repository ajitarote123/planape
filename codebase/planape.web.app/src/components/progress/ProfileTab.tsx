import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { ShareCard } from '@/components/common/ShareCard';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { BADGE_CATALOG } from '@/constants/rpg';
import { userApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { copyTextToClipboard } from '@/lib/format';
import { shareContent } from '@/lib/share';
import { generatePlanApeShareImage } from '@/lib/shareImage';
import { useAuthStore } from '@/store/authStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';

function getRepRankLabel(repPlus: number): string {
  if (repPlus >= 50) return 'Legend Patron';
  if (repPlus >= 25) return 'Golden Patron';
  if (repPlus >= 10) return 'Kind Beacon';
  if (repPlus >= 3) return 'Helpful Ape';
  return 'Kindling';
}

export function ProfileTab() {
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const patchUser = useAuthStore((s) => s.patchUser);
  const setUser = useAuthStore((s) => s.setUser);
  const activeSkin = useThemeStore((s) => s.activeSkin);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const level = useRpgStore((s) => s.level);
  const xp = useRpgStore((s) => s.xp);
  const repPlus = useRpgStore((s) => s.repPlus);
  const currentStreak = useRpgStore((s) => s.currentStreak);
  const longestStreak = useRpgStore((s) => s.longestStreak);
  const badges = useRpgStore((s) => s.badges);

  const [nameInput, setNameInput] = useState(user.name);
  const [handleInput, setHandleInput] = useState(user.handle);
  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setNameInput(user.name);
    setHandleInput(user.handle);
  }, [user.name, user.handle]);

  const cleanHandle = (user.handle || 'local-ape').replace(/^@/, '');
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/@${cleanHandle}`
      : `https://planape.web.app/@${cleanHandle}`;

  const unlockedMap = new Map(badges.map((b) => [b.slug, b]));
  const unlockedBadgeCount = badges.filter((b) => b.unlocked_at).length;

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      toast.success('Profile link copied!');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error('Could not copy link.');
    }
  };

  const handleShareProfile = async () => {
    const shareText = `Check out my PlanApe progress: Level ${level} · ${currentStreak}d Streak · ${repPlus} Rep+`;
    let imageFile: File | null = null;
    try {
      const img = await generatePlanApeShareImage({
        badgeLabel: 'PLANAPE PROFILE',
        headline: `${user.name} · Level ${level}`,
        subtitle: `${currentStreak}d streak · ${repPlus} Rep+ · ${unlockedBadgeCount} trophy badges`,
        handle: cleanHandle,
        userName: user.name,
        isCloudBacked,
        stats: [`Lvl ${level}`, `${currentStreak}d Streak`, `${repPlus} Rep+`],
        shareUrl,
        skin: activeSkin,
        outfit: activeOutfit,
        mood: 'cheering',
      });
      imageFile = img.file;
    } catch {
      // Fallback to text/URL share if canvas fails
    }

    const res = await shareContent({
      title: `PlanApe — @${cleanHandle}`,
      text: shareText,
      url: shareUrl,
      imageFile,
    });
    if (res === 'copied') {
      toast.success('Profile link copied!');
    }
  };

  const handleSaveIdentity = async (e: FormEvent) => {
    e.preventDefault();
    const nextName = nameInput.trim() || 'PlanApe Explorer';
    const nextHandle = handleInput.trim().toLowerCase().replace(/^@/, '');

    if (
      nextHandle.length < 3 ||
      nextHandle.length > 40 ||
      !/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(nextHandle)
    ) {
      toast.error(
        'Handle must be 3–40 lowercase letters, numbers, or hyphens (cannot start or end with -).',
      );
      return;
    }

    setSaving(true);
    try {
      if (isCloudBacked) {
        const res = await userApi.updateProfile({
          name: nextName,
          handle: nextHandle,
        });
        setUser(res.user);
      } else {
        patchUser({ name: nextName, handle: nextHandle });
      }
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update handle (it may be taken).');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublicProfile = async () => {
    const nextPublic = !user.is_public_profile;
    patchUser({ is_public_profile: nextPublic });
    if (isCloudBacked) {
      try {
        const res = await userApi.updateProfile({ is_public_profile: nextPublic });
        setUser(res.user);
      } catch (err) {
        patchUser({ is_public_profile: !nextPublic });
        toast.error(err instanceof Error ? err.message : 'Could not update privacy toggle.');
        return;
      }
    }
    toast.success(
      nextPublic
        ? 'Public Profile enabled — your stats & badges are shareable!'
        : 'Public Profile turned off — profile is private.',
    );
  };

  const handleCopyProgressCard = async () => {
    const summary = [
      `🦍 PlanApe Progress — @${cleanHandle}`,
      `⚡ Level ${level} (${xp} XP) · 🔥 ${currentStreak}d streak (Best ${longestStreak}d)`,
      `✨ ${repPlus} Rep+ (${getRepRankLabel(repPlus)}) · 🏆 ${unlockedBadgeCount} Badges`,
      shareUrl,
    ].join('\n');
    const ok = await copyTextToClipboard(summary);
    if (ok) {
      toast.success('Progress card copied!');
    } else {
      toast.error('Copy failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* Shareable Progress Card */}
      <section className="card-tactile overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <PlanApeMascot mood="cheering" outfit={activeOutfit} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-text-primary">{user.name}</h2>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-extrabold text-amber-700 dark:text-amber-300">
                  ✨ {repPlus} Rep+ · {getRepRankLabel(repPlus)}
                </span>
              </div>
              <p className="font-mono text-sm font-bold text-accent-primary">@{cleanHandle}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-extrabold">
                <span className="pill-stat">⚡ Lvl {level}</span>
                <span className="pill-stat">🔥 {currentStreak}d streak</span>
                <span className="pill-stat">🏆 {unlockedBadgeCount} badges</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyProgressCard()}
            className="btn-tactile-secondary shrink-0 px-3.5 py-2 text-xs"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Progress Card</span>
          </button>
        </div>

        {/* Shareable /@handle Link Bar */}
        <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-border bg-bg-secondary/60 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
              Your Memorable Handle Link
            </p>
            <p className="truncate font-mono text-xs font-bold text-text-primary">{shareUrl}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="btn-tactile-secondary px-3 py-1.5 text-xs"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShareProfile()}
              className="btn-tactile-primary px-3 py-1.5 text-xs"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
            <Link
              to={`/@${cleanHandle}`}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg-card px-3 py-1.5 text-xs font-bold text-text-secondary hover:text-text-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Preview</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Share PlanApe with Friends */}
      <ShareCard
        compact
        title="Share PlanApe"
        subtitle={
          isCloudBacked
            ? `Share your @${cleanHandle} link and card image with friends.`
            : 'Share PlanApe with friends — offline-first tasks, habits & private ₹ cashbook.'
        }
      />

      {/* Public Opt-In + Handle Editor */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Opt-in Public Profile Toggle */}
        <section className="card-tactile p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {user.is_public_profile ? (
                <Globe className="mt-0.5 h-5 w-5 text-emerald-500" />
              ) : (
                <Lock className="mt-0.5 h-5 w-5 text-text-muted" />
              )}
              <div>
                <h3 className="text-sm font-extrabold text-text-primary">
                  Publish Stats &amp; Achievements Publicly
                </h3>
                <p className="mt-1 text-xs text-text-secondary">
                  When on, anyone visiting <span className="font-mono font-bold">/@{cleanHandle}</span> can view your Ape outfit, level, streak, Rep+, badges &amp; donate coins.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={user.is_public_profile}
              onClick={() => void handleTogglePublicProfile()}
              className={cn(
                'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors',
                user.is_public_profile
                  ? 'border-emerald-500 bg-emerald-500'
                  : 'border-border bg-bg-secondary',
              )}
            >
              <span
                className={cn(
                  'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                  user.is_public_profile ? 'translate-x-6' : 'translate-x-1',
                )}
              />
            </button>
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Your tasks, habits, and money ledger are end-to-end encrypted and are NEVER published on your public profile.
            </span>
          </div>
        </section>

        {/* Edit Name & Handle */}
        <form onSubmit={handleSaveIdentity} className="card-tactile p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-text-primary">Identity &amp; Handle</h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-text-muted">
                Display Name
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-text-muted">
                @Handle
              </label>
              <input
                type="text"
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-bg-primary px-3 py-2 font-mono text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-tactile-primary px-4 py-2 text-xs"
            >
              {saving ? 'Saving...' : 'Save Handle'}
            </button>
          </div>
        </form>
      </div>

      {/* Trophy Badges Grid */}
      <section className="card-tactile p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-text-primary flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              <span>Trophy Badges ({unlockedBadgeCount}/{BADGE_CATALOG.length})</span>
            </h3>
            <p className="text-xs text-text-secondary">
              Earned automatically from streaks, boss victories, money mindfulness &amp; generosity.
            </p>
          </div>
          <Sparkles className="h-4 w-4 text-accent-primary" />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {BADGE_CATALOG.map((def) => {
            const state = unlockedMap.get(def.slug);
            const unlocked = Boolean(state?.unlocked_at);

            return (
              <div
                key={def.slug}
                className={cn(
                  'rounded-2xl border p-3.5 text-center transition-all',
                  unlocked
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-border bg-bg-secondary/40 opacity-65',
                )}
              >
                <div className="text-3xl">{def.icon}</div>
                <p className="mt-1.5 text-xs font-extrabold text-text-primary">{def.name}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">
                  {def.description}
                </p>
                <span className="mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase">
                  {unlocked ? 'Earned ✓' : def.category}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
