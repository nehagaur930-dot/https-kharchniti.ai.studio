import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Category, Expense, PaymentMode } from '../types';
import { CATEGORIES, DEFAULT_MONTHLY_BUDGET, PAYMENT_MODES } from '../constants';
import { formatCurrentLocalDateTime, loadUserCache, saveUserCache } from '../utils/storage';
import {
  OperationType,
  db,
  handleFirestoreError,
  sanitizeFirestoreId,
} from './firebase';

export interface UserProfileData {
  displayName: string;
  monthlyBudget: number;
  theme: 'light' | 'dark';
}

function normalizeDateTime(raw: string): string {
  const trimmed = raw.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return formatCurrentLocalDateTime();
}

function normalizeCategory(raw: string): Category {
  return (CATEGORIES as readonly string[]).includes(raw) ? (raw as Category) : 'Other';
}

function normalizePaymentMode(raw: string): PaymentMode {
  return (PAYMENT_MODES as readonly string[]).includes(raw) ? (raw as PaymentMode) : 'UPI';
}

function clampAmount(amount: number): number {
  const safe = Number.isFinite(amount) ? amount : 1;
  return Math.min(10000000, Math.max(0.01, Math.round(safe * 100) / 100));
}

function clampBudget(budget: number): number {
  const safe = Number.isFinite(budget) ? Math.round(budget) : DEFAULT_MONTHLY_BUDGET;
  return Math.min(100000000, Math.max(1, safe));
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function resolveAuthProvider(user: User): 'google' | 'password' | 'phone' {
  const hasGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  const hasPassword = user.providerData.some((p) => p.providerId === 'password');
  const hasPhone = user.providerData.some((p) => p.providerId === 'phone');
  if (hasGoogle) return 'google';
  if (hasPassword) return 'password';
  if (hasPhone) return 'phone';
  return 'google';
}

export async function ensureUserProfile(
  user: User,
  defaults: { monthlyBudget: number; theme: 'light' | 'dark' },
): Promise<UserProfileData> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const contactPath = `users/${uid}/private/contact`;

  const cached = loadUserCache(uid);
  const fallbackProfile: UserProfileData = {
    displayName: (
      cached?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      user.phoneNumber ||
      'User'
    ).slice(0, 80),
    monthlyBudget: clampBudget(cached?.monthlyBudget ?? defaults.monthlyBudget),
    theme: cached?.theme === 'dark' ? 'dark' : defaults.theme === 'dark' ? 'dark' : 'light',
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return fallbackProfile;
  }

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data();
      const profile: UserProfileData = {
        displayName:
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName.slice(0, 80)
            : fallbackProfile.displayName,
        monthlyBudget:
          typeof data.monthlyBudget === 'number' && data.monthlyBudget >= 1
            ? clampBudget(data.monthlyBudget)
            : fallbackProfile.monthlyBudget,
        theme: data.theme === 'dark' ? 'dark' : 'light',
      };
      saveUserCache(uid, profile);
      return profile;
    }

    const displayName = fallbackProfile.displayName;
    const monthlyBudget = fallbackProfile.monthlyBudget;
    const theme = fallbackProfile.theme;
    const batch = writeBatch(db);

    batch.set(userRef, {
      userId: uid,
      displayName,
      monthlyBudget,
      theme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'private', 'contact'), {
      userId: uid,
      email: (user.email || '').slice(0, 160),
      phoneNumber: (user.phoneNumber || '').slice(0, 24),
      authProvider: resolveAuthProvider(user),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    const createdProfile: UserProfileData = { displayName, monthlyBudget, theme };
    saveUserCache(uid, createdProfile);
    return createdProfile;
  } catch (error) {
    const errCode = (error as { code?: string } | null)?.code || '';
    const errMsg = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      errCode === 'unavailable' ||
      errCode === 'failed-precondition' ||
      errMsg.includes('offline') ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      return fallbackProfile;
    }
    handleFirestoreError(error, OperationType.WRITE, `${userPath} | ${contactPath}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<UserProfileData>,
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (typeof updates.monthlyBudget === 'number') {
    payload.monthlyBudget = clampBudget(updates.monthlyBudget);
  }
  if (updates.theme === 'light' || updates.theme === 'dark') {
    payload.theme = updates.theme;
  }
  if (typeof updates.displayName === 'string') {
    payload.displayName = updates.displayName.trim().slice(0, 80);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudExpense(uid: string, expense: Expense): Promise<void> {
  const safeId = sanitizeFirestoreId(expense.id);
  const path = `users/${uid}/expenses/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'expenses', safeId), {
      userId: uid,
      amount: clampAmount(expense.amount),
      category: normalizeCategory(expense.category),
      paymentMode: normalizePaymentMode(expense.paymentMode),
      dateTime: normalizeDateTime(expense.dateTime),
      note: (expense.note || '').trim().slice(0, 120),
      isSample: Boolean(expense.isSample),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudExpense(
  uid: string,
  expenseId: string,
  data: Omit<Expense, 'id' | 'createdAt'>,
): Promise<void> {
  const safeId = sanitizeFirestoreId(expenseId);
  const path = `users/${uid}/expenses/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'expenses', safeId), {
      amount: clampAmount(data.amount),
      category: normalizeCategory(data.category),
      paymentMode: normalizePaymentMode(data.paymentMode),
      dateTime: normalizeDateTime(data.dateTime),
      note: (data.note || '').trim().slice(0, 120),
      isSample: Boolean(data.isSample),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudExpense(uid: string, expenseId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(expenseId);
  const path = `users/${uid}/expenses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudExpensesBatch(uid: string, expenses: Expense[]): Promise<void> {
  if (expenses.length === 0) return;
  const path = `users/${uid}/expenses`;
  const chunkSize = 400;
  try {
    for (let i = 0; i < expenses.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = expenses.slice(i, i + chunkSize);
      for (const exp of chunk) {
        const safeId = sanitizeFirestoreId(exp.id);
        batch.set(doc(db, 'users', uid, 'expenses', safeId), {
          userId: uid,
          amount: clampAmount(exp.amount),
          category: normalizeCategory(exp.category),
          paymentMode: normalizePaymentMode(exp.paymentMode),
          dateTime: normalizeDateTime(exp.dateTime),
          note: (exp.note || '').trim().slice(0, 120),
          isSample: Boolean(exp.isSample || exp.id.startsWith('sample-')),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudExpensesBatch(uid: string, expenseIds: string[]): Promise<void> {
  if (expenseIds.length === 0) return;
  const path = `users/${uid}/expenses`;
  const chunkSize = 400;
  try {
    for (let i = 0; i < expenseIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = expenseIds.slice(i, i + chunkSize);
      for (const id of chunk) {
        const safeId = sanitizeFirestoreId(id);
        batch.delete(doc(db, 'users', uid, 'expenses', safeId));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToUserExpenses(
  uid: string,
  onExpenses: (expenses: Expense[]) => void,
  onError: (err: Error) => void,
): () => void {
  const path = `users/${uid}/expenses`;
  const q = query(
    collection(db, 'users', uid, 'expenses'),
    where('userId', '==', uid),
    limit(500),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Expense[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: docSnap.id,
          amount: typeof d.amount === 'number' ? d.amount : 0,
          category: normalizeCategory(String(d.category || 'Other')),
          paymentMode: normalizePaymentMode(String(d.paymentMode || 'UPI')),
          dateTime: normalizeDateTime(String(d.dateTime || '')),
          note: typeof d.note === 'string' ? d.note : '',
          createdAt: toIsoString(d.createdAt),
          isSample: Boolean(d.isSample || docSnap.id.startsWith('sample-')),
        });
      });
      items.sort((a, b) => b.dateTime.localeCompare(a.dateTime));
      onExpenses(items);
    },
    (error) => {
      const errCode = (error as { code?: string } | null)?.code || '';
      const errMsg = error instanceof Error ? error.message.toLowerCase() : '';
      if (
        errCode === 'unavailable' ||
        errMsg.includes('offline') ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}
