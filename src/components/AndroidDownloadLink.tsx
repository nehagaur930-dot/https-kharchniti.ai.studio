import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

export const ANDROID_APK_URL =
  'https://github.com/nehagaur930-dot/https-kharchniti.ai.studio/releases/latest';

interface AndroidDownloadLinkProps {
  variant?: 'card' | 'sidebar';
}

export function AndroidDownloadLink({ variant = 'card' }: AndroidDownloadLinkProps) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.startsWith('android-app://');
      if (isStandalone) {
        setHidden(true);
      }
    } catch {
      // Leave link visible if matchMedia is unavailable
    }
  }, []);

  if (hidden) return null;

  if (variant === 'sidebar') {
    return (
      <a
        href={ANDROID_APK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Download Android App</span>
      </a>
    );
  }

  return (
    <a
      href={ANDROID_APK_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/35 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
    >
      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Download Android App (.apk)</span>
    </a>
  );
}
