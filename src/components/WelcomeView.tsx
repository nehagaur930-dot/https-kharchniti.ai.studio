import { useEffect } from 'react';
import { ArrowRight, CalendarCheck, Moon, ReceiptIndianRupee, Sun, Users } from 'lucide-react';

interface WelcomeViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAccept: () => void;
}

const HIGHLIGHTS = [
  {
    icon: ReceiptIndianRupee,
    title: 'English & Hinglish Smart Add',
    detail: 'Type "chai 20 cash" or "kal auto 80 upi" and save in one tap.',
  },
  {
    icon: Users,
    title: 'Udhaar & Instant Bill Split',
    detail: 'Track lend/borrow, split group bills, and copy polite reminders.',
  },
  {
    icon: CalendarCheck,
    title: 'Safe Daily Limit & Fixed Bills',
    detail: 'Track streaks, no-spend days, rent, recharge, and monthly budgets offline.',
  },
];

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
      <header className="px-4 sm:px-8 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/pwa-192x192.png"
            alt="KharchNiti logo"
            className="w-7 h-7 rounded-lg"
          />
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            KharchNiti
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="min-h-[44px] min-w-[44px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-heading"
          className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm"
        >
          {/* Deep emerald fintech welcome banner */}
          <div className="bg-gradient-to-br from-emerald-700 via-emerald-700 to-teal-800 px-6 sm:px-7 pt-7 pb-6 text-white">
            <img
              src="/pwa-192x192.png"
              alt="KharchNiti"
              className="w-12 h-12 rounded-2xl border border-white/20 mb-4"
            />
            <h1
              id="welcome-heading"
              className="text-2xl font-bold tracking-tight leading-snug text-balance"
            >
              Sachin Gaud ke app mein aane ke liye dhanyavaad!
            </h1>
            <p className="text-sm text-emerald-100/90 mt-1.5 leading-relaxed">
              KharchNiti mein aapka swagat hai — apna daily hisab-kitab aasaan banayein.
            </p>
          </div>

          {/* Crisp feature list & CTA */}
          <div className="px-6 sm:px-7 py-6 space-y-6">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 py-3.5 first:pt-0 last:pb-0"
                  >
                    <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onAccept}
              className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-base font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>Okay</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <footer className="px-4 pb-4 text-center text-xs text-slate-400 dark:text-slate-500">
        Made by Sachin Gaud
      </footer>
    </div>
  );
}
