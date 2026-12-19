import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Mail,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { EncryptedVaultUnlockModal } from '@/components/auth/EncryptedVaultUnlockModal';
import { PlanApeLogo } from '@/components/common/PlanApeLogo';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { APPLE_EMAIL_DOMAINS, isAppleEmail } from '@/lib/appleEmail';
import { parsePlanApeBackupFile } from '@/lib/backupFile';
import { cn } from '@/lib/cn';
import {
  isInAppBrowser,
  sendApplePasswordReset,
  signInWithAppleEmail,
  signInWithGoogle,
} from '@/lib/firebase';
import { copyTextToClipboard } from '@/lib/format';
import { getStoredReferrer } from '@/lib/share';
import {
  inspectLocalGuestActivity,
  linkOrSignInWithFirebaseToken,
  restoreFromPlanApeBackup,
} from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';

export function LoginPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const activeSkin = useThemeStore((s) => s.activeSkin);
  const { onUnlock, onError } = useSoundEffects();

  const [appleOpen, setAppleOpen] = useState(false);
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'google' | 'apple' | 'reset' | 'restore' | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [guestInfo, setGuestInfo] = useState<{
    hasCustomData: boolean;
    isOwnedByPreviousCloudUser: boolean;
    totalItems: number;
  }>({ hasCustomData: false, isOwnedByPreviousCloudUser: false, totalItems: 0 });
  const [mergePrompt, setMergePrompt] = useState<{
    provider: 'google' | 'apple';
    idToken?: string;
  } | null>(null);
  const [vaultUnlock, setVaultUnlock] = useState<{
    open: boolean;
    skippedCount: number;
    handle: string;
  }>({ open: false, skippedCount: 0, handle: '' });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isUpgradingAnonymous = isCloudBacked && user.auth_source === 'anonymous';
  const emailTrimmed = email.trim();
  const showNonAppleHint = emailTrimmed.includes('@') && !isAppleEmail(emailTrimmed);
  const inAppBrowser = isInAppBrowser();
  const storedReferrer = getStoredReferrer();

  useEffect(() => {
    void inspectLocalGuestActivity().then(setGuestInfo);
  }, []);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const finishFirebaseAuth = async (idToken: string, mergeLocalGuest: boolean) => {
    const res = await linkOrSignInWithFirebaseToken(idToken, { mergeLocalGuest });
    onUnlock();
    toast.success(
      res.linked_anonymous
        ? `Upgraded @${res.user.handle} to cloud sync!`
        : `Signed in as @${res.user.handle}`,
    );
    const skipped = res.syncResult?.skippedUndecryptableCount ?? 0;
    if (skipped > 0) {
      setVaultUnlock({ open: true, skippedCount: skipped, handle: res.user.handle });
      return;
    }
    navigate('/', { replace: true });
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setBusy('google');
    try {
      const authRes = await signInWithGoogle();
      if (authRes.redirected || !authRes.idToken) {
        return;
      }

      if (!isUpgradingAnonymous && guestInfo.hasCustomData) {
        setMergePrompt({ provider: 'google', idToken: authRes.idToken });
        return;
      }

      await finishFirebaseAuth(authRes.idToken, false);
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleAppleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;

    if (!isAppleEmail(emailTrimmed)) {
      onError();
      toast.error(
        'Email & Password is only for Apple emails (@icloud.com, @me.com, @mac.com, @privaterelay.appleid.com). Use Google Sign-In above!',
      );
      return;
    }

    if (password.length < 6) {
      onError();
      toast.error('Password must be at least 6 characters.');
      return;
    }

    setBusy('apple');
    setVerificationNotice(null);
    try {
      const result = await signInWithAppleEmail(emailTrimmed, password, mode === 'register');
      if (result.verificationSent || !result.idToken) {
        setVerificationNotice(
          `Verification email sent to ${emailTrimmed}. Open the link in Apple Mail, then sign in here.`,
        );
        toast.success('Verification email sent!');
        setMode('signin');
        return;
      }

      if (!isUpgradingAnonymous && guestInfo.hasCustomData) {
        setMergePrompt({ provider: 'apple', idToken: result.idToken });
        return;
      }

      await finishFirebaseAuth(result.idToken, false);
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Apple email sign-in failed.');
    } finally {
      setBusy(null);
    }
  };

  const handlePasswordReset = async () => {
    if (!emailTrimmed) {
      toast.error('Enter your Apple email address first.');
      return;
    }
    setBusy('reset');
    try {
      await sendApplePasswordReset(emailTrimmed);
      toast.success(`Password reset link sent to ${emailTrimmed}`);
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(null);
    }
  };

  const handleRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy('restore');
    try {
      const raw = await file.text();
      const backup = parsePlanApeBackupFile(raw);
      const res = await restoreFromPlanApeBackup(backup);
      onUnlock();
      toast.success(
        res.cloudRestored
          ? `Restored @${res.handle} and synced encrypted cloud data!`
          : `Restored local keys & snapshot for @${res.handle}.`,
      );
      navigate('/', { replace: true });
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not restore .planape file.');
    } finally {
      setBusy(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleMergeChoice = async (merge: boolean) => {
    if (!mergePrompt?.idToken) {
      setMergePrompt(null);
      return;
    }
    const token = mergePrompt.idToken;
    setMergePrompt(null);
    setBusy(mergePrompt.provider);
    try {
      await finishFirebaseAuth(token, merge);
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Could not finish sign-in.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <button
        type="button"
        onClick={handleBack}
        className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-extrabold text-text-secondary hover:bg-bg-secondary hover:text-text-primary transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      <div className="card-tactile p-5 sm:p-6 space-y-4">
        <div className="text-center space-y-2">
          <div className="mx-auto flex justify-center">
            <PlanApeLogo
              mood="happy"
              outfit={activeOutfit}
              skin={activeSkin}
              size="lg"
              showWordmark={false}
            />
          </div>
          <h1 className="text-2xl font-extrabold text-text-primary">
            {isUpgradingAnonymous ? 'Link Your Account' : 'Sign In & Sync'}
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            End-to-end encrypted across devices. Zero passwords needed for Google or .planape backups.
          </p>
          {storedReferrer && (
            <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <span>Invited by @{storedReferrer}</span>
            </p>
          )}
        </div>

        {inAppBrowser && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-900 dark:text-amber-200 space-y-2">
            <p className="font-bold flex items-center gap-1.5">
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>In-App Browser Detected</span>
            </p>
            <p className="text-sm">
              Google blocks sign-in inside WhatsApp/Instagram browsers. Open PlanApe in Chrome or Safari.
            </p>
            <button
              type="button"
              onClick={() => {
                void copyTextToClipboard(window.location.href).then((ok) =>
                  ok ? toast.success('Link copied! Paste in Chrome or Safari.') : null,
                );
              }}
              className="btn-tactile-secondary w-full py-2 text-sm"
            >
              <Copy className="h-4 w-4" />
              <span>Copy Link to Open in Browser</span>
            </button>
          </div>
        )}

        {isUpgradingAnonymous && (
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-sm font-semibold text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Upgrading <span className="font-mono font-extrabold">@{user.handle}</span> — all your tasks, habits, coins &amp; keys stay intact!
            </span>
          </div>
        )}

        {/* Primary Google Sign-In */}
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleGoogleSignIn()}
          className="btn-tactile-primary w-full py-3.5 text-base"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          <span>{busy === 'google' ? 'Connecting Google...' : 'Continue with Google'}</span>
        </button>

        {/* Restore .planape Shortcut right above the fold */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".planape,.json,application/json,*/*"
          onChange={(e) => void handleRestoreFile(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => fileInputRef.current?.click()}
          className="btn-tactile-secondary w-full py-3 text-sm"
        >
          <Upload className="h-4 w-4" />
          <span>
            {busy === 'restore' ? 'Restoring...' : 'Restore from .planape Key File'}
          </span>
        </button>

        {/* Collapsible Apple Email Sign-In so mobile keeps primary buttons above fold */}
        <div className="border-t border-border pt-3 space-y-3">
          <button
            type="button"
            onClick={() => setAppleOpen((v) => !v)}
            aria-expanded={appleOpen}
            className="w-full flex items-center justify-between rounded-2xl border border-border bg-bg-secondary/60 px-4 py-3 text-sm font-extrabold text-text-primary hover:bg-bg-secondary transition-colors"
          >
            <span className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-accent-primary" />
              <span>Use Apple / iPhone Email</span>
            </span>
            {appleOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {appleOpen && (
            <div className="space-y-3 pt-1">
              <p className="text-sm text-text-secondary">
                Strictly for Apple Mail ({APPLE_EMAIL_DOMAINS.map((d) => `@${d}`).join(', ')}). Everyone else: use Google above.
              </p>

              {verificationNotice && (
                <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm font-bold text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{verificationNotice}</span>
                </div>
              )}

              <form onSubmit={handleAppleEmailSubmit} className="space-y-3">
                <div className="inline-flex w-full rounded-xl border border-border bg-bg-secondary p-1">
                  <button
                    type="button"
                    onClick={() => setMode('signin')}
                    className={cn(
                      'flex-1 rounded-lg py-2 text-sm font-extrabold transition-colors',
                      mode === 'signin'
                        ? 'bg-bg-card text-text-primary shadow-sm'
                        : 'text-text-muted',
                    )}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className={cn(
                      'flex-1 rounded-lg py-2 text-sm font-extrabold transition-colors',
                      mode === 'register'
                        ? 'bg-bg-card text-text-primary shadow-sm'
                        : 'text-text-muted',
                    )}
                  >
                    Create Account
                  </button>
                </div>

                <div>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@icloud.com"
                    aria-label="Apple email address"
                    required
                    className="w-full rounded-2xl border border-border bg-bg-primary px-3.5 py-3 text-base sm:text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
                  />
                  {showNonAppleHint && (
                    <p className="mt-1.5 flex items-start gap-1.5 text-sm font-bold text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Non-Apple email detected. Use &ldquo;Continue with Google&rdquo; above or an @icloud.com / @me.com / @mac.com email.
                      </span>
                    </p>
                  )}
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min 6 characters)"
                    aria-label="Password"
                    minLength={6}
                    required
                    className="w-full rounded-2xl border border-border bg-bg-primary pl-3.5 pr-11 py-3 text-base sm:text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-text-muted hover:text-text-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {mode === 'signin' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void handlePasswordReset()}
                      className="text-sm font-bold text-accent-primary hover:underline"
                    >
                      {busy === 'reset' ? 'Sending...' : 'Forgot password?'}
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy !== null}
                  className="btn-tactile-secondary w-full py-3 text-sm"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>
                    {busy === 'apple'
                      ? 'Authenticating...'
                      : mode === 'register'
                        ? 'Verify & Create Account'
                        : 'Sign In with Apple Email'}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>

        <Link
          to="/"
          className="block pt-1 text-center text-sm font-bold text-text-muted hover:text-text-primary"
        >
          Continue offline as Local Guest →
        </Link>
      </div>

      {/* Local Guest Merge vs Clean Switch Confirmation Sheet */}
      {mergePrompt && (
        <div className="sheet-backdrop z-[108]" role="dialog" aria-modal="true" aria-label="Local items found">
          <div className="sheet-panel space-y-4">
            <h2 className="text-lg font-extrabold text-text-primary">Keep Local Guest Items?</h2>
            <p className="text-sm text-text-secondary">
              You have {guestInfo.totalItems} item(s) saved locally on this phone. Would you like to merge them into your cloud account or start cleanly with your cloud account?
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleMergeChoice(true)}
                className="btn-tactile-primary w-full py-3 text-sm"
              >
                Merge Local Items Into Account
              </button>
              <button
                type="button"
                onClick={() => void handleMergeChoice(false)}
                className="btn-tactile-secondary w-full py-3 text-sm"
              >
                Switch Cleanly (Discard Local Guest)
              </button>
            </div>
          </div>
        </div>
      )}

      <EncryptedVaultUnlockModal
        open={vaultUnlock.open}
        skippedCount={vaultUnlock.skippedCount}
        handle={vaultUnlock.handle}
        onClose={() => {
          setVaultUnlock({ open: false, skippedCount: 0, handle: '' });
          navigate('/', { replace: true });
        }}
        onUnlocked={() => {
          setVaultUnlock({ open: false, skippedCount: 0, handle: '' });
          navigate('/', { replace: true });
        }}
      />
    </div>
  );
}
