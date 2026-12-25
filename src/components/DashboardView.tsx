import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Database,
  Flame,
  ListOrdered,
  PieChart as PieChartIcon,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import type { AiInsightsReport, Expense, ParsedExpenseDraft } from '../types';
import {
  getBudgetHealth,
  getBudgetStreak,
  getCategoryBreakdown,
  getDailyTrend,
  getDashboardMetrics,
} from '../utils/analytics';
import { formatDisplayDate, formatDisplayTime, formatINR } from '../utils/storage';
import { AiSmartAddBar } from './AiSmartAddBar';
import { CategoryIcon } from './CategoryIcon';

interface DashboardViewProps {
  expenses: Expense[];
  monthlyBudget: number;
  insightsReport: AiInsightsReport | null;
  insightsLoading: boolean;
  onGenerateInsights: () => void;
  onQuickSaveDraft: (draft: ParsedExpenseDraft) => void;
  onEditDraft: (draft: ParsedExpenseDraft) => void;
  onOpenAddModal: () => void;
  onEditExpense: (expense: Expense) => void;
  onNavigateHistory: () => void;
  onNavigateBudget: () => void;
  onNavigateUdhaar: () => void;
  pendingUdhaarCount: number;
  pendingUdhaarNet: number;
  onToggleSampleData: () => void;
  sampleActive: boolean;
}

