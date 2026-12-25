import type { Category, Expense, PaymentMode } from '../types';
import { CATEGORIES, CATEGORY_CONFIG, PAYMENT_MODES } from '../constants';
import { formatCurrentLocalDateTime, getLocalDateKey } from './storage';

export type BudgetHealth = 'healthy' | 'warning' | 'critical';

export interface CategorySlice {
  category: Category;
  total: number;
  count: number;
  percentage: number;
  color: string;
}

export interface PaymentSlice {
  mode: PaymentMode;
  total: number;
  count: number;
  percentage: number;
}

export interface DailyPoint {
  dateKey: string;
  label: string;
  total: number;
  count: number;
}

export function getBudgetHealth(usedPercent: number): {
  status: BudgetHealth;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (usedPercent > 90) {
    return {
      status: 'critical',
      label: usedPercent > 100 ? 'Over budget' : 'Near limit',
      barClass: 'bg-rose-500 dark:bg-rose-500',
      textClass: 'text-rose-600 dark:text-rose-400',
    };
  }
  if (usedPercent >= 70) {
    return {
      status: 'warning',
      label: 'Watch spending',
      barClass: 'bg-amber-500 dark:bg-amber-400',
      textClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    status: 'healthy',
    label: 'On track',
    barClass: 'bg-emerald-600 dark:bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  };
}

export function getDashboardMetrics(expenses: Expense[], monthlyBudget: number) {
  const now = new Date();
  const todayKey = formatCurrentLocalDateTime().slice(0, 10);
  const currentMonthPrefix = todayKey.slice(0, 7);

  let todayTotal = 0;
  let todayCount = 0;
  let monthTotal = 0;
  let monthCount = 0;
  const monthExpenses: Expense[] = [];

  for (const exp of expenses) {
    const key = getLocalDateKey(exp.dateTime);
    if (key === todayKey) {
      todayTotal += exp.amount;
      todayCount += 1;
    }
    if (key.startsWith(currentMonthPrefix)) {
      monthTotal += exp.amount;
      monthCount += 1;
      monthExpenses.push(exp);
    }
  }

  const remainingBudget = monthlyBudget - monthTotal;
  const usedPercent = monthlyBudget > 0 ? (monthTotal / monthlyBudget) * 100 : 0;
  const daysElapsed = Math.max(1, now.getDate());
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(1, daysInMonth - now.getDate() + 1);
  const dailyAverage = monthTotal / daysElapsed;
  const safeDailyLimit = Math.max(0, remainingBudget / daysRemaining);

  return {
    todayTotal,
    todayCount,
    monthTotal,
    monthCount,
    monthExpenses,
    remainingBudget,
    usedPercent,
    daysElapsed,
    daysInMonth,
    daysRemaining,
    dailyAverage,
    safeDailyLimit,
  };
}

export interface BudgetStreakInfo {
  dailyTarget: number;
  underLimitStreak: number;
  noSpendDays: number;
  todayStatus: 'no-spend' | 'under' | 'over';
}

export function getBudgetStreak(expenses: Expense[], monthlyBudget: number): BudgetStreakInfo {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dailyTarget = monthlyBudget > 0 ? monthlyBudget / daysInMonth : 0;
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const spendByDay = new Map<number, number>();
  for (const exp of expenses) {
    const key = getLocalDateKey(exp.dateTime);
    if (!key.startsWith(monthPrefix)) continue;
    const dayNum = Number(key.slice(8, 10));
    if (dayNum >= 1 && dayNum <= todayDate) {
      spendByDay.set(dayNum, (spendByDay.get(dayNum) ?? 0) + exp.amount);
    }
  }

  let noSpendDays = 0;
  for (let d = 1; d <= todayDate; d++) {
    if ((spendByDay.get(d) ?? 0) === 0) noSpendDays += 1;
  }

  const todaySpend = spendByDay.get(todayDate) ?? 0;
  const todayStatus: BudgetStreakInfo['todayStatus'] =
    todaySpend === 0 ? 'no-spend' : todaySpend <= dailyTarget ? 'under' : 'over';

  let underLimitStreak = 0;
  if (dailyTarget > 0) {
    for (let d = todayDate; d >= 1; d--) {
      if ((spendByDay.get(d) ?? 0) <= dailyTarget) {
        underLimitStreak += 1;
      } else {
        break;
      }
    }
  }

  return {
    dailyTarget: Math.round(dailyTarget),
    underLimitStreak,
    noSpendDays,
    todayStatus,
  };
}

export function getCategoryBreakdown(expenses: Expense[]): CategorySlice[] {
  const totals = new Map<Category, { total: number; count: number }>();
  let grandTotal = 0;

  for (const cat of CATEGORIES) {
    totals.set(cat, { total: 0, count: 0 });
  }
  for (const exp of expenses) {
    const prev = totals.get(exp.category) ?? { total: 0, count: 0 };
    totals.set(exp.category, {
      total: prev.total + exp.amount,
      count: prev.count + 1,
    });
    grandTotal += exp.amount;
  }

  return CATEGORIES.map((category) => {
    const entry = totals.get(category) ?? { total: 0, count: 0 };
    return {
      category,
      total: Math.round(entry.total * 100) / 100,
      count: entry.count,
      percentage: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
      color: CATEGORY_CONFIG[category].color,
    };
  })
    .filter((slice) => slice.total > 0)
    .sort((a, b) => b.total - a.total);
}

export function getPaymentBreakdown(expenses: Expense[]): PaymentSlice[] {
  const totals = new Map<PaymentMode, { total: number; count: number }>();
  let grandTotal = 0;

  for (const mode of PAYMENT_MODES) {
    totals.set(mode, { total: 0, count: 0 });
  }
  for (const exp of expenses) {
    const prev = totals.get(exp.paymentMode) ?? { total: 0, count: 0 };
    totals.set(exp.paymentMode, {
      total: prev.total + exp.amount,
      count: prev.count + 1,
    });
    grandTotal += exp.amount;
  }

  return PAYMENT_MODES.map((mode) => {
    const entry = totals.get(mode) ?? { total: 0, count: 0 };
    return {
      mode,
      total: Math.round(entry.total * 100) / 100,
      count: entry.count,
      percentage: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
    };
  })
    .filter((slice) => slice.total > 0)
    .sort((a, b) => b.total - a.total);
}

export function getDailyTrend(expenses: Expense[], days: 7 | 30): DailyPoint[] {
  const byDay = new Map<string, { total: number; count: number }>();
  for (const exp of expenses) {
    const key = getLocalDateKey(exp.dateTime);
    const prev = byDay.get(key) ?? { total: 0, count: 0 };
    byDay.set(key, {
      total: prev.total + exp.amount,
      count: prev.count + 1,
    });
  }

  const points: DailyPoint[] = [];
  const base = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const entry = byDay.get(dateKey) ?? { total: 0, count: 0 };
    const label =
      days === 7
        ? d.toLocaleDateString('en-IN', { weekday: 'short' })
        : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    points.push({
      dateKey,
      label,
      total: Math.round(entry.total * 100) / 100,
      count: entry.count,
    });
  }
  return points;
}

export function buildInsightsPayload(expenses: Expense[], monthlyBudget: number) {
  const metrics = getDashboardMetrics(expenses, monthlyBudget);
  const now = new Date();
  const weekCutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const prevWeekCutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);

  const toKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const weekKey = toKey(weekCutoff);
  const prevWeekKey = toKey(prevWeekCutoff);

  let weekTotal = 0;
  let prevWeekTotal = 0;
  const paymentMap = new Map<PaymentMode, number>();
  for (const mode of PAYMENT_MODES) paymentMap.set(mode, 0);

  for (const exp of expenses) {
    const key = getLocalDateKey(exp.dateTime);
    if (key >= weekKey) weekTotal += exp.amount;
    else if (key >= prevWeekKey && key < weekKey) prevWeekTotal += exp.amount;
    paymentMap.set(exp.paymentMode, (paymentMap.get(exp.paymentMode) ?? 0) + exp.amount);
  }

  const categoryBreakdown = getCategoryBreakdown(
    metrics.monthExpenses.length > 0 ? metrics.monthExpenses : expenses,
  ).map((c) => ({
    category: c.category,
    total: c.total,
    sharePercent: Number(c.percentage.toFixed(1)),
    entries: c.count,
  }));

  const paymentBreakdown = PAYMENT_MODES.map((mode) => ({
    mode,
    total: Math.round((paymentMap.get(mode) ?? 0) * 100) / 100,
  })).filter((p) => p.total > 0);

  const topExpenses = [...expenses]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5)
    .map((e) => ({
      amount: e.amount,
      category: e.category,
      note: e.note || e.category,
      date: getLocalDateKey(e.dateTime),
    }));

  return {
    monthlyBudget,
    monthTotal: Math.round(metrics.monthTotal),
    todayTotal: Math.round(metrics.todayTotal),
    weekTotal: Math.round(weekTotal),
    prevWeekTotal: Math.round(prevWeekTotal),
    dailyAverage: Math.round(metrics.dailyAverage),
    daysElapsed: metrics.daysElapsed,
    daysRemaining: metrics.daysRemaining,
    expenseCount: expenses.length,
    categoryBreakdown,
    paymentBreakdown,
    topExpenses,
  };
}
