import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  HandCoins,
  HeartHandshake,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { ShareReferCard } from '@/components/common/ShareReferCard';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { getEffectiveActionThreshold, MODULE_MAP } from '@/constants/modules';
import { AUTO_REPAY_RATE, MAX_BORROW_COINS } from '@/constants/rpg';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { communityApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/format';
import { clearStoredReferrer, getStoredReferrer } from '@/lib/share';
import { createAndDownloadAnonymousBackup } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import { useThemeStore } from '@/store/themeStore';
import type { BorrowRequest, CoinDonation, CoinLoan, FeedItem } from '@/types';

type CommunityView = 'feed' | 'borrow' | 'ledger';

export function CommunityTab() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const powerMode = useProgressionStore((s) => s.powerMode);
  const totalActionsCount = useProgressionStore((s) => s.totalActionsCount);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const user = useAuthStore((s) => s.user);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const coins = useRpgStore((s) => s.coins);
  const repPlus = useRpgStore((s) => s.repPlus);
  const level = useRpgStore((s) => s.level);
  const hydrateRpgStats = useRpgStore((s) => s.hydrateRpgStats);
  const appendBadges = useRpgStore((s) => s.appendBadges);
  const setMascotMood = useRpgStore((s) => s.setMascotMood);
  const { onCoinEarn, onUnlock, onError } = useSoundEffects();

  const [view, setView] = useState<CommunityView>('feed');
  const [loading, setLoading] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [requests, setRequests] = useState<BorrowRequest[]>([]);
  const [loansBorrowed, setLoansBorrowed] = useState<CoinLoan[]>([]);
  const [loansLent, setLoansLent] = useState<CoinLoan[]>([]);
  const [openBorrowRequest, setOpenBorrowRequest] = useState<BorrowRequest | null>(null);
  const [donationsSent, setDonationsSent] = useState<CoinDonation[]>([]);
  const [donationsReceived, setDonationsReceived] = useState<CoinDonation[]>([]);

  const [followInput, setFollowInput] = useState('');
  const [borrowAmount, setBorrowAmount] = useState('40');
  const [borrowReason, setBorrowReason] = useState('');
  const [donateHandle, setDonateHandle] = useState('');
  const [donateAmount, setDonateAmount] = useState('25');
  const [donateNote, setDonateNote] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [storedReferrer, setStoredReferrer] = useState<string | null>(() => getStoredReferrer());

  const communityUnlocked = isUnlocked('community');

  const refreshCommunity = useCallback(async () => {
    if (!isCloudBacked || !communityUnlocked) return;
    setLoading(true);
    try {
      const [feedRes, reqRes, ledgerRes] = await Promise.all([
        communityApi.getFeed(),
        communityApi.listBorrowRequests(),
        communityApi.getLedger(),
      ]);
      setFeed(feedRes.feed ?? []);
      setRequests(reqRes.requests ?? []);
      setLoansBorrowed(ledgerRes.loans_borrowed ?? []);
      setLoansLent(ledgerRes.loans_lent ?? []);
      setOpenBorrowRequest(ledgerRes.open_borrow_request ?? null);
      setDonationsSent(ledgerRes.donations_sent ?? []);
      setDonationsReceived(ledgerRes.donations_received ?? []);
    } catch {
      // Quiet offline fallback; manual refresh button remains available
    } finally {
      setLoading(false);
    }
  }, [isCloudBacked, communityUnlocked]);

  useEffect(() => {
    void refreshCommunity();
  }, [refreshCommunity]);

  if (!communityUnlocked) {
    const def = MODULE_MAP.community;
    const target = Math.max(1, getEffectiveActionThreshold(def, powerMode));
    const current = Math.min(totalActionsCount, target);
    const pct = Math.min(100, Math.round((current / target) * 100));

    return (
      <div className="card-tactile p-6 text-center space-y-4">
        <div className="mx-auto flex justify-center">
          <PlanApeMascot mood="generous" outfit={activeOutfit} size="lg" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-700 dark:text-amber-300">
          <Lock className="h-3.5 w-3.5" />
          Stage {def.stage} Locked
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-text-primary">
            Community Inspiration &amp; Coin Support
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{def.description}</p>
        </div>
        <div className="mx-auto max-w-md rounded-2xl border border-border bg-bg-secondary/60 p-4 text-left space-y-2">
          <div className="flex justify-between text-xs font-extrabold">
            <span className="text-text-secondary">Unlock: {def.unlockHint}</span>
            <span className="font-mono text-accent-primary">
              {current}/{target} actions
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-card">
            <div className="h-full rounded-full bg-accent-primary" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to="/" className="btn-tactile-primary">
            <span>Keep Going on Today</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/settings" className="btn-tactile-secondary">
            <span>Power Mode</span>
          </Link>
        </div>
      </div>
    );
  }

  const handleEnableCloudBackup = async () => {
    setBackingUp(true);
    try {
      const { session } = await createAndDownloadAnonymousBackup();
      onUnlock();
      toast.success(`Anonymous cloud identity @${session.user.handle} ready!`);
      void refreshCommunity();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not connect anonymous cloud identity.');
    } finally {
      setBackingUp(false);
    }
  };

  if (!isCloudBacked) {
    return (
      <div className="card-tactile p-6 text-center space-y-4">
        <div className="mx-auto flex justify-center">
          <PlanApeMascot mood="generous" outfit={activeOutfit} size="lg" />
        </div>
        <h2 className="text-xl font-extrabold text-text-primary">
          Activate Your Cloud Identity to Join Community
        </h2>
        <p className="mx-auto max-w-md text-sm text-text-secondary">
          You&apos;re currently offline/guest. Create a 1-tap Anonymous E2EE Cloud Backup (or sign in with Google/Apple Email) to get your <span className="font-mono font-bold">@handle</span>, follow friends, and exchange 0% coin help.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            disabled={backingUp}
            onClick={() => void handleEnableCloudBackup()}
            className="btn-tactile-primary"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{backingUp ? 'Creating...' : 'Create Anonymous Cloud Backup'}</span>
          </button>
          <Link to="/login" className="btn-tactile-secondary">
            <span>Google / Apple Email Sign-In</span>
          </Link>
        </div>
      </div>
    );
  }

  const handleFollowSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = followInput.trim().replace(/^@/, '');
    if (!clean) return;
    setBusyKey('follow');
    try {
      await communityApi.follow(clean);
      toast.success(`Following @${clean}!`);
      setFollowInput('');
      void refreshCommunity();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : `Could not follow @${clean}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateBorrow = async (e: FormEvent) => {
    e.preventDefault();
    const amt = Number.parseInt(borrowAmount, 10);
    if (!Number.isFinite(amt) || amt < 5 || amt > MAX_BORROW_COINS) {
      onError();
      toast.error(`Borrow amount must be between 5 and ${MAX_BORROW_COINS} coins.`);
      return;
    }
    if (borrowReason.trim().length < 3) {
      onError();
      toast.error('Add a short reason (at least 3 characters, e.g. Healing Potion).');
      return;
    }
    setBusyKey('create-borrow');
    try {
      const res = await communityApi.createBorrowRequest({
        amount_coins: amt,
        reason: borrowReason.trim(),
      });
      setOpenBorrowRequest(res.request);
      setBorrowReason('');
      toast.success('Borrow request posted to the community board!');
      void refreshCommunity();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not post borrow request.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCancelBorrow = async (uuid: string) => {
    setBusyKey(`cancel-${uuid}`);
    try {
      await communityApi.cancelBorrowRequest(uuid);
      setOpenBorrowRequest(null);
      toast.success('Borrow request cancelled');
      void refreshCommunity();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not cancel request.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleLend = async (req: BorrowRequest) => {
    const remainingNeeded = Math.max(0, req.amount_coins - req.funded_coins);
    if (remainingNeeded <= 0) return;
    const amountToLend = Math.min(remainingNeeded, coins);
    if (amountToLend <= 0) {
      onError();
      toast.error('You have 0 coins available to lend right now.');
      return;
    }
    setBusyKey(`lend-${req.uuid}`);
    try {
      const res = await communityApi.lendCoins(req.uuid, amountToLend);
      hydrateRpgStats({ coins: res.coins_remaining });
      onCoinEarn();
      setMascotMood('generous', 2000);
      toast.success(`Lent ${amountToLend} 🪙 at 0% interest to @${req.borrower_handle}!`);
      void refreshCommunity();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not lend coins.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRepayLoan = async (loan: CoinLoan) => {
    const remaining = Math.max(0, loan.principal_coins - loan.repaid_coins);
    if (remaining <= 0) return;
    const payAmt = Math.min(remaining, coins);
    if (payAmt < 1) {
      onError();
      toast.error('You need at least 1 coin to make a repayment.');
      return;
    }
    setBusyKey(`repay-${loan.uuid}`);
    try {
      const res = await communityApi.repayLoan(loan.uuid, payAmt);
      hydrateRpgStats({ coins: res.coins_remaining });
      if (res.new_badges?.length) {
        appendBadges(res.new_badges);
      }
      onCoinEarn();
      toast.success(`Repaid loan to @${loan.lender_handle}!`);
      void refreshCommunity();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not repay loan.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDonate = async (e: FormEvent) => {
    e.preventDefault();
    const clean = donateHandle.trim().replace(/^@/, '');
    const amt = Number.parseInt(donateAmount, 10);
    if (!clean) {
      toast.error('Enter a recipient @handle.');
      return;
    }
    if (!Number.isFinite(amt) || amt < 1) {
      toast.error('Enter a coin amount above 0.');
      return;
    }
    if (amt > coins) {
      onError();
      toast.error(`Not enough coins (you have ${coins} 🪙).`);
      return;
    }

    setBusyKey('donate');
    try {
      const res = await communityApi.donateCoins({
        recipient_handle: clean,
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
      toast.success(`Donated ${amt} 🪙 to @${clean}! Earned +${res.rep_awarded} Rep+`);
      setDonateHandle('');
      setDonateNote('');
      void refreshCommunity();
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not send donation.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Status + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl border border-border bg-bg-card p-1">
          {(
            [
              { id: 'feed', label: 'Inspiration Feed', icon: Users },
              { id: 'borrow', label: 'Borrow & Donate', icon: HandCoins },
              { id: 'ledger', label: 'Ledger', icon: HeartHandshake },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all',
                  view === item.id
                    ? 'bg-accent-primary text-white shadow-sm'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="pill-stat font-mono text-amber-600 dark:text-amber-400">
            ✨ {repPlus} Rep+
          </span>
          <button
            type="button"
            onClick={() => void refreshCommunity()}
            disabled={loading}
            aria-label="Refresh community"
            className="rounded-xl border border-border bg-bg-card p-2 text-text-secondary hover:text-text-primary"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* VIEW 1: INSPIRATION FEED */}
      {view === 'feed' && (
        <div className="space-y-4">
          {storedReferrer && storedReferrer.toLowerCase() !== (user.handle || '').toLowerCase() && (
            <div className="card-tactile border-emerald-500/35 bg-emerald-500/10 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-text-primary">
                You were invited by <span className="font-mono font-extrabold text-accent-primary">@{storedReferrer}</span> — follow them to see their progress!
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyKey === 'follow-referrer'}
                  onClick={() => {
                    setBusyKey('follow-referrer');
                    void communityApi
                      .follow(storedReferrer)
                      .then(() => {
                        toast.success(`Following @${storedReferrer}!`);
                        clearStoredReferrer();
                        setStoredReferrer(null);
                        void refreshCommunity();
                      })
                      .catch((err) => {
                        onError();
                        toast.error(err instanceof Error ? err.message : `Could not follow @${storedReferrer}.`);
                      })
                      .finally(() => setBusyKey(null));
                  }}
                  className="btn-tactile-primary px-3 py-1.5 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Follow @{storedReferrer}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearStoredReferrer();
                    setStoredReferrer(null);
                  }}
                  aria-label="Dismiss referral prompt"
                  className="rounded-lg p-1 text-text-muted hover:text-text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleFollowSubmit} className="card-tactile p-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={followInput}
              onChange={(e) => setFollowInput(e.target.value)}
              placeholder="Follow an explorer by @handle (e.g. @swift-ape)"
              aria-label="Follow handle"
              className="flex-1 rounded-2xl border border-border bg-bg-primary px-3.5 py-2 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busyKey === 'follow' || !followInput.trim()}
                className="btn-tactile-primary px-4 py-2 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Follow</span>
              </button>
              {followInput.trim() && (
                <Link
                  to={`/u/${followInput.trim().replace(/^@/, '')}`}
                  className="btn-tactile-secondary px-3 py-2 text-xs"
                >
                  View Profile
                </Link>
              )}
            </div>
          </form>

          {feed.length === 0 ? (
            <div className="card-tactile p-8 text-center space-y-2">
              <div className="mx-auto flex justify-center">
                <PlanApeMascot mood="happy" outfit={activeOutfit} size="md" />
              </div>
              <h3 className="text-base font-extrabold text-text-primary">
                Your Inspiration Feed is Quiet
              </h3>
              <p className="text-xs text-text-secondary">
                Follow friends by their <span className="font-mono font-bold">@handle</span> above to celebrate their streaks, boss victories, badges &amp; acts of generosity!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {feed.map((item) => (
                <div key={item.id} className="card-tactile p-4 flex items-start gap-3">
                  <Link to={`/u/${item.actor.handle}`} className="shrink-0">
                    <PlanApeMascot
                      mood="cheering"
                      outfit={item.actor.active_outfit ?? 'starter'}
                      size="sm"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/u/${item.actor.handle}`}
                        className="text-sm font-extrabold text-text-primary hover:text-accent-primary"
                      >
                        {item.actor.name}{' '}
                        <span className="font-mono text-xs font-bold text-text-muted">
                          @{item.actor.handle} · Lvl {item.actor.level}
                        </span>
                      </Link>
                      <span className="text-[11px] font-semibold text-text-muted">
                        {formatRelativeTime(item.occurred_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-text-secondary">{item.title}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <ShareReferCard
            compact
            title="Invite Friends to PlanApe"
            subtitle="Grow your accountability squad — share your referral link so friends can join & follow you."
          />
        </div>
      )}

      {/* VIEW 2: BORROW REQUESTS BOARD & DONATE */}
      {view === 'borrow' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Post Borrow Request */}
            <div className="card-tactile p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-text-primary">
                  Request Coin Support (0% Interest)
                </h3>
                <p className="text-xs text-text-secondary">
                  Capped at {MAX_BORROW_COINS} 🪙 · 1 open request at a time · Auto-repays{' '}
                  {Math.round(AUTO_REPAY_RATE * 100)}% from future quest &amp; chest coin wins.
                </p>
              </div>

              {openBorrowRequest ? (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                      Your Active Borrow Request
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCancelBorrow(openBorrowRequest.uuid)}
                      disabled={busyKey === `cancel-${openBorrowRequest.uuid}`}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-500/10"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                  <p className="text-sm font-bold text-text-primary">
                    {openBorrowRequest.reason}
                  </p>
                  <p className="font-mono text-xs font-extrabold text-text-secondary">
                    Funded: {openBorrowRequest.funded_coins} / {openBorrowRequest.amount_coins} 🪙
                  </p>
                </div>
              ) : (
                <form onSubmit={handleCreateBorrow} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={5}
                      max={MAX_BORROW_COINS}
                      value={borrowAmount}
                      onChange={(e) => setBorrowAmount(e.target.value)}
                      aria-label="Borrow amount in coins"
                      className="w-28 rounded-xl border border-border bg-bg-primary px-3 py-2 font-mono text-sm font-extrabold text-text-primary focus:border-accent-primary focus:outline-none"
                    />
                    <span className="text-xs font-bold text-text-muted">
                      🪙 (5–{MAX_BORROW_COINS})
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={140}
                    value={borrowReason}
                    onChange={(e) => setBorrowReason(e.target.value)}
                    placeholder="Reason (e.g. Healing Potion to protect my 14-day streak)"
                    aria-label="Borrow reason"
                    required
                    className="w-full rounded-xl border border-border bg-bg-primary px-3.5 py-2 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-text-muted">
                      Starter gate: Lvl 2+ or 2+ actions (you: Lvl {level})
                    </span>
                    <button
                      type="submit"
                      disabled={busyKey === 'create-borrow'}
                      className="btn-tactile-primary px-4 py-2 text-xs"
                    >
                      Post Request
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Donate Coins for Rep+ */}
            <form onSubmit={handleDonate} className="card-tactile p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-text-primary flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <span>Donate Coins for Rep+</span>
                </h3>
                <p className="text-xs text-text-secondary">
                  Gift coins freely to lift another explorer up — earns permanent <span className="font-bold">Rep+</span> prestige!
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px]">
                <input
                  type="text"
                  value={donateHandle}
                  onChange={(e) => setDonateHandle(e.target.value)}
                  placeholder="Recipient @handle"
                  aria-label="Donate recipient handle"
                  required
                  className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, coins)}
                  value={donateAmount}
                  onChange={(e) => setDonateAmount(e.target.value)}
                  aria-label="Donate coins amount"
                  required
                  className="rounded-xl border border-border bg-bg-primary px-3 py-2 font-mono text-sm font-extrabold text-text-primary focus:border-accent-primary focus:outline-none"
                />
              </div>

              <input
                type="text"
                maxLength={120}
                value={donateNote}
                onChange={(e) => setDonateNote(e.target.value)}
                placeholder="Optional encouraging note (e.g. Keep that streak alive!)"
                aria-label="Donation note"
                className="w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
              />

              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                  Balance: {coins} 🪙
                </span>
                <button
                  type="submit"
                  disabled={busyKey === 'donate' || coins < 1}
                  className="btn-tactile-gold px-4 py-2 text-xs"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Gift</span>
                </button>
              </div>
            </form>
          </div>

          {/* Open Borrow Requests Board */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-text-primary">
              Community Borrow Requests ({requests.length})
            </h3>
            {requests.length === 0 ? (
              <div className="card-tactile p-6 text-center text-xs text-text-secondary">
                No open borrow requests right now. Everyone&apos;s Ape is well stocked!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {requests.map((req) => {
                  const remaining = Math.max(0, req.amount_coins - req.funded_coins);
                  const pct = Math.min(
                    100,
                    Math.round((req.funded_coins / Math.max(1, req.amount_coins)) * 100),
                  );
                  const isMine =
                    req.borrower_handle.toLowerCase() === (user.handle || '').toLowerCase();

                  return (
                    <div key={req.uuid} className="card-tactile p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/u/${req.borrower_handle}`}
                          className="flex items-center gap-2.5 group"
                        >
                          <PlanApeMascot
                            mood="happy"
                            outfit={req.borrower_outfit ?? 'starter'}
                            size="xs"
                          />
                          <div>
                            <p className="text-sm font-extrabold text-text-primary group-hover:text-accent-primary">
                              {req.borrower_name}
                            </p>
                            <p className="font-mono text-[11px] font-bold text-text-muted">
                              @{req.borrower_handle} · Lvl {req.borrower_level}
                            </p>
                          </div>
                        </Link>
                        <span className="font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400">
                          {req.funded_coins}/{req.amount_coins} 🪙
                        </span>
                      </div>

                      <p className="text-xs text-text-secondary">{req.reason}</p>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-bg-secondary">
                        <div
                          className="h-full rounded-full bg-accent-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-text-muted">
                          {formatRelativeTime(req.created_at)}
                        </span>
                        {!isMine && remaining > 0 && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDonateHandle(req.borrower_handle);
                                setDonateAmount(String(Math.min(25, remaining)));
                                toast(`Prefilled gift to @${req.borrower_handle}`);
                              }}
                              className="btn-tactile-secondary px-2.5 py-1.5 text-[11px]"
                            >
                              Donate (Rep+)
                            </button>
                            <button
                              type="button"
                              disabled={coins < 1 || busyKey === `lend-${req.uuid}`}
                              onClick={() => void handleLend(req)}
                              className="btn-tactile-primary px-3 py-1.5 text-[11px]"
                            >
                              Lend 0%
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: TRANSPARENT BORROW / LEND & DONATIONS LEDGER */}
      {view === 'ledger' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Loans Borrowed */}
            <div className="card-tactile p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-text-primary">
                  Borrowed by You ({loansBorrowed.length})
                </h3>
                <p className="text-xs text-text-muted">
                  25% of quest &amp; chest coins auto-repay active loans, or tap Repay Early.
                </p>
              </div>
              {loansBorrowed.length === 0 ? (
                <p className="text-xs text-text-secondary">No borrowed loans.</p>
              ) : (
                <div className="space-y-2.5">
                  {loansBorrowed.map((loan) => {
                    const remaining = Math.max(0, loan.principal_coins - loan.repaid_coins);
                    const pct = Math.min(
                      100,
                      Math.round((loan.repaid_coins / Math.max(1, loan.principal_coins)) * 100),
                    );
                    return (
                      <div
                        key={loan.uuid}
                        className="rounded-2xl border border-border bg-bg-secondary/40 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs font-extrabold">
                          <Link
                            to={`/u/${loan.lender_handle}`}
                            className="text-text-primary hover:text-accent-primary"
                          >
                            From @{loan.lender_handle}
                          </Link>
                          <span className="font-mono">
                            {loan.repaid_coins}/{loan.principal_coins} 🪙
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-bg-card">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold capitalize text-text-muted">
                            {loan.status}
                          </span>
                          {loan.status === 'active' && remaining > 0 && (
                            <button
                              type="button"
                              disabled={coins < 1 || busyKey === `repay-${loan.uuid}`}
                              onClick={() => void handleRepayLoan(loan)}
                              className="btn-tactile-primary px-3 py-1 text-[11px]"
                            >
                              Repay Early ({Math.min(remaining, coins)} 🪙)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Loans Lent */}
            <div className="card-tactile p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-text-primary">
                  Lent by You ({loansLent.length})
                </h3>
                <p className="text-xs text-text-muted">
                  0% interest support extended to peers.
                </p>
              </div>
              {loansLent.length === 0 ? (
                <p className="text-xs text-text-secondary">You haven&apos;t lent any coins yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {loansLent.map((loan) => {
                    const pct = Math.min(
                      100,
                      Math.round((loan.repaid_coins / Math.max(1, loan.principal_coins)) * 100),
                    );
                    return (
                      <div
                        key={loan.uuid}
                        className="rounded-2xl border border-border bg-bg-secondary/40 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs font-extrabold">
                          <Link
                            to={`/u/${loan.borrower_handle}`}
                            className="text-text-primary hover:text-accent-primary"
                          >
                            To @{loan.borrower_handle}
                          </Link>
                          <span className="font-mono">
                            {loan.repaid_coins}/{loan.principal_coins} 🪙 repaid
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-bg-card">
                          <div
                            className="h-full rounded-full bg-accent-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="block text-[11px] font-bold capitalize text-text-muted">
                          {loan.status} · {formatRelativeTime(loan.created_at)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Donations History */}
          <div className="card-tactile p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-text-primary">
              Donations &amp; Rep+ History
            </h3>
            {donationsSent.length === 0 && donationsReceived.length === 0 ? (
              <p className="text-xs text-text-secondary">
                No coin gifts sent or received yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {donationsSent.map((d) => (
                  <div
                    key={`sent-${d.uuid}`}
                    className="rounded-xl border border-border bg-bg-secondary/40 p-3 text-xs"
                  >
                    <p className="font-extrabold text-text-primary">
                      Sent {d.amount_coins} 🪙 → @{d.recipient_handle}
                    </p>
                    <p className="mt-0.5 text-amber-600 dark:text-amber-400 font-bold">
                      +{d.rep_awarded} Rep+ earned
                    </p>
                    {d.note && <p className="mt-1 text-text-secondary">&ldquo;{d.note}&rdquo;</p>}
                  </div>
                ))}
                {donationsReceived.map((d) => (
                  <div
                    key={`recv-${d.uuid}`}
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs"
                  >
                    <p className="font-extrabold text-text-primary">
                      Received {d.amount_coins} 🪙 from @{d.donor_handle}
                    </p>
                    {d.note && <p className="mt-1 text-text-secondary">&ldquo;{d.note}&rdquo;</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
