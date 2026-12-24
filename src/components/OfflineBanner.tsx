import { Loader2, RefreshCw, WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
  checking: boolean;
  onRetry: () => void;
}

export function OfflineBanner({ isOnline, checking, onRetry }: OfflineBannerProps) {
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-600 dark:bg-amber-700 text-white px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs"
    >
      <div className="flex items-center gap-2 min-w-0">
        <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        <p className="font-medium leading-snug">
          No internet — turn on Mobile Data or Wi-Fi to sync.
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={checking}
        className="min-h-[32px] px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 active:bg-white/35 disabled:opacity-60 text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        {checking ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            <span>Checking</span>
          </>
        ) : (
          <>
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </>
        )}
      </button>
    </div>
  );
}

interface OfflinePromptCardProps {
  checking: boolean;
  onRetry: () => void;
  onContinueOffline?: () => void;
  canContinueOffline?: boolean;
}

export function OfflinePromptCard({
  checking,
  onRetry,
  onContinueOffline,
  canContinueOffline = false,
}: OfflinePromptCardProps) {
  return (
    <div
      className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 pt-safe pb-safe"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="offline-heading"
    >
      <section className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-sm text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 mx-auto inline-flex items-center justify-center">
          <WifiOff className="w-8 h-8" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h1
            id="offline-heading"
            className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            No Internet Connection
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Please turn on Mobile Data or Wi-Fi to sign in and sync your expenses.
            {canContinueOffline ? ' You can also view your saved entries offline.' : ''}
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={checking}
            onClick={onRetry}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {checking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Checking connection...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Retry Connection</span>
              </>
            )}
          </button>

          {canContinueOffline && onContinueOffline && (
            <button
              type="button"
              onClick={onContinueOffline}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              View Saved Expenses Offline
            </button>
          )}
        </div>

        <p className="text-xs text-slate-400 dark:text-slate-500">
          Your saved data stays safe on this device.
        </p>
      </section>
    </div>
  );
}
