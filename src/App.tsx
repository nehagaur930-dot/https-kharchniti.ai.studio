import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Database,
  LayoutDashboard,
  ListOrdered,
  Moon,
  PieChart,
  Plus,
  PlusCircle,
  Sun,
} from 'lucide-react';
import type {
  AiInsightsReport,
  AppView,
  Expense,
  ParsedExpenseDraft,
  ToastMessage,
} from './types';
import { generateSampleExpenses } from './constants';
import { buildInsightsPayload } from './utils/analytics';
import {
  exportExpensesToCSV,
  formatINR,
  loadBudget,
  loadExpenses,
  loadInsights,
  loadSampleActive,
  loadTheme,
  saveBudget,
  saveExpenses,
  saveInsights,
  saveSampleActive,
  saveTheme,
} from './utils/storage';
import { DashboardView } from './components/DashboardView';
import { QuickAddView } from './components/QuickAddView';
import { HistoryView } from './components/HistoryView';
import { BudgetInsightsView } from './components/BudgetInsightsView';
import { ExpenseModal } from './components/ExpenseForm';
import { Toast } from './components/Toast';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'add', label: 'Quick Add', shortLabel: 'Add', icon: PlusCircle },
  { id: 'history', label: 'History', shortLabel: 'History', icon: ListOrdered },
  { id: 'budget', label: 'Budget & Insights', shortLabel: 'Budget', icon: PieChart },
];

const PAGE_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  add: 'Add Expense',
  history: 'Expense History',
  budget: 'Budget & Insights',
};

