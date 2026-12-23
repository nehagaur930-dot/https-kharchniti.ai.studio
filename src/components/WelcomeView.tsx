import { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';

interface WelcomeViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAccept: () => void;
}

export function WelcomeView({ theme, onToggleTheme, onAccept }: WelcomeViewProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        onAccept();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onAccept]);

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col pt-safe pb-safe">
      <header className="px-4 sm:px-6 h-14 flex items-center justify-end">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="min-h-[40px] min-w-[40px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-heading"
          className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 sm:p-8 shadow-sm text-center space-y-6"
        >
          <div className="flex justify-center">
            <img
              src="/pwa-192x192.png"
              alt="KharchNiti logo"
              className="w-16 h-16 rounded-2xl shadow-sm"
            />
          </div>

          <div className="space-y-2.5">
            <h1
              id="welcome-heading"
              className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-snug"
            >
              Sachin Gaud ke app mein aane ke liye dhanyavaad!
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              KharchNiti mein aapka swagat hai.
            </p>
          </div>

          <button
            type="button"
            onClick={onAccept}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-base font-semibold transition-all cursor-pointer shadow-sm"
          >
            Okay
          </button>
        </section>
      </main>
    </div>
  );
}
