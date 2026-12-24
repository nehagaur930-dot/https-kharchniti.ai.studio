export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const cap = (
      window as unknown as {
        Capacitor?: { isNativePlatform?: () => boolean };
      }
    ).Capacitor;
    return Boolean(cap?.isNativePlatform?.());
  } catch {
    return false;
  }
}

const DEFAULT_API_BASE = 'https://https-kharchniti-ai-studio.onrender.com';

export function getApiUrl(path: string): string {
  const configured =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL)
      : '';
  const base = configured.trim() || (isNativeApp() ? DEFAULT_API_BASE : '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base.replace(/\/+$/, '')}${cleanPath}`;
}
