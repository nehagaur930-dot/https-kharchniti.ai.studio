import type { AiInsightsReport, Expense } from '../types';
import { DEFAULT_MONTHLY_BUDGET } from '../constants';

const STORAGE_KEYS = {
  expenses: 'smartkharcha_expenses_v1',
  budget: 'smartkharcha_budget_v1',
  theme: 'smartkharcha_theme_v1',
  insights: 'smartkharcha_insights_v1',
  sampleActive: 'smartkharcha_sample_active_v1',
};

export function loadExpenses(): Expense[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.expenses);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Expense =>
        item &&
        typeof item.id === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        typeof item.category === 'string' &&
        typeof item.paymentMode === 'string' &&
        typeof item.dateTime === 'string',
    );
  } catch {
    return [];
  }
}

export function saveExpenses(expenses: Expense[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadBudget(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.budget);
    if (!raw) return DEFAULT_MONTHLY_BUDGET;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : DEFAULT_MONTHLY_BUDGET;
  } catch {
    return DEFAULT_MONTHLY_BUDGET;
  }
}

export function saveBudget(amount: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS.budget, String(amount));
  } catch {
    // Ignore storage error
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // Ignore storage error
  }
}

export function loadInsights(): AiInsightsReport | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.insights);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AiInsightsReport;
    if (!parsed || !Array.isArray(parsed.insights)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveInsights(report: AiInsightsReport | null): void {
  try {
    if (!report) {
      localStorage.removeItem(STORAGE_KEYS.insights);
    } else {
      localStorage.setItem(STORAGE_KEYS.insights, JSON.stringify(report));
    }
  } catch {
    // Ignore storage error
  }
}

export function loadSampleActive(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.sampleActive) === 'true';
  } catch {
    return false;
  }
}

export function saveSampleActive(active: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.sampleActive, active ? 'true' : 'false');
  } catch {
    // Ignore storage error
  }
}

export interface CachedUserSnapshot {
  displayName?: string;
  monthlyBudget?: number;
  theme?: 'light' | 'dark';
  expenses?: Expense[];
  updatedAt?: string;
}

function userCacheKey(uid: string): string {
  return `kharchniti_cache_v1_${uid}`;
}

export function loadUserCache(uid: string): CachedUserSnapshot | null {
  try {
    const raw = localStorage.getItem(userCacheKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedUserSnapshot;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveUserCache(uid: string, partial: CachedUserSnapshot): void {
  try {
    const existing = loadUserCache(uid) || {};
    const merged: CachedUserSnapshot = {
      ...existing,
      ...partial,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(userCacheKey(uid), JSON.stringify(merged));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function udhaarStorageKey(uid: string): string {
  return `kharchniti_udhaar_v1_${uid}`;
}

export function loadUdhaarEntries(uid: string): import('../types').UdhaarEntry[] {
  try {
    const raw = localStorage.getItem(udhaarStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is import('../types').UdhaarEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.person === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        (item.direction === 'gave' || item.direction === 'borrowed') &&
        typeof item.date === 'string' &&
        typeof item.settled === 'boolean',
    );
  } catch {
    return [];
  }
}

export function saveUdhaarEntries(uid: string, entries: import('../types').UdhaarEntry[]): void {
  try {
    localStorage.setItem(udhaarStorageKey(uid), JSON.stringify(entries));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function billsStorageKey(uid: string): string {
  return `kharchniti_bills_v1_${uid}`;
}

export function loadRecurringBills(uid: string): import('../types').RecurringBill[] {
  try {
    const raw = localStorage.getItem(billsStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is import('../types').RecurringBill =>
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        typeof item.dueDay === 'number' &&
        Array.isArray(item.paidMonths),
    );
  } catch {
    return [];
  }
}

export function saveRecurringBills(uid: string, bills: import('../types').RecurringBill[]): void {
  try {
    localStorage.setItem(billsStorageKey(uid), JSON.stringify(bills));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : Math.abs(safe % 1) > 0.001 ? 2 : 0,
    }).format(safe);
  } catch {
    const fixed = showDecimals || Math.abs(safe % 1) > 0.001 ? safe.toFixed(2) : Math.round(safe).toString();
    return `₹${fixed}`;
  }
}

export function formatCurrentLocalDateTime(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hh}:${mm}`;
}

export function getLocalDateKey(dateTime: string): string {
  return dateTime.slice(0, 10);
}

export function formatDisplayDate(dateKey: string): string {
  const todayKey = formatCurrentLocalDateTime().slice(0, 10);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  if (dateKey === todayKey) return 'Today';
  if (dateKey === yesterdayKey) return 'Yesterday';

  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;
  const dt = new Date(year, month - 1, day);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: year !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatDisplayTime(dateTime: string): string {
  const timePart = dateTime.slice(11, 16);
  if (!timePart || !timePart.includes(':')) return '';
  const [hStr, mStr] = timePart.split(':');
  const hour = Number(hStr);
  const minute = Number(mStr);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return '';
  const dt = new Date();
  dt.setHours(hour, minute, 0, 0);
  return dt.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportExpensesToCSV(expenses: Expense[]): void {
  const headers = ['Date', 'Time', 'Category', 'Note', 'Payment Mode', 'Amount (INR)'];
  const sorted = [...expenses].sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  const rows = sorted.map((exp) => [
    exp.dateTime.slice(0, 10),
    exp.dateTime.slice(11, 16),
    exp.category,
    exp.note || '',
    exp.paymentMode,
    exp.amount.toFixed(2),
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = formatCurrentLocalDateTime().slice(0, 10);
  link.href = url;
  link.download = `kharchniti-expenses-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
