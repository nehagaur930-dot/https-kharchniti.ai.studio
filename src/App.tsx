import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  Database,
  LayoutDashboard,
  ListOrdered,
  Loader2,
  LogOut,
  Moon,
  PieChart,
  Plus,
  PlusCircle,
  Sun,
  UploadCloud,
  User as UserIcon,
  Users,
} from 'lucide-react';
import type {
  AiInsightsReport,
  AppView,
  Expense,
  ParsedExpenseDraft,
  RecurringBill,
  ToastMessage,
  UdhaarEntry,
} from './types';
import {
  generateSampleBills,
  generateSampleExpenses,
  generateSampleUdhaarEntries,
} from './constants';
import { buildInsightsPayload } from './utils/analytics';
import {
  exportExpensesToCSV,
  formatCurrentLocalDateTime,
  formatINR,
  loadBudget,
  loadExpenses,
  loadInsights,
  loadRecurringBills,
  loadTheme,
  loadUdhaarEntries,
  loadUserCache,
  saveBudget,
  saveExpenses,
  saveInsights,
  saveRecurringBills,
  saveTheme,
  saveUdhaarEntries,
  saveUserCache,
} from './utils/storage';
import { auth } from './lib/firebase';
import { getApiUrl } from './utils/api';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  createCloudExpense,
  deleteCloudExpense,
  deleteCloudExpensesBatch,
  ensureUserProfile,
  saveCloudExpensesBatch,
  subscribeToUserExpenses,
  updateCloudExpense,
  updateUserPreferences,
} from './lib/cloudStore';
import { WelcomeView } from './components/WelcomeView';
import { LoginView } from './components/LoginView';
import { VerifyEmailView } from './components/VerifyEmailView';
import { DashboardView } from './components/DashboardView';
import { QuickAddView } from './components/QuickAddView';
import { UdhaarView } from './components/UdhaarView';
import { HistoryView } from './components/HistoryView';
import { BudgetInsightsView } from './components/BudgetInsightsView';
import { ExpenseModal } from './components/ExpenseForm';
import { Toast } from './components/Toast';
import { PWAInstallButton } from './components/PWAInstallButton';
import { AndroidDownloadLink } from './components/AndroidDownloadLink';
import { OfflineBanner, OfflinePromptCard } from './components/OfflineBanner';

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'add', label: 'Quick Add', shortLabel: 'Add', icon: PlusCircle },
  { id: 'udhaar', label: 'Udhaar & Split', shortLabel: 'Udhaar', icon: Users },
  { id: 'history', label: 'History', shortLabel: 'History', icon: ListOrdered },
  { id: 'budget', label: 'Budget & Bills', shortLabel: 'Budget', icon: PieChart },
];

const PAGE_TITLES: Record<AppView, string> = {
  dashboard: 'Dashboard',
  add: 'Add Expense',
  udhaar: 'Udhaar & Split',
  history: 'Expense History',
  budget: 'Budget & Bills',
};

function createExpenseId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const GUEST_UID = 'guest';
const GUEST_MODE_KEY = 'kharchniti_guest_mode_v1';
const GUEST_SEEDED_KEY = 'kharchniti_guest_seeded_v1';

