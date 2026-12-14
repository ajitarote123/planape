import { useCallback, useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  ArrowLeft,
  Flame,
  Gift,
  Lock,
  Send,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { BADGE_CATALOG, EARNED_SKINS } from '@/constants/rpg';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { communityApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/store/authStore';
import { useRpgStore } from '@/store/rpgStore';
import type { PublicProfile } from '@/types';

const BADGE_ICON_MAP: Record<string, string> = {
  sparkles: '✨',
  flame: '🔥',
  fire: '🔥',
  leaf: '🌿',
  award: '🏅',
  sword: '⚔️',
  trophy: '🏆',
  shield: '🛡️',
  heart: '💛',
  sun: '☀️',
  'check-circle': '✅',
};

function resolveBadgeIcon(slug: string, rawIcon?: string | null): string {
  const fromCatalog = BADGE_CATALOG.find((b) => b.slug === slug)?.icon;
  if (fromCatalog && !BADGE_ICON_MAP[fromCatalog]) {
    return fromCatalog;
  }
  if (rawIcon && BADGE_ICON_MAP[rawIcon]) {
    return BADGE_ICON_MAP[rawIcon];
  }
  return fromCatalog || rawIcon || '🏅';
}

export function PublicProfilePage() {
  const { handle = '' } = useParams<{ handle: string }>();
  const cleanHandle = handle.replace(/^@/, '').trim();

  const currentUser = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const coins = useRpgStore((s) => s.coins);
  const hydrateRpgStats = useRpgStore((s) => s.hydrateRpgStats);
  const appendBadges = useRpgStore((s) => s.appendBadges);
  const setMascotMood = useRpgStore((s) => s.setMascotMood);
  const { onCoinEarn, onError } = useSoundEffects();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [followBusy, setFollowBusy] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [donateAmount, setDonateAmount] = useState('25');
  const [donateNote, setDonateNote] = useState('');
  const [donateBusy, setDonateBusy] = useState(false);

  const fetchProfile = useCallback(async () => {
    if (!cleanHandle) {
      setNotFound(true);
      setLoadError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    try {
      const res = await communityApi.getPublicProfile(cleanHandle);
      setProfile(res);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setNotFound(true);
      } else {
        setLoadError(err instanceof Error ? err.message : 'Could not load profile right now.');
      }
    } finally {
      setLoading(false);
    }
  }, [cleanHandle]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const handleToggleFollow = async () => {
    if (!profile || followBusy) return;
    if (!isCloudBacked) {
      toast.error('Create an Anonymous Cloud Backup or sign in to follow friends.');
      return;
    }

    setFollowBusy(true);
    try {
      const res = profile.is_following
        ? await communityApi.unfollow(profile.handle)
        : await communityApi.follow(profile.handle);

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              is_following: res.following,
              followers_count: res.followers_count,
            }
          : prev,
      );
      toast.success(res.following ? `Following @${profile.handle}` : `Unfollowed @${profile.handle}`);
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not update follow status.');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleDonate = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || donateBusy) return;
    if (!isCloudBacked) {
      toast.error('Create an Anonymous Cloud Backup or sign in to donate coins.');
      return;
    }

    const amt = Number.parseInt(donateAmount, 10);
    if (!Number.isFinite(amt) || amt < 1) {
      toast.error('Enter a coin amount above 0.');
      return;
    }
    if (amt > coins) {
      onError();
      toast.error(`You only have ${coins} 🪙 available.`);
      return;
    }

    setDonateBusy(true);
    try {
      const res = await communityApi.donateCoins({
        recipient_handle: profile.handle,
        amount_coins: amt,
        note: donateNote.trim() || undefined,
      });
      hydrateRpgStats({
        coins: res.coins_remaining,
        rep_plus: res.donor_rep_plus,
      });
      if (res.new_badges?.length) {
        appendBadges(res.new_badges);
      }
      onCoinEarn();
      setMascotMood('generous', 2200);
      toast.success(`Gifted ${amt} 🪙 to @${profile.handle}! +${res.rep_awarded} Rep+ earned.`);
      setDonateOpen(false);
      setDonateNote('');
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not send coin gift.');
    } finally {
      setDonateBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-xl card-tactile p-8 text-center text-sm font-bold text-text-muted">
        Loading @{cleanHandle}...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl card-tactile p-8 text-center space-y-4">
        <div className="mx-auto flex justify-center">
          <PlanApeMascot mood="exhausted" size="lg" />
        </div>
        <h1 className="text-xl font-extrabold text-text-primary">Could not load @{cleanHandle}</h1>
        <p className="text-sm text-text-secondary">{loadError}</p>
        <div className="flex justify-center gap-2">
          <button type="button" onClick={() => void fetchProfile()} className="btn-tactile-primary text-xs">
            Retry
          </button>
          <Link to="/" className="btn-tactile-secondary text-xs">
            Back to Today
          </Link>
        </div>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="mx-auto max-w-xl card-tactile p-8 text-center space-y-4">
        <div className="mx-auto flex justify-center">
          <PlanApeMascot mood="sleeping" size="lg" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-bg-secondary px-3 py-1 text-xs font-extrabold text-text-muted">
          <Lock className="h-3.5 w-3.5" />
          Private or Unavailable
        </div>
        <h1 className="text-xl font-extrabold text-text-primary">@{cleanHandle} is private</h1>
        <p className="text-sm text-text-secondary">
          Public profiles in PlanApe are strictly opt-in. Either this user keeps their stats private or the handle does not exist yet.
        </p>
        <div className="flex justify-center gap-2">
          <Link to="/" className="btn-tactile-primary text-xs">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Today</span>
          </Link>
        </div>
      </div>
    );
  }

  const isOwnProfile =
    (currentUser.handle || '').toLowerCase() === profile.handle.toLowerCase();
  const skinMeta = EARNED_SKINS.find((s) => s.id === profile.active_skin);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        to="/progress?tab=community"
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Community</span>
      </Link>

      {/* Main Public Profile Card */}
      <section className="card-tactile p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <PlanApeMascot mood="cheering" outfit={profile.active_outfit} size="xl" />
            <div>
              <h1 className="text-2xl font-extrabold text-text-primary">{profile.name}</h1>
              <p className="font-mono text-sm font-bold text-accent-primary">@{profile.handle}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-text-secondary">
                <span>{profile.followers_count ?? 0} followers</span>
                <span>·</span>
                <span>{profile.following_count ?? 0} following</span>
                {skinMeta && (
                  <>
                    <span>·</span>
                    <span>🎨 {skinMeta.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {isOwnProfile ? (
            <Link to="/progress?tab=profile" className="btn-tactile-secondary text-xs">
              Edit My Profile
            </Link>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={followBusy}
                onClick={() => void handleToggleFollow()}
                className={cn(
                  'text-xs',
                  profile.is_following ? 'btn-tactile-secondary' : 'btn-tactile-primary',
                )}
              >
                {profile.is_following ? (
                  <>
                    <UserCheck className="h-4 w-4 text-emerald-500" />
                    <span>Following</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>Follow</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setDonateOpen((o) => !o)}
                className="btn-tactile-gold text-xs"
              >
                <Gift className="h-4 w-4" />
                <span>Quick Donate</span>
              </button>
            </div>
          )}
        </div>

        {/* Quick Donate Drawer */}
        {donateOpen && !isOwnProfile && (
          <form
            onSubmit={handleDonate}
            className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold text-text-primary">
                Gift Coins to @{profile.handle} (You earn Rep+)
              </p>
              <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
                Your balance: {coins} 🪙
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['10', '25', '50'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDonateAmount(preset)}
                  className={cn(
                    'rounded-xl border px-3 py-1 font-mono text-xs font-extrabold',
                    donateAmount === preset
                      ? 'border-amber-500 bg-amber-400 text-slate-950'
                      : 'border-border bg-bg-card text-text-primary',
                  )}
                >
                  {preset} 🪙
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={Math.max(1, coins)}
                value={donateAmount}
                onChange={(e) => setDonateAmount(e.target.value)}
                aria-label="Custom coin donation amount"
                className="w-24 rounded-xl border border-border bg-bg-card px-3 py-1 font-mono text-xs font-extrabold text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                maxLength={120}
                value={donateNote}
                onChange={(e) => setDonateNote(e.target.value)}
                placeholder="Optional shoutout note..."
                aria-label="Donation note"
                className="flex-1 rounded-xl border border-border bg-bg-card px-3 py-2 text-xs font-semibold text-text-primary"
              />
              <button
                type="submit"
                disabled={donateBusy || coins < 1}
                className="btn-tactile-gold px-4 py-2 text-xs"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{donateBusy ? 'Sending...' : 'Send Gift'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Stats Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-border bg-bg-secondary/50 p-3 text-center">
            <p className="text-[11px] font-bold text-text-muted">Level &amp; XP</p>
            <p className="mt-1 font-mono text-lg font-extrabold text-indigo-600 dark:text-indigo-300">
              Lvl {profile.level}
            </p>
            <p className="font-mono text-[11px] text-text-muted">{profile.xp} XP</p>
          </div>
          <div className="rounded-2xl border border-border bg-bg-secondary/50 p-3 text-center">
            <p className="text-[11px] font-bold text-text-muted flex items-center justify-center gap-1">
              <Flame className="h-3.5 w-3.5 text-orange-500" /> Streak
            </p>
            <p className="mt-1 font-mono text-lg font-extrabold text-orange-600 dark:text-orange-400">
              {profile.current_streak}d
            </p>
            <p className="font-mono text-[11px] text-text-muted">Best {profile.longest_streak}d</p>
          </div>
          <div className="rounded-2xl border border-border bg-bg-secondary/50 p-3 text-center">
            <p className="text-[11px] font-bold text-text-muted flex items-center justify-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Rep+
            </p>
            <p className="mt-1 font-mono text-lg font-extrabold text-amber-600 dark:text-amber-400">
              {profile.rep_plus}
            </p>
            <p className="text-[11px] text-text-muted">Generosity</p>
          </div>
          <div className="rounded-2xl border border-border bg-bg-secondary/50 p-3 text-center">
            <p className="text-[11px] font-bold text-text-muted flex items-center justify-center gap-1">
              <Swords className="h-3.5 w-3.5 text-rose-500" /> Bosses
            </p>
            <p className="mt-1 font-mono text-lg font-extrabold text-rose-600 dark:text-rose-400">
              {profile.bosses_defeated}
            </p>
            <p className="text-[11px] text-text-muted">Defeated</p>
          </div>
        </div>
      </section>

      {/* Public Trophy Badges */}
      <section className="card-tactile p-5 space-y-3">
        <h2 className="text-base font-extrabold text-text-primary flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-500" />
          <span>Earned Badges ({profile.badges.length})</span>
        </h2>

        {profile.badges.length === 0 ? (
          <p className="text-xs text-text-secondary">No badges displayed yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {profile.badges.map((badge) => (
              <div
                key={badge.slug}
                className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-3 text-center"
              >
                <div className="text-2xl">{resolveBadgeIcon(badge.slug, badge.icon)}</div>
                <p className="mt-1 text-xs font-extrabold text-text-primary">{badge.name}</p>
                <p className="mt-0.5 text-[11px] text-text-secondary">{badge.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
