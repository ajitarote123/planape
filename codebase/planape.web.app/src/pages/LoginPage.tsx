import { useState } from 'react';
import { ArrowLeft, Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import planapeLogo from '@/assets/images/planape-logo.svg';
import { isAppleEmail } from '@/lib/appleEmail';
import { useAuthStore } from '@/store/authStore';

export function LoginPage() {
  const navigate = useNavigate();
  const { loginWithGoogle, loginWithAppleEmail, isLoading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);

  const emailHasInput = email.trim().length > 0;
  const emailValidApple = isAppleEmail(email);

  const handleGoogle = async () => {
    try {
      await loginWithGoogle();
      toast.success('Signed in & synced!');
      navigate('/');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in failed';
      toast.error(msg);
    }
  };

  const handleAppleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailValidApple) {
      toast.error('Use Google Sign-In for Gmail/other emails, or enter an @icloud.com / @me.com / @mac.com email.');
      return;
    }

    try {
      const { verificationSent } = await loginWithAppleEmail(email, password, isRegister);
      if (verificationSent) {
        toast.success('Verification email sent! Verify your Apple inbox, then sign in.');
        setIsRegister(false);
        return;
      }
      toast.success('Signed in with Apple email!');
      navigate('/');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in failed';
      toast.error(msg);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center">
      <div className="rounded-2xl border border-border bg-bg-card p-6 shadow-lg">
        <div className="flex items-center gap-3">
          <img src={planapeLogo} alt="PlanApe" className="h-10 w-10 rounded-xl" />
          <div>
            <h1 className="text-lg font-extrabold">Sync Your PlanApe</h1>
            <p className="text-xs text-text-secondary">
              Back up tasks, streaks & cashbook across devices.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={handleGoogle}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-accent-primary px-4 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          <span>Continue with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-text-muted">
          <div className="h-px flex-1 bg-border" />
          <span>Apple / iCloud Email Only</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={handleAppleEmailSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-text-secondary">
              iPhone / Apple Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-text-muted" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@icloud.com"
                className="w-full rounded-xl border border-border bg-bg-primary py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent-primary"
              />
            </div>
            {emailHasInput && !emailValidApple && (
              <p className="mt-1 text-[11px] text-amber-500">
                Only @icloud.com, @me.com, @mac.com, or @privaterelay.appleid.com allowed here. Use Google Sign-In above for other emails.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-text-secondary">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-text-muted" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-border bg-bg-primary py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent-primary"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || (emailHasInput && !emailValidApple)}
            className="w-full rounded-xl border border-border bg-bg-secondary px-4 py-2.5 text-sm font-bold hover:opacity-90 disabled:opacity-50"
          >
            {isRegister ? 'Create Apple-Email Account' : 'Sign In with Apple Email'}
          </button>

          <button
            type="button"
            onClick={() => setIsRegister((prev) => !prev)}
            className="w-full text-center text-xs font-semibold text-text-secondary hover:text-text-primary"
          >
            {isRegister ? 'Already registered? Sign in' : 'New iPhone user? Register with iCloud email'}
          </button>
        </form>

        <Link
          to="/"
          className="mt-5 flex items-center justify-center gap-1.5 text-xs font-semibold text-text-muted hover:text-text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Continue offline as Guest</span>
        </Link>
      </div>
    </div>
  );
}
