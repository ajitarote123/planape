import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { PlanApeMascot } from '@/components/mascot/PlanApeMascot';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { APPLE_EMAIL_DOMAINS, isAppleEmail } from '@/lib/appleEmail';
import { parsePlanApeBackupFile } from '@/lib/backupFile';
import { cn } from '@/lib/cn';
import { signInWithAppleEmail, signInWithGoogle } from '@/lib/firebase';
import { linkOrSignInWithFirebaseToken, restoreFromPlanApeBackup } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';

export function LoginPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const activeOutfit = useThemeStore((s) => s.activeOutfit);
  const { onUnlock, onError } = useSoundEffects();

  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'google' | 'apple' | 'restore' | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isUpgradingAnonymous = isCloudBacked && user.auth_source === 'anonymous';
  const emailTrimmed = email.trim();
  const showNonAppleHint = emailTrimmed.includes('@') && !isAppleEmail(emailTrimmed);

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setBusy('google');
    try {
      const idToken = await signInWithGoogle();
      const res = await linkOrSignInWithFirebaseToken(idToken);
      onUnlock();
      toast.success(
        res.linked_anonymous
          ? `Upgraded @${res.user.handle} to Google sync!`
          : `Signed in as @${res.user.handle}`,
      );
      navigate('/', { replace: true });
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
        'Email & Password is strictly for Apple emails (@icloud.com, @me.com, @mac.com, @privaterelay.appleid.com). Use Google Sign-In above!',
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
          `Verification email sent to ${emailTrimmed}. Open the link in your Apple Mail inbox, then sign in here!`,
        );
        toast.success('Verification email sent!');
        setMode('signin');
        return;
      }

      const res = await linkOrSignInWithFirebaseToken(result.idToken);
      onUnlock();
      toast.success(
        res.linked_anonymous
          ? `Upgraded @${res.user.handle} with Apple email!`
          : `Welcome back, @${res.user.handle}!`,
      );
      navigate('/', { replace: true });
    } catch (err) {
      onError();
      toast.error(err instanceof Error ? err.message : 'Apple email sign-in failed.');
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

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Link
        to="/settings"
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Settings</span>
      </Link>

      <div className="card-tactile p-5 sm:p-6 space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto flex justify-center">
            <PlanApeMascot mood="happy" outfit={activeOutfit} size="lg" />
          </div>
          <h1 className="text-2xl font-extrabold text-text-primary">
            {isUpgradingAnonymous ? 'Link Your Account' : 'Sign In & Sync'}
          </h1>
          <p className="text-xs text-text-secondary">
            End-to-end encrypted across devices. Zero passwords needed for Google or anonymous backups.
          </p>
        </div>

        {isUpgradingAnonymous && (
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Upgrading <span className="font-mono font-extrabold">@{user.handle}</span> — all your existing tasks, habits, coins, streaks &amp; E2EE keys stay intact!
            </span>
          </div>
        )}

        {/* Primary Google Sign-In */}
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleGoogleSignIn()}
          className="btn-tactile-primary w-full py-3 text-sm"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          <span>{busy === 'google' ? 'Connecting Google...' : 'Continue with Google'}</span>
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border" />
          <span className="mx-3 shrink text-[11px] font-extrabold uppercase tracking-wider text-text-muted">
            Or Apple / iPhone Email
          </span>
          <div className="flex-grow border-t border-border" />
        </div>

        {/* Apple-Domain Email Guidance */}
        <div className="rounded-2xl border border-border bg-bg-secondary/60 p-3 text-xs text-text-secondary space-y-1">
          <p className="font-extrabold text-text-primary flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 text-accent-primary" />
            <span>Apple-Domain Email Only</span>
          </p>
          <p>
            Email &amp; Password sign-in is strictly reserved for Apple Mail users ({APPLE_EMAIL_DOMAINS.map((d) => `@${d}`).join(', ')}). Everyone else: please use Google Sign-In above.
          </p>
        </div>

        {verificationNotice && (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{verificationNotice}</span>
          </div>
        )}

        <form onSubmit={handleAppleEmailSubmit} className="space-y-3">
          <div className="inline-flex w-full rounded-xl border border-border bg-bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={cn(
                'flex-1 rounded-lg py-1.5 text-xs font-extrabold transition-colors',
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
                'flex-1 rounded-lg py-1.5 text-xs font-extrabold transition-colors',
                mode === 'register'
                  ? 'bg-bg-card text-text-primary shadow-sm'
                  : 'text-text-muted',
              )}
            >
              Create Apple Email Account
            </button>
          </div>

          <div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@icloud.com"
              aria-label="Apple email address"
              required
              className="w-full rounded-2xl border border-border bg-bg-primary px-3.5 py-2.5 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
            />
            {showNonAppleHint && (
              <p className="mt-1.5 flex items-start gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  Non-Apple email detected. Please tap &ldquo;Continue with Google&rdquo; above or enter an @icloud.com / @me.com / @mac.com / @privaterelay.appleid.com email.
                </span>
              </p>
            )}
          </div>

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            aria-label="Password"
            minLength={6}
            required
            className="w-full rounded-2xl border border-border bg-bg-primary px-3.5 py-2.5 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
          />

          <button
            type="submit"
            disabled={busy !== null}
            className="btn-tactile-secondary w-full py-2.5 text-sm"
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

        {/* .planape Restore Shortcut */}
        <div className="border-t border-border pt-4 flex flex-col gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".planape,application/json"
            onChange={(e) => void handleRestoreFile(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-bg-secondary/60 px-3 py-2 text-xs font-extrabold text-text-secondary hover:text-text-primary"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>
              {busy === 'restore' ? 'Restoring...' : 'Restore from .planape Identity File'}
            </span>
          </button>

          <Link
            to="/"
            className="text-center text-xs font-bold text-text-muted hover:text-text-primary"
          >
            Continue offline as Local Guest →
          </Link>
        </div>
      </div>
    </div>
  );
}