function loadGuestModeFlag(): boolean {
  try {
    return localStorage.getItem(GUEST_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const { isOnline, checking: checkingNetwork, checkConnection } = useOnlineStatus();
  const [offlineDismissed, setOfflineDismissed] = useState(false);

  const [welcomeAccepted, setWelcomeAccepted] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [guestMode, setGuestMode] = useState<boolean>(() => loadGuestModeFlag());
  const [user, setUser] = useState<User | null>(null);
  const [userVerified, setUserVerified] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [accountName, setAccountName] = useState('');
  const [cloudError, setCloudError] = useState<Error | null>(null);

  const [view, setView] = useState<AppView>('dashboard');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [udhaarEntries, setUdhaarEntries] = useState<UdhaarEntry[]>([]);
  const [recurringBills, setRecurringBills] = useState<RecurringBill[]>([]);
  const [monthlyBudget, setMonthlyBudget] = useState<number>(() => loadBudget());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [localMigrationItems, setLocalMigrationItems] = useState<Expense[]>([]);
  const [importingLocal, setImportingLocal] = useState(false);

  const [insightsReport, setInsightsReport] = useState<AiInsightsReport | null>(() => loadInsights());
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [draftForForm, setDraftForForm] = useState<ParsedExpenseDraft | null>(null);
  const [pendingQuickAddDraft, setPendingQuickAddDraft] = useState<ParsedExpenseDraft | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const sampleActive = expenses.some((item) => item.isSample || item.id.startsWith('sample-'));

  if (cloudError) {
    throw cloudError;
  }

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

  const isGuest = guestMode && !user;
  const activeUid = user?.uid ?? (guestMode ? GUEST_UID : null);

  const hydrateGuestWorkspace = useCallback(() => {
    let seededAlready = false;
    try {
      seededAlready = localStorage.getItem(GUEST_SEEDED_KEY) === 'true';
    } catch {
      seededAlready = false;
    }

    const existingExpenses = loadExpenses();
    const existingUdhaar = loadUdhaarEntries(GUEST_UID);
    const existingBills = loadRecurringBills(GUEST_UID);

    if (!seededAlready && existingExpenses.length === 0) {
      const sampleExp = generateSampleExpenses();
      const sampleUdhaar = generateSampleUdhaarEntries();
      const sampleBills = generateSampleBills();
      saveExpenses(sampleExp);
      saveUdhaarEntries(GUEST_UID, sampleUdhaar);
      saveRecurringBills(GUEST_UID, sampleBills);
      try {
        localStorage.setItem(GUEST_SEEDED_KEY, 'true');
      } catch {
        // Ignore storage error
      }
      setExpenses(sampleExp);
      setUdhaarEntries(sampleUdhaar);
      setRecurringBills(sampleBills);
    } else {
      setExpenses(existingExpenses);
      setUdhaarEntries(existingUdhaar);
      setRecurringBills(existingBills);
    }
    setMonthlyBudget(loadBudget());
    setAccountName('Guest (On Device)');
    setProfileReady(true);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setUserVerified(Boolean(nextUser && (nextUser.emailVerified || nextUser.phoneNumber)));
      setAuthReady(true);
      if (!nextUser) {
        if (loadGuestModeFlag()) {
          setGuestMode(true);
          hydrateGuestWorkspace();
        } else {
          setProfileReady(false);
          setExpenses([]);
          setUdhaarEntries([]);
          setRecurringBills([]);
          setAccountName('');
          setLocalMigrationItems([]);
          setInsightsReport(null);
        }
      } else {
        setGuestMode(false);
        try {
          localStorage.removeItem(GUEST_MODE_KEY);
        } catch {
          // Ignore storage error
        }
        setUdhaarEntries(loadUdhaarEntries(nextUser.uid));
        setRecurringBills(loadRecurringBills(nextUser.uid));
      }
    });
    return unsubscribe;
  }, [hydrateGuestWorkspace]);

  const handleEnterGuestMode = useCallback(() => {
    try {
      localStorage.setItem(GUEST_MODE_KEY, 'true');
    } catch {
      // Ignore storage error
    }
    setGuestMode(true);
    setOfflineDismissed(true);
    setWelcomeAccepted(true);
    hydrateGuestWorkspace();
    showToast({ message: 'Using KharchNiti offline — sample demo loaded', variant: 'success' });
  }, [hydrateGuestWorkspace, showToast]);

  // Reset offline prompt dismissal whenever connectivity changes
  useEffect(() => {
    if (isOnline) {
      setOfflineDismissed(false);
    }
  }, [isOnline]);

  // Load/create user profile (hydrate instantly from local cache for offline resilience)
  useEffect(() => {
    if (!authReady || !user || !userVerified) return;
    let cancelled = false;

    const cached = loadUserCache(user.uid);
    if (cached) {
      if (cached.displayName) setAccountName(cached.displayName);
      if (typeof cached.monthlyBudget === 'number' && cached.monthlyBudget > 0) {
        setMonthlyBudget(cached.monthlyBudget);
      }
      if (cached.theme === 'dark' || cached.theme === 'light') {
        setTheme(cached.theme);
      }
      if (Array.isArray(cached.expenses)) {
        setExpenses(cached.expenses);
      }
      setProfileReady(true);
    } else {
      setProfileReady(false);
    }

    (async () => {
      try {
        const profile = await ensureUserProfile(user, {
          monthlyBudget: cached?.monthlyBudget ?? loadBudget(),
          theme: cached?.theme ?? loadTheme(),
        });
        if (cancelled) return;
        setAccountName(profile.displayName);
        setMonthlyBudget(profile.monthlyBudget);
        setTheme(profile.theme);
        saveBudget(profile.monthlyBudget);
        saveTheme(profile.theme);
        saveUserCache(user.uid, profile);

        // Offer one-time import if user previously stored local expenses before login
        const legacyLocal = loadExpenses();
        if (legacyLocal.length > 0) {
          setLocalMigrationItems(legacyLocal);
        } else {
          setLocalMigrationItems([]);
        }
        setProfileReady(true);
      } catch (err) {
        if (!cancelled) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            setProfileReady(true);
          } else {
            setCloudError(err instanceof Error ? err : new Error(String(err)));
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, userVerified, isOnline]);

  // Live Firestore expense subscription scoped to the authenticated user
  useEffect(() => {
    if (!authReady || !user || !userVerified || !profileReady) return;
    const unsubscribe = subscribeToUserExpenses(
      user.uid,
      (cloudExpenses) => {
        setExpenses(cloudExpenses);
        saveUserCache(user.uid, { expenses: cloudExpenses });
      },
      (err) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        setCloudError(err);
      },
    );
    return unsubscribe;
  }, [authReady, user, userVerified, profileReady]);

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
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (user && profileReady) {
        void updateUserPreferences(user.uid, { theme: next }).catch((err) => {
          console.error(err);
        });
      }
      return next;
    });
  }, [user, profileReady]);

  const handleUpdateBudget = useCallback(
    (amount: number) => {
      setMonthlyBudget(amount);
      saveBudget(amount);
      if (user) {
        saveUserCache(user.uid, { monthlyBudget: amount });
      }
      if (user && profileReady) {
        void updateUserPreferences(user.uid, { monthlyBudget: amount }).catch((err) => {
          showToast({ message: 'Saved on device. Will sync once online.', variant: 'default' });
          console.error(err);
        });
      }
    },
    [user, profileReady, showToast],
  );

  const handleImportLocalExpenses = useCallback(async () => {
    if (!user || localMigrationItems.length === 0) return;
    setImportingLocal(true);
    try {
      await saveCloudExpensesBatch(user.uid, localMigrationItems);
      saveExpenses([]);
      setLocalMigrationItems([]);
      showToast({
        message: `Imported ${localMigrationItems.length} saved expenses to your account`,
        variant: 'success',
      });
    } catch (err) {
      setCloudError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setImportingLocal(false);
    }
  }, [user, localMigrationItems, showToast]);

  const handleDismissLocalImport = useCallback(() => {
    saveExpenses([]);
    setLocalMigrationItems([]);
  }, []);

  const handleSaveExpense = useCallback(
    (data: Omit<Expense, 'id' | 'createdAt'>, existingId?: string) => {
      if (!activeUid) return;

      if (existingId) {
        setExpenses((prev) => {
          const next = prev.map((item) => (item.id === existingId ? { ...item, ...data } : item));
          if (isGuest) saveExpenses(next);
          return next;
        });
        if (!isGuest && user) {
          void updateCloudExpense(user.uid, existingId, data).catch((err) => {
            showToast({ message: 'Could not update expense in cloud.', variant: 'error' });
            console.error(err);
          });
        }
        showToast({ message: `Updated ${formatINR(data.amount)} expense`, variant: 'success' });
      } else {
        const created: Expense = {
          ...data,
          id: createExpenseId(),
          createdAt: new Date().toISOString(),
          isSample: false,
        };
        setExpenses((prev) => {
          const next = [created, ...prev];
          if (isGuest) saveExpenses(next);
          return next;
        });
        if (!isGuest && user) {
          void createCloudExpense(user.uid, created).catch((err) => {
            showToast({ message: 'Could not save expense to cloud.', variant: 'error' });
            console.error(err);
          });
        }
        showToast({
          message: `Added ${formatINR(created.amount)} for ${created.note || created.category}`,
          variant: 'success',
        });
      }
      setEditingExpense(null);
      setDraftForForm(null);
    },
    [activeUid, isGuest, user, showToast],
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
      if (!activeUid) return;
      const uid = user?.uid ?? null;
      setExpenses((prev) => {
        const next = prev.filter((item) => item.id !== expense.id);
        if (isGuest) saveExpenses(next);
        return next;
      });
      if (!isGuest && uid) {
        void deleteCloudExpense(uid, expense.id).catch((err) => {
          showToast({ message: 'Could not delete expense from cloud.', variant: 'error' });
          console.error(err);
        });
      }
      showToast({
        message: `Deleted ${formatINR(expense.amount)} (${expense.note || expense.category})`,
        undoLabel: 'Undo',
        onUndo: () => {
          setExpenses((prev) => {
            const next = [expense, ...prev];
            if (isGuest) saveExpenses(next);
            return next;
          });
          if (!isGuest && uid) {
            void createCloudExpense(uid, expense).catch((err) => {
              console.error(err);
            });
          }
        },
      });
    },
    [activeUid, isGuest, user, showToast],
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
    if (!activeUid) return;
    const uid = user?.uid ?? null;

    if (sampleActive) {
      const sampleIds = expenses
        .filter((item) => item.isSample || item.id.startsWith('sample-'))
        .map((item) => item.id);
      setExpenses((prev) => {
        const next = prev.filter((item) => !(item.isSample || item.id.startsWith('sample-')));
        if (isGuest) saveExpenses(next);
        return next;
      });
      setUdhaarEntries((prev) => {
        const next = prev.filter((item) => !item.id.startsWith('sample-'));
        saveUdhaarEntries(activeUid, next);
        return next;
      });
      setRecurringBills((prev) => {
        const next = prev.filter((item) => !item.id.startsWith('sample-'));
        saveRecurringBills(activeUid, next);
        return next;
      });
      setInsightsReport(null);
      if (!isGuest && uid) {
        void deleteCloudExpensesBatch(uid, sampleIds).catch((err) => {
          showToast({ message: 'Could not remove sample data.', variant: 'error' });
          console.error(err);
        });
      }
      showToast({ message: 'Removed sample data' });
    } else {
      const sample = generateSampleExpenses();
      const sampleUdhaar = generateSampleUdhaarEntries();
      const sampleBills = generateSampleBills();
      setExpenses((prev) => {
        const nonSample = prev.filter((item) => !(item.isSample || item.id.startsWith('sample-')));
        const next = [...sample, ...nonSample];
        if (isGuest) saveExpenses(next);
        return next;
      });
      setUdhaarEntries((prev) => {
        const nonSample = prev.filter((item) => !item.id.startsWith('sample-'));
        const next = [...sampleUdhaar, ...nonSample];
        saveUdhaarEntries(activeUid, next);
        return next;
      });
      setRecurringBills((prev) => {
        const nonSample = prev.filter((item) => !item.id.startsWith('sample-'));
        const next = [...sampleBills, ...nonSample];
        saveRecurringBills(activeUid, next);
        return next;
      });
      if (!isGuest && uid) {
        void saveCloudExpensesBatch(uid, sample).catch((err) => {
          showToast({ message: 'Could not load sample data.', variant: 'error' });
          console.error(err);
        });
      }
      showToast({ message: 'Loaded sample expenses, Udhaar & bills', variant: 'success' });
    }
  }, [activeUid, isGuest, user, sampleActive, expenses, showToast]);

  const handleClearAllData = useCallback(() => {
    if (!activeUid) return;
    const ids = expenses.map((e) => e.id);
    setExpenses([]);
    setUdhaarEntries([]);
    setRecurringBills([]);
    saveUdhaarEntries(activeUid, []);
    saveRecurringBills(activeUid, []);
    if (isGuest) saveExpenses([]);
    setInsightsReport(null);
    setInsightsError(null);
    if (!isGuest && user) {
      void deleteCloudExpensesBatch(user.uid, ids).catch((err) => {
        showToast({ message: 'Could not clear all cloud data.', variant: 'error' });
        console.error(err);
      });
    }
    showToast({ message: 'All data cleared' });
  }, [activeUid, isGuest, user, expenses, showToast]);

  const handleExportCsv = useCallback(() => {
    if (expenses.length === 0) {
      showToast({ message: 'No expenses to export yet', variant: 'error' });
      return;
    }
    exportExpensesToCSV(expenses);
    showToast({ message: `Exported ${expenses.length} expenses as CSV`, variant: 'success' });
  }, [expenses, showToast]);

  const handleAddUdhaarEntries = useCallback(
    (newItems: Array<Omit<UdhaarEntry, 'id' | 'createdAt'>>) => {
      if (!activeUid) return;
      const nowIso = new Date().toISOString();
      const created: UdhaarEntry[] = newItems.map((item) => ({
        ...item,
        id: createExpenseId(),
        createdAt: nowIso,
      }));
      setUdhaarEntries((prev) => {
        const next = [...created, ...prev];
        saveUdhaarEntries(activeUid, next);
        return next;
      });
      showToast({
        message:
          created.length === 1
            ? `Saved ${formatINR(created[0].amount)} for ${created[0].person}`
            : `Split saved for ${created.length} friends`,
        variant: 'success',
      });
    },
    [activeUid, showToast],
  );

  const handleToggleUdhaarSettle = useCallback(
    (id: string) => {
      if (!activeUid) return;
      setUdhaarEntries((prev) => {
        const next = prev.map((item) =>
          item.id === id ? { ...item, settled: !item.settled } : item,
        );
        saveUdhaarEntries(activeUid, next);
        return next;
      });
    },
    [activeUid],
  );

  const handleDeleteUdhaar = useCallback(
    (id: string) => {
      if (!activeUid) return;
      setUdhaarEntries((prev) => {
        const next = prev.filter((item) => item.id !== id);
        saveUdhaarEntries(activeUid, next);
        return next;
      });
      showToast({ message: 'Udhaar entry removed' });
    },
    [activeUid, showToast],
  );

  const handleAddBill = useCallback(
    (bill: Omit<RecurringBill, 'id' | 'paidMonths' | 'createdAt'>) => {
      if (!activeUid) return;
      const created: RecurringBill = {
        ...bill,
        id: createExpenseId(),
        paidMonths: [],
        createdAt: new Date().toISOString(),
      };
      setRecurringBills((prev) => {
        const next = [...prev, created];
        saveRecurringBills(activeUid, next);
        return next;
      });
      showToast({ message: `Added monthly bill: ${created.title}`, variant: 'success' });
    },
    [activeUid, showToast],
  );

  const handleToggleBillPaid = useCallback(
    (id: string) => {
      if (!activeUid) return;
      const monthKey = formatCurrentLocalDateTime().slice(0, 7);
      setRecurringBills((prev) => {
        const next = prev.map((bill) => {
          if (bill.id !== id) return bill;
          const already = bill.paidMonths.includes(monthKey);
          return {
            ...bill,
            paidMonths: already
              ? bill.paidMonths.filter((m) => m !== monthKey)
              : [...bill.paidMonths, monthKey],
          };
        });
        saveRecurringBills(activeUid, next);
        return next;
      });
    },
    [activeUid],
  );

  const handleDeleteBill = useCallback(
    (id: string) => {
      if (!activeUid) return;
      setRecurringBills((prev) => {
        const next = prev.filter((b) => b.id !== id);
        saveRecurringBills(activeUid, next);
        return next;
      });
      showToast({ message: 'Monthly bill removed' });
    },
    [activeUid, showToast],
  );

  const handleLogBillAsExpense = useCallback(
    (bill: RecurringBill) => {
      if (!activeUid) return;
      const monthKey = formatCurrentLocalDateTime().slice(0, 7);
      if (!bill.paidMonths.includes(monthKey)) {
        setRecurringBills((prev) => {
          const next = prev.map((b) =>
            b.id === bill.id ? { ...b, paidMonths: [...b.paidMonths, monthKey] } : b,
          );
          saveRecurringBills(activeUid, next);
          return next;
        });
      }
      handleSaveExpense({
        amount: bill.amount,
        category: bill.category,
        paymentMode: bill.paymentMode,
        dateTime: formatCurrentLocalDateTime(),
        note: `${bill.title} (monthly bill)`,
      });
    },
    [activeUid, handleSaveExpense],
  );

  const handleSignOut = useCallback(async () => {
    if (isGuest) {
      try {
        localStorage.removeItem(GUEST_MODE_KEY);
      } catch {
        // Ignore storage error
      }
      setGuestMode(false);
      setProfileReady(false);
      setView('dashboard');
      setModalOpen(false);
      return;
    }
    try {
      await signOut(auth);
      setView('dashboard');
      setModalOpen(false);
    } catch {
      showToast({ message: 'Could not sign out right now. Please try again.', variant: 'error' });
    }
  }, [isGuest, showToast]);

  const handleGenerateInsights = useCallback(async () => {
    if (expenses.length === 0) {
      setInsightsError('Add at least one expense before generating spending insights.');
      return;
    }

    const buildLocalInsights = (): AiInsightsReport => {
      const payload = buildInsightsPayload(expenses, monthlyBudget);
      const topCat = payload.categoryBreakdown[0];
      const topMode = payload.paymentBreakdown[0];
      const usedPct = monthlyBudget > 0 ? Math.round((payload.monthTotal / monthlyBudget) * 100) : 0;
      const safeDaily = Math.max(0, Math.round((monthlyBudget - payload.monthTotal) / Math.max(1, payload.daysRemaining)));

      const items: AiInsightsReport['insights'] = [];
      if (topCat) {
        items.push({
          title: `${topCat.category} leads your spending (${topCat.sharePercent}%)`,
          detail: `You spent ${formatINR(topCat.total)} across ${topCat.entries} ${topCat.entries === 1 ? 'entry' : 'entries'} in ${topCat.category}.`,
          action: `Setting a weekly cap for ${topCat.category} can free up extra savings.`,
          tone: topCat.sharePercent > 45 ? 'warning' : 'info',
        });
      }
      if (topMode) {
        items.push({
          title: `Most payments via ${topMode.mode}`,
          detail: `${topMode.mode} accounts for ${formatINR(topMode.total)} of your logged expenses.`,
          action: 'Review small repeat payments once a week to spot hidden leaks.',
          tone: 'info',
        });
      }
      items.push({
        title: usedPct > 90 ? 'Monthly budget nearly used' : usedPct >= 70 ? 'Watch your spending pace' : 'Budget pace looks healthy',
        detail: `You have used ${usedPct}% of ${formatINR(monthlyBudget)} with ${payload.daysRemaining} days remaining this month.`,
        action: `Keep daily spending near ${formatINR(safeDaily)}/day to stay comfortably within budget.`,
        tone: usedPct > 90 ? 'warning' : usedPct >= 70 ? 'info' : 'positive',
      });

      return {
        headline: usedPct > 100
          ? `Over monthly limit by ${formatINR(payload.monthTotal - monthlyBudget)}`
          : `You have ${formatINR(Math.max(0, monthlyBudget - payload.monthTotal))} left this month`,
        insights: items,
        generatedAt: new Date().toISOString(),
      };
    };

    setInsightsError(null);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setInsightsReport(buildLocalInsights());
      showToast({ message: 'Generated spending summary offline', variant: 'success' });
      return;
    }

    setInsightsLoading(true);
    try {
      const payload = buildInsightsPayload(expenses, monthlyBudget);
      const response = await fetch(getApiUrl('/api/ai/insights'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as AiInsightsReport & { error?: string };
      if (!response.ok || !Array.isArray(data.insights)) {
        setInsightsReport(buildLocalInsights());
        return;
      }
      setInsightsReport({
        headline: data.headline,
        insights: data.insights,
        generatedAt: data.generatedAt || new Date().toISOString(),
      });
    } catch {
      setInsightsReport(buildLocalInsights());
    } finally {
      setInsightsLoading(false);
    }
  }, [expenses, monthlyBudget, showToast]);

  const handleRetryConnection = useCallback(() => {
    void checkConnection().then((online) => {
      if (online) {
        setOfflineDismissed(false);
        showToast({ message: 'Back online — syncing your expenses', variant: 'success' });
      }
    });
  }, [checkConnection, showToast]);

  // Startup welcome screen
  if (!welcomeAccepted) {
    return (
      <>
        <OfflineBanner
          isOnline={isOnline}
          checking={checkingNetwork}
          onRetry={handleRetryConnection}
        />
        <WelcomeView
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onAccept={() => setWelcomeAccepted(true)}
        />
      </>
    );
  }

  // Dedicated Turn-On-Internet screen when launched offline without Guest Mode
  if (!isOnline && !offlineDismissed && !isGuest) {
    return (
      <OfflinePromptCard
        checking={checkingNetwork}
        onRetry={handleRetryConnection}
        canContinueOffline={true}
        onContinueOffline={() => {
          if (user && userVerified) {
            setOfflineDismissed(true);
          } else {
            handleEnterGuestMode();
          }
        }}
      />
    );
  }

  // Initial auth loading gate
  if (!isGuest && (!authReady || (user && userVerified && !profileReady))) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center gap-3 p-6">
        <img src="/pwa-192x192.png" alt="KharchNiti logo" className="w-12 h-12 rounded-2xl" />
        <div className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          <span>Loading your account...</span>
        </div>
      </div>
    );
  }

  // Signed-out Login Page (offers instant Guest / Offline Mode too)
  if (!user && !isGuest) {
    return (
      <>
        <OfflineBanner
          isOnline={isOnline}
          checking={checkingNetwork}
          onRetry={handleRetryConnection}
        />
        <LoginView
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onContinueAsGuest={handleEnterGuestMode}
        />
      </>
    );
  }

  // Email verification gate for newly registered Email/Password accounts
  if (user && !userVerified) {
    return (
      <>
        <OfflineBanner
          isOnline={isOnline}
          checking={checkingNetwork}
          onRetry={handleRetryConnection}
        />
        <VerifyEmailView
          user={user}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onVerified={() => setUserVerified(true)}
          onSignOut={() => void handleSignOut()}
        />
      </>
    );
  }

  const displayAccountName = isGuest
    ? 'Guest Mode'
    : accountName || user?.displayName || user?.email?.split('@')[0] || user?.phoneNumber || 'KharchNiti User';
  const accountContact = isGuest
    ? 'Saved on this device'
    : user?.email || user?.phoneNumber || 'Signed in';
  const accountPhotoUrl = isGuest ? null : user?.photoURL ?? null;

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-64 md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800">
          <img
            src="/pwa-192x192.png"
            alt="KharchNiti logo"
            className="w-7 h-7 rounded-lg shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            KharchNiti
          </span>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1">
          <p className="px-3.5 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Menu
          </p>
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
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
          <PWAInstallButton variant="sidebar" />
          <AndroidDownloadLink variant="sidebar" />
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

          <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800 px-2">
            <div className="flex items-center gap-2.5 py-1.5 min-w-0">
              {accountPhotoUrl ? (
                <img
                  src={accountPhotoUrl}
                  alt={displayAccountName}
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {displayAccountName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {accountContact}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label={isGuest ? 'Sign in' : 'Sign out'}
                title={isGuest ? 'Sign in for cloud sync' : 'Sign out'}
                className="min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        <OfflineBanner
          isOnline={isOnline}
          checking={checkingNetwork}
          onRetry={handleRetryConnection}
        />
        {/* Top Header */}
        <header className="sticky top-0 z-20 pt-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
          <div className="h-14 md:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/pwa-192x192.png"
                alt="KharchNiti logo"
                className="w-7 h-7 rounded-lg md:hidden shrink-0"
              />
              <h1 className="text-base md:text-lg font-bold md:font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                <span className="md:hidden">
                  {view === 'dashboard' ? 'KharchNiti' : PAGE_TITLES[view]}
                </span>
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
        <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))] md:pb-10 max-w-6xl w-full mx-auto space-y-4">
          {localMigrationItems.length > 0 && (
            <section className="bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <UploadCloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Found {localMigrationItems.length} saved local {localMigrationItems.length === 1 ? 'expense' : 'expenses'}
                  </p>
                  <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                    Move them into your account so they stay synced on every device.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={importingLocal}
                  onClick={() => void handleImportLocalExpenses()}
                  className="flex-1 sm:flex-initial min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {importingLocal ? 'Importing...' : 'Import to Account'}
                </button>
                <button
                  type="button"
                  disabled={importingLocal}
                  onClick={handleDismissLocalImport}
                  className="flex-1 sm:flex-initial min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 text-xs font-medium text-emerald-800 dark:text-emerald-200 whitespace-nowrap cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </section>
          )}

          {view === 'dashboard' && (() => {
            let pendingCount = 0;
            let pendingNet = 0;
            for (const entry of udhaarEntries) {
              if (entry.settled) continue;
              pendingCount += 1;
              pendingNet += entry.direction === 'gave' ? entry.amount : -entry.amount;
            }
            return (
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
                onNavigateUdhaar={() => handleSelectView('udhaar')}
                pendingUdhaarCount={pendingCount}
                pendingUdhaarNet={pendingNet}
                onToggleSampleData={handleToggleSampleData}
                sampleActive={sampleActive}
              />
            );
          })()}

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

          {view === 'udhaar' && (
            <UdhaarView
              entries={udhaarEntries}
              onAddEntries={handleAddUdhaarEntries}
              onToggleSettle={handleToggleUdhaarSettle}
              onDelete={handleDeleteUdhaar}
              onCopySuccess={(msg) => showToast({ message: msg, variant: 'success' })}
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
              onUpdateBudget={handleUpdateBudget}
              insightsReport={insightsReport}
              insightsLoading={insightsLoading}
              insightsError={insightsError}
              onGenerateInsights={() => void handleGenerateInsights()}
              sampleActive={sampleActive}
              onToggleSampleData={handleToggleSampleData}
              onExportCsv={handleExportCsv}
              onClearAllData={handleClearAllData}
              accountName={displayAccountName}
              accountContact={accountContact}
              accountPhotoUrl={accountPhotoUrl}
              onSignOut={() => void handleSignOut()}
              bills={recurringBills}
              onAddBill={handleAddBill}
              onToggleBillPaid={handleToggleBillPaid}
              onDeleteBill={handleDeleteBill}
              onLogBillAsExpense={handleLogBillAsExpense}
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
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors cursor-pointer ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-12 h-7 rounded-full transition-colors ${
                    active ? 'bg-emerald-50 dark:bg-emerald-950/70' : ''
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" aria-hidden="true" />
                </span>
                <span
                  className={`text-[10px] leading-none ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.shortLabel}
                </span>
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