export function DashboardView({
  expenses,
  monthlyBudget,
  insightsReport,
  insightsLoading,
  onGenerateInsights,
  onQuickSaveDraft,
  onEditDraft,
  onOpenAddModal,
  onEditExpense,
  onNavigateHistory,
  onNavigateBudget,
  onNavigateUdhaar,
  pendingUdhaarCount,
  pendingUdhaarNet,
  onToggleSampleData,
  sampleActive,
}: DashboardViewProps) {
  const [trendRange, setTrendRange] = useState<7 | 30>(7);
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');

  const metrics = useMemo(
    () => getDashboardMetrics(expenses, monthlyBudget),
    [expenses, monthlyBudget],
  );
  const budgetStreak = useMemo(
    () => getBudgetStreak(expenses, monthlyBudget),
    [expenses, monthlyBudget],
  );
  const budgetHealth = useMemo(() => getBudgetHealth(metrics.usedPercent), [metrics.usedPercent]);

  const categorySlices = useMemo(() => {
    const scope = metrics.monthExpenses.length > 0 ? metrics.monthExpenses : expenses;
    return getCategoryBreakdown(scope);
  }, [metrics.monthExpenses, expenses]);

  const categoryTotal = useMemo(
    () => categorySlices.reduce((acc, s) => acc + s.total, 0),
    [categorySlices],
  );

  const dailyTrend = useMemo(
    () => getDailyTrend(expenses, trendRange),
    [expenses, trendRange],
  );

  const recentExpenses = useMemo(
    () => [...expenses].sort((a, b) => b.dateTime.localeCompare(a.dateTime)).slice(0, 5),
    [expenses],
  );

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const todayLabel = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
  const currentMonthLabel = now.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const clampedProgress = Math.min(100, Math.max(0, metrics.usedPercent));

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Subtle fintech greeting header */}
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
          {greeting}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {todayLabel}
        </p>
      </div>

      {/* Top Summary: Mobile-first compact Hero Budget Card + 2-up stats */}
      <section aria-label="Spending summary" className="space-y-3 sm:space-y-4">
        {/* Mobile Hero Card (< sm) */}
        <div className="sm:hidden relative overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-700 to-teal-800 rounded-2xl p-5 text-white shadow-sm space-y-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-white/10"
          />
          <div className="relative flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-emerald-100/90">
                {currentMonthLabel} Spending
              </p>
              <p className="text-3xl font-bold text-white tabular-nums mt-1 tracking-tight">
                {formatINR(metrics.monthTotal)}
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateBudget}
              className="min-h-[34px] text-xs font-semibold text-white px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/20 border border-white/20 whitespace-nowrap transition-colors cursor-pointer"
            >
              Budget
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-medium text-emerald-50">
                {budgetHealth.label} · {Math.round(metrics.usedPercent)}%
              </span>
              <span className="text-emerald-100/90">
                {metrics.remainingBudget < 0
                  ? `${formatINR(Math.abs(metrics.remainingBudget))} over`
                  : `${formatINR(metrics.remainingBudget)} left`}
              </span>
            </div>
            <div
              className="h-2 w-full bg-black/20 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round(metrics.usedPercent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Monthly budget used"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  metrics.usedPercent >= 90
                    ? 'bg-rose-400'
                    : metrics.usedPercent >= 70
                      ? 'bg-amber-300'
                      : 'bg-white'
                }`}
                style={{ width: `${clampedProgress}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15">
            <div>
              <p className="text-xs text-emerald-100/80">Today</p>
              <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                {formatINR(metrics.todayTotal)}
              </p>
              <p className="text-[11px] text-emerald-100/75 tabular-nums">
                {metrics.todayCount} {metrics.todayCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>
            <div className="pl-3 border-l border-white/15">
              <p className="text-xs text-emerald-100/80">Daily Average</p>
              <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                {formatINR(metrics.dailyAverage)}
              </p>
              <p className="text-[11px] text-emerald-100/75 tabular-nums">
                {formatINR(metrics.safeDailyLimit)}/day safe
              </p>
            </div>
          </div>
        </div>

        {/* Mobile Quick Action Row (< sm) */}
        <div className="sm:hidden grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="min-h-[56px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-1.5 py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 active:scale-[0.97] transition-transform cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add</span>
          </button>
          <button
            type="button"
            onClick={onNavigateUdhaar}
            className="min-h-[56px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-1.5 py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 active:scale-[0.97] transition-transform cursor-pointer"
          >
            <Users className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>Udhaar</span>
          </button>
          <button
            type="button"
            onClick={onNavigateHistory}
            className="min-h-[56px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-1.5 py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 active:scale-[0.97] transition-transform cursor-pointer"
          >
            <ListOrdered className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>History</span>
          </button>
          <button
            type="button"
            onClick={onNavigateBudget}
            className="min-h-[56px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-1.5 py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 active:scale-[0.97] transition-transform cursor-pointer"
          >
            <PieChartIcon className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>Budget</span>
          </button>
        </div>

        {/* Desktop 3-Column Summary Cards (>= sm) */}
        <div className="hidden sm:grid sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Today&apos;s Spending
            </p>
            <p className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-2 tracking-tight">
              {formatINR(metrics.todayTotal)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
              {metrics.todayCount === 0
                ? 'No entries logged today'
                : `${metrics.todayCount} ${metrics.todayCount === 1 ? 'entry' : 'entries'} today`}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              This Month&apos;s Spending
            </p>
            <p className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-2 tracking-tight">
              {formatINR(metrics.monthTotal)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
              {currentMonthLabel} · Avg {formatINR(metrics.dailyAverage)}/day
            </p>
          </div>

          <div className="bg-gradient-to-br from-emerald-700 to-teal-800 rounded-2xl p-5 text-white shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-emerald-100/90">
                Remaining Budget
              </p>
              <button
                type="button"
                onClick={onNavigateBudget}
                className="text-xs font-semibold text-white hover:underline whitespace-nowrap cursor-pointer"
              >
                Adjust
              </button>
            </div>
            <p
              className={`text-2xl lg:text-3xl font-bold tabular-nums mt-2 tracking-tight ${
                metrics.remainingBudget < 0 ? 'text-rose-200' : 'text-white'
              }`}
            >
              {metrics.remainingBudget < 0
                ? `-${formatINR(Math.abs(metrics.remainingBudget))}`
                : formatINR(metrics.remainingBudget)}
            </p>
            <p className="text-xs text-emerald-100/85 mt-1.5 tabular-nums">
              {metrics.remainingBudget < 0
                ? `Over ${formatINR(monthlyBudget)} monthly limit`
                : `${formatINR(metrics.safeDailyLimit)}/day safe for ${metrics.daysRemaining}d left`}
            </p>
          </div>
        </div>
      </section>

      {/* Under-Budget Streak & Udhaar Snapshot */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3.5 py-3 flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 inline-flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Under-Budget Streak</p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {budgetStreak.underLimitStreak} {budgetStreak.underLimitStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">No-Spend Days</p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {budgetStreak.noSpendDays} this month
            </p>
          </div>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap ${
              budgetStreak.todayStatus === 'no-spend'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : budgetStreak.todayStatus === 'under'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
            }`}
          >
            {budgetStreak.todayStatus === 'no-spend'
              ? '₹0 today'
              : budgetStreak.todayStatus === 'under'
                ? 'On track'
                : 'Over'}
          </span>
        </div>

        <button
          type="button"
          onClick={onNavigateUdhaar}
          className="col-span-2 sm:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Udhaar &amp; Split</p>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                {pendingUdhaarCount === 0
                  ? 'All settled'
                  : pendingUdhaarNet >= 0
                    ? `Get ${formatINR(pendingUdhaarNet)}`
                    : `Pay ${formatINR(Math.abs(pendingUdhaarNet))}`}
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* Smart Add bar */}
      <AiSmartAddBar onQuickSave={onQuickSaveDraft} onEditDraft={onEditDraft} />

      {/* Budget Progress Bar (Desktop; integrated on mobile hero card) */}
      <section className="hidden sm:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Monthly Budget Progress
            </h2>
            <span className={`text-xs font-medium ${budgetHealth.textClass}`}>
              {budgetHealth.label}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatINR(metrics.monthTotal)} of {formatINR(monthlyBudget)} ({Math.round(metrics.usedPercent)}%)
          </p>
        </div>
        <div
          className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(metrics.usedPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Monthly budget used"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${budgetHealth.barClass}`}
            style={{ width: `${clampedProgress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 mt-2 tabular-nums">
          <span>0%</span>
          <span>70% Caution</span>
          <span>90% Alert</span>
          <span>100%</span>
        </div>
      </section>

      {/* Empty State or Charts */}
      {expenses.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            No expenses recorded yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-md mx-auto">
            Add your first daily expense using Smart Add above, tap the button below, or load realistic sample data to explore charts and insights.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Expense</span>
            </button>
            <button
              type="button"
              onClick={onToggleSampleData}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>Load Sample Data</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Charts Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Donut Chart: Category Breakdown */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col">
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Category Breakdown
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {metrics.monthExpenses.length > 0 ? currentMonthLabel : 'All recorded entries'}
                  </p>
                </div>
              </div>

              <div className="relative h-48 sm:h-52 w-full min-w-0">
                <ResponsiveContainer width="100%" height={192} minWidth={0}>
                  <PieChart>
                    <Pie
                      data={categorySlices}
                      dataKey="total"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categorySlices.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatINR(Number(value))}
                      contentStyle={{
                        backgroundColor: 'var(--color-slate-900, #0f172a)',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        fontSize: '12px',
                        padding: '8px 12px',
                      }}
                      itemStyle={{ color: '#f8fafc' }}
                      labelStyle={{ color: '#cbd5e1', fontWeight: 600 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-2 text-center">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Total</span>
                  <span className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-tight">
                    {formatINR(categoryTotal)}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {categorySlices.slice(0, 5).map((slice) => (
                  <div key={slice.category} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <span className="text-slate-700 dark:text-slate-300 font-medium truncate">
                        {slice.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums shrink-0">
                      <span className="text-slate-400 dark:text-slate-500">
                        {Math.round(slice.percentage)}%
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 w-20 text-right">
                        {formatINR(slice.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Daily Spending Trend Chart */}
            <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Daily Spending Trend
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    Total {formatINR(dailyTrend.reduce((sum, p) => sum + p.total, 0))} in last {trendRange} days
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setChartType('bar')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        chartType === 'bar'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      Bar
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartType('line')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        chartType === 'line'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      Line
                    </button>
                  </div>

                  <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setTrendRange(7)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        trendRange === 7
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      7D
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrendRange(30)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        trendRange === 30
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      30D
                    </button>
                  </div>
                </div>
              </div>

              <div className="h-56 sm:h-64 w-full min-w-0 mt-auto">
                <ResponsiveContainer width="100%" height={224} minWidth={0}>
                  {chartType === 'bar' ? (
                    <BarChart data={dailyTrend} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-100 dark:text-slate-800" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickLine={false}
                        axisLine={false}
                        interval={trendRange === 30 ? 5 : 0}
                      />
                      <YAxis
                        width={46}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(val) => (val >= 1000 ? `₹${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : `₹${val}`)}
                      />
                      <Tooltip
                        formatter={(value) => [formatINR(Number(value)), 'Spent']}
                        cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          padding: '8px 12px',
                        }}
                        itemStyle={{ color: '#34d399' }}
                        labelStyle={{ color: '#cbd5e1', fontWeight: 600 }}
                      />
                      <Bar dataKey="total" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  ) : (
                    <LineChart data={dailyTrend} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-100 dark:text-slate-800" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickLine={false}
                        axisLine={false}
                        interval={trendRange === 30 ? 5 : 0}
                      />
                      <YAxis
                        width={46}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(val) => (val >= 1000 ? `₹${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : `₹${val}`)}
                      />
                      <Tooltip
                        formatter={(value) => [formatINR(Number(value)), 'Spent']}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          padding: '8px 12px',
                        }}
                        itemStyle={{ color: '#34d399' }}
                        labelStyle={{ color: '#cbd5e1', fontWeight: 600 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="total"
                        stroke="#059669"
                        strokeWidth={2.5}
                        dot={trendRange === 7 ? { r: 3.5, fill: '#059669', strokeWidth: 0 } : false}
                        activeDot={{ r: 5, fill: '#10b981' }}
                      />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* AI Insights Preview & Recent Expenses */}
          <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Recent Expenses */}
            <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recent Expenses
                </h2>
                <button
                  type="button"
                  onClick={onNavigateHistory}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <span>View all</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentExpenses.map((exp) => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => onEditExpense(exp)}
                    className="w-full px-2 -mx-2 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 active:bg-slate-100/80 dark:active:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <CategoryIcon category={exp.category} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {exp.note || exp.category}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {exp.category} · {exp.paymentMode} · {formatDisplayDate(exp.dateTime.slice(0, 10))}
                          {formatDisplayTime(exp.dateTime) ? `, ${formatDisplayTime(exp.dateTime)}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap shrink-0">
                      {formatINR(exp.amount)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* AI Insights Preview */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Spending Insights
                </h2>
                <button
                  type="button"
                  onClick={onGenerateInsights}
                  disabled={insightsLoading}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${insightsLoading ? 'animate-spin' : ''}`} />
                  <span>{insightsReport ? 'Refresh' : 'Generate'}</span>
                </button>
              </div>

              {insightsLoading ? (
                <div className="space-y-3 py-2 flex-1">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="space-y-1.5 animate-pulse">
                      <div className="h-3.5 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                      <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
                    </div>
                  ))}
                </div>
              ) : insightsReport && insightsReport.insights.length > 0 ? (
                <div className="space-y-3.5 flex-1">
                  {insightsReport.insights.slice(0, 3).map((item, idx) => (
                    <div key={idx} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-center py-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Generate personalized observations based on your monthly budget, top categories, and weekly spending trend.
                  </p>
                  <button
                    type="button"
                    onClick={onGenerateInsights}
                    className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 transition-opacity self-start cursor-pointer"
                  >
                    Generate Insights
                  </button>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  {sampleActive ? 'Viewing sample data' : 'Personal summary'}
                </span>
                <button
                  type="button"
                  onClick={onNavigateBudget}
                  className="text-slate-700 dark:text-slate-300 font-medium hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Open full report
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
