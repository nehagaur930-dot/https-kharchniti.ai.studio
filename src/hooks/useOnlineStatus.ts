import { useCallback, useEffect, useState } from 'react';

export interface NetworkStatus {
  isOnline: boolean;
  checking: boolean;
  checkConnection: () => Promise<boolean>;
}

export function useOnlineStatus(): NetworkStatus {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [checking, setChecking] = useState(false);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined') return true;
    setChecking(true);
    try {
      if (!navigator.onLine) {
        setIsOnline(false);
        return false;
      }
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(`/manifest.webmanifest?ping=${Date.now()}`, {
          method: 'HEAD',
          cache: 'no-store',
          signal: controller.signal,
        });
        const ok = res.ok || res.type === 'opaque';
        setIsOnline(ok);
        return ok;
      } finally {
        window.clearTimeout(timeout);
      }
    } catch {
      const fallback = typeof navigator !== 'undefined' ? navigator.onLine : false;
      setIsOnline(fallback ? false : false);
      return false;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return { isOnline, checking, checkConnection };
}