function createExpenseId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [view, setView] = useState<AppView>('dashboard');
  const [expenses, setExpenses] = useState<Expense[]>(() => loadExpenses());
  const [monthlyBudget, setMonthlyBudget] = useState<number>(() => loadBudget());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [sampleActive, setSampleActive] = useState<boolean>(() => loadSampleActive());

  const [insightsReport, setInsightsReport] = useState<AiInsightsReport | null>(() => loadInsights());
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [draftForForm, setDraftForForm] = useState<ParsedExpenseDraft | null>(null);
  const [pendingQuickAddDraft, setPendingQuickAddDraft] = useState<ParsedExpenseDraft | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((next: Omit<ToastMessage, 'id'>) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = createExpenseId();
    setToast({ ...next, id });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, next.onUndo ? 5500 : 3200);
  }, []);

  useEffect(() => {
    saveExpenses(expenses);
  }, [expenses]);

  useEffect(() => {
    saveBudget(monthlyBudget);
  }, [monthlyBudget]);

  useEffect(() => {
    saveSampleActive(sampleActive);
  }, [sampleActive]);

  useEffect(() => {
    saveInsights(insightsReport);
  }, [insightsReport]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleSelectView = useCallback((nextView: AppView) => {
    setView(nextView);
    try {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSaveExpense = useCallback(
    (data: Omit<Expense, 'id' | 'createdAt'>, existingId?: string) => {
      if (existingId) {
        setExpenses((prev) =>
          prev.map((item) => (item.id === existingId ? { ...item, ...data } : item)),
        );
        showToast({ message: `Updated ${formatINR(data.amount)} expense`, variant: 'success' });
      } else {
        const created: Expense = {
          ...data,
          id: createExpenseId(),
          createdAt: new Date().toISOString(),
        };
        setExpenses((prev) => [created, ...prev]);
        showToast({
          message: `Added ${formatINR(created.amount)} for ${created.note || created.category}`,
          variant: 'success',
        });
      }
      setEditingExpense(null);
      setDraftForForm(null);
    },
    [showToast],
  );

  const handleQuickSaveDraft = useCallback(
    (draft: ParsedExpenseDraft) => {
      handleSaveExpense({
        amount: draft.amount,
        category: draft.category,
        paymentMode: draft.paymentMode,
        dateTime: draft.dateTime,
        note: draft.note,
      });
    },
    [handleSaveExpense],
  );

  const handleEditDraft = useCallback(
    (draft: ParsedExpenseDraft) => {
      if (view === 'add') {
        setPendingQuickAddDraft(draft);
      } else {
        setEditingExpense(null);
        setDraftForForm(draft);
        setModalOpen(true);
      }
    },
    [view],
  );

  const handleDeleteExpense = useCallback(
    (expense: Expense) => {
      setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
      showToast({
        message: `Deleted ${formatINR(expense.amount)} (${expense.note || expense.category})`,
        undoLabel: 'Undo',
        onUndo: () => {
          setExpenses((prev) => [expense, ...prev]);
        },
      });
    },
    [showToast],
  );

  const handleOpenAddModal = useCallback(() => {
    setEditingExpense(null);
    setDraftForForm(null);
    setModalOpen(true);
  }, []);

  const handleOpenEditModal = useCallback((expense: Expense) => {
    setDraftForForm(null);
    setEditingExpense(expense);
    setModalOpen(true);
  }, []);

  const handleToggleSampleData = useCallback(() => {
    if (sampleActive) {
      setExpenses((prev) => prev.filter((item) => !item.id.startsWith('sample-')));
      setSampleActive(false);
      setInsightsReport(null);
      showToast({ message: 'Removed sample data' });
    } else {
      const sample = generateSampleExpenses();
      setExpenses((prev) => {
        const nonSample = prev.filter((item) => !item.id.startsWith('sample-'));
        return [...sample, ...nonSample];
      });
      setSampleActive(true);
      showToast({ message: `Loaded ${sample.length} sample expenses`, variant: 'success' });
    }
  }, [sampleActive, showToast]);

  const handleClearAllData = useCallback(() => {
    setExpenses([]);
    setSampleActive(false);
    setInsightsReport(null);
    setInsightsError(null);
    showToast({ message: 'All expense data cleared' });
  }, [showToast]);

  const handleExportCsv = useCallback(() => {
    if (expenses.length === 0) {
      showToast({ message: 'No expenses to export yet', variant: 'error' });
      return;
    }
    exportExpensesToCSV(expenses);
    showToast({ message: `Exported ${expenses.length} expenses as CSV`, variant: 'success' });
  }, [expenses, showToast]);

  const handleGenerateInsights = useCallback(async () => {
    if (expenses.length === 0) {
      setInsightsError('Add at least one expense before generating spending insights.');
      return;
    }
    setInsightsError(null);
    setInsightsLoading(true);
    try {
      const payload = buildInsightsPayload(expenses, monthlyBudget);
      const response = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as AiInsightsReport & { error?: string };
      if (!response.ok) {
        const msg = data.error || 'Could not generate insights right now.';
        setInsightsError(msg);
        showToast({ message: msg, variant: 'error' });
        return;
      }
      setInsightsReport({
        headline: data.headline,
        insights: data.insights,
        generatedAt: data.generatedAt || new Date().toISOString(),
      });
    } catch {
      const msg = 'Network error while generating insights. Please try again.';
      setInsightsError(msg);
      showToast({ message: msg, variant: 'error' });
    } finally {
      setInsightsLoading(false);
    }
  }, [expenses, monthlyBudget, showToast]);

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-64 md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800">
          <img
            src="/icon.svg"
            alt="KharchNiti logo"
            className="w-7 h-7 rounded-lg shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            KharchNiti
          </span>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-4 border-t border-slate-100 dark:border-slate-800 space-y-1">
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={handleToggleSampleData}
            className="w-full min-h-[40px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{sampleActive ? 'Clear Sample Data' : 'Load Sample Data'}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleTheme}
            className="w-full min-h-[40px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Dark Mode</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        <OfflineBanner />
        {/* Top Header */}
        <header className="sticky top-0 z-20 pt-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="h-14 md:h-16 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/icon.svg"
              alt="KharchNiti logo"
              className="w-7 h-7 rounded-lg md:hidden shrink-0"
            />
            <h1 className="text-base md:text-lg font-bold md:font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              <span className="md:hidden">KharchNiti</span>
              <span className="hidden md:inline">{PAGE_TITLES[view]}</span>
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="md:hidden">
              <PWAInstallButton variant="header" />
            </div>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="md:hidden min-h-[38px] min-w-[38px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="hidden md:inline-flex min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Expense</span>
            </button>
          </div>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))] md:pb-10 max-w-6xl w-full mx-auto">
          {view === 'dashboard' && (
            <DashboardView
              expenses={expenses}
              monthlyBudget={monthlyBudget}
              insightsReport={insightsReport}
              insightsLoading={insightsLoading}
              onGenerateInsights={() => void handleGenerateInsights()}
              onQuickSaveDraft={handleQuickSaveDraft}
              onEditDraft={handleEditDraft}
              onOpenAddModal={handleOpenAddModal}
              onEditExpense={handleOpenEditModal}
              onNavigateHistory={() => handleSelectView('history')}
              onNavigateBudget={() => handleSelectView('budget')}
              onToggleSampleData={handleToggleSampleData}
              sampleActive={sampleActive}
            />
          )}

          {view === 'add' && (
            <QuickAddView
              pendingDraft={pendingQuickAddDraft}
              onClearDraft={() => setPendingQuickAddDraft(null)}
              onQuickSaveDraft={handleQuickSaveDraft}
              onEditDraft={handleEditDraft}
              onSaveExpense={(data, id) => {
                handleSaveExpense(data, id);
                handleSelectView('dashboard');
              }}
            />
          )}

          {view === 'history' && (
            <HistoryView
              expenses={expenses}
              onEdit={handleOpenEditModal}
              onDelete={handleDeleteExpense}
              onExportCsv={handleExportCsv}
              onOpenAddModal={handleOpenAddModal}
              onLoadSampleData={handleToggleSampleData}
            />
          )}

          {view === 'budget' && (
            <BudgetInsightsView
              expenses={expenses}
              monthlyBudget={monthlyBudget}
              onUpdateBudget={setMonthlyBudget}
              insightsReport={insightsReport}
              insightsLoading={insightsLoading}
              insightsError={insightsError}
              onGenerateInsights={() => void handleGenerateInsights()}
              sampleActive={sampleActive}
              onToggleSampleData={handleToggleSampleData}
              onExportCsv={handleExportCsv}
              onClearAllData={handleClearAllData}
            />
          )}
        </main>
      </div>

      {/* Mobile Floating "+" Action Button (hidden on Add tab) */}
      {view !== 'add' && (
        <button
          type="button"
          onClick={handleOpenAddModal}
          aria-label="Add expense"
          className="md:hidden fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-4 z-40 w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-lg shadow-emerald-900/30 inline-flex items-center justify-center transition-all cursor-pointer"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
                    aria-hidden="true"
                  />
                )}
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-medium leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add / Edit Expense Modal (Bottom Sheet on mobile) */}
      <ExpenseModal
        isOpen={modalOpen}
        initialExpense={editingExpense}
        initialDraft={draftForForm}
        onSave={handleSaveExpense}
        onClose={() => {
          setModalOpen(false);
          setEditingExpense(null);
          setDraftForForm(null);
        }}
      />

      {/* Toast Notifications with Undo */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
