import { useEffect, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { Loader2, LogOut, MailCheck, Moon, RefreshCw, Sun } from 'lucide-react';

interface VerifyEmailViewProps {
  user: User;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onVerified: () => void;
  onSignOut: () => void;
}

export function VerifyEmailView({
  user,
  theme,
  onToggleTheme,
  onVerified,
  onSignOut,
}: VerifyEmailViewProps) {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleCheckVerified() {
    setError(null);
    setMessage(null);
    setChecking(true);
    try {
      await user.reload();
      if (user.emailVerified) {
        await user.getIdToken(true);
        onVerified();
      } else {
        setError('Your email is not verified yet. Please open the link we sent and try again.');
      }
    } catch {
      setError('Could not check verification status right now. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  async function handleResend() {
    setError(null);
    setMessage(null);
    setResending(true);
    try {
      await sendEmailVerification(user);
      setCooldown(45);
      setMessage('A new verification link has been sent. Please check your inbox or spam folder.');
    } catch (err) {
      const code = (err as { code?: string } | null)?.code || '';
      if (code === 'auth/too-many-requests') {
        setError('Please wait a minute before requesting another email.');
      } else {
        setError('Could not resend verification email right now. Please try again.');
      }
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col pt-safe pb-safe">
      <header className="px-4 sm:px-8 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/pwa-192x192.png" alt="KharchNiti logo" className="w-7 h-7 rounded-lg" />
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            KharchNiti
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <section className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto inline-flex items-center justify-center">
            <MailCheck className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Verify your email
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              We sent a verification link to{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100 break-all">
                {user.email}
              </span>
              . Open it to activate your private cloud account (also check Spam/Junk).
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleCheckVerified()}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {checking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>I&apos;ve Verified — Continue</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={resending || cooldown > 0}
              onClick={() => void handleResend()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 disabled:opacity-55 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              {resending
                ? 'Sending...'
                : cooldown > 0
                  ? `Resend email in ${cooldown}s`
                  : 'Resend verification email'}
            </button>
          </div>

          {message && (
            <p
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-xl px-3.5 py-2.5 leading-relaxed"
              role="status"
            >
              {message}
            </p>
          )}

          {error && (
            <p
              className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl px-3.5 py-2.5 leading-relaxed"
              role="alert"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Use a different account</span>
          </button>
        </section>
      </main>
    </div>
  );
}
