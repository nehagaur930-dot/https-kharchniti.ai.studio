import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ANDROID_APK_URL } from './AndroidDownloadLink';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide when already launched as an installed standalone app
  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  }

  const buttonNode = (() => {
    if (variant === 'sidebar') {
      return (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full min-h-[40px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70 transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      );
    }

    if (variant === 'card') {
      return (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Install on Phone</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install KharchNiti app"
        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Install</span>
      </button>
    );
  })();

  return (
    <>
      {buttonNode}

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Install KharchNiti on your phone"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGuide(false);
            }}
          >
            <div className="w-full sm:max-w-sm bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 max-h-[90dvh] overflow-y-auto shadow-xl animate-slide-up pb-safe">
              <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" aria-hidden="true" />
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="KharchNiti icon"
                    className="w-11 h-11 rounded-xl shrink-0"
                  />
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Install KharchNiti
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Launch directly from your home screen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install guide"
                  className="min-h-[38px] min-w-[38px] rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <li className="flex gap-2.5">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">1.</span>
                    <span>Open this page in <strong>Safari</strong> on your iPhone or iPad.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">2.</span>
                    <span>Tap the <strong>Share</strong> icon in the toolbar.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">3.</span>
                    <span>Scroll down and select <strong>Add to Home Screen</strong>.</span>
                  </li>
                </ol>
              ) : (
                <div className="space-y-4">
                  <a
                    href={ANDROID_APK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Download Android App (.apk)</span>
                  </a>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Or install directly from Chrome:
                    </p>
                    <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      <li className="flex gap-2.5">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">1.</span>
                        <span>Open this link in <strong>Chrome</strong> on your Android phone.</span>
                      </li>
                      <li className="flex gap-2.5">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">2.</span>
                        <span>Tap the top-right <strong>menu (⋮)</strong> button.</span>
                      </li>
                      <li className="flex gap-2.5">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">3.</span>
                        <span>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span>
                      </li>
                    </ol>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
