import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Database,
  Download,
  LogOut,
  Plus,
  ReceiptText,
  RefreshCw,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type { AiInsightsReport, Category, Expense, PaymentMode, RecurringBill } from '../types';
import { BUDGET_PRESETS, CATEGORIES, PAYMENT_MODES } from '../constants';
import {
  getBudgetHealth,
  getCategoryBreakdown,
  getDashboardMetrics,
  getPaymentBreakdown,
} from '../utils/analytics';
import { formatCurrentLocalDateTime, formatINR } from '../utils/storage';
import { CategoryIcon } from './CategoryIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface BudgetInsightsViewProps {
  expenses: Expense[];
  monthlyBudget: number;
  onUpdateBudget: (amount: number) => void;
  insightsReport: AiInsightsReport | null;
  insightsLoading: boolean;
  insightsError: string | null;
  onGenerateInsights: () => void;
  sampleActive: boolean;
  onToggleSampleData: () => void;
  onExportCsv: () => void;
  onClearAllData: () => void;
  accountName: string;
  accountContact: string;
  accountPhotoUrl?: string | null;
  onSignOut: () => void;
  bills: RecurringBill[];
  onAddBill: (bill: Omit<RecurringBill, 'id' | 'paidMonths' | 'createdAt'>) => void;
  onToggleBillPaid: (id: string) => void;
  onDeleteBill: (id: string) => void;
  onLogBillAsExpense: (bill: RecurringBill) => void;
}

export function BudgetInsightsView({
  expenses,
  monthlyBudget,
  onUpdateBudget,
  insightsReport,
  insightsLoading,
  insightsError,
  onGenerateInsights,
  sampleActive,
  onToggleSampleData,
  onExportCsv,
  onClearAllData,
  accountName,
  accountContact,
  accountPhotoUrl,
  onSignOut,
  bills,
  onAddBill,
  onToggleBillPaid,
  onDeleteBill,
  onLogBillAsExpense,
}: BudgetInsightsViewProps) {
  const [budgetInput, setBudgetInput] = useState(String(monthlyBudget));
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('5');
  const [billCategory, setBillCategory] = useState<Category>('Bills');
  const [billMode, setBillMode] = useState<PaymentMode>('UPI');
  const [billError, setBillError] = useState<string | null>(null);
  const [showBillForm, setShowBillForm] = useState(false);

  useEffect(() => {
    setBudgetInput(String(monthlyBudget));
  }, [monthlyBudget]);

  const metrics = useMemo(
    () => getDashboardMetrics(expenses, monthlyBudget),
    [expenses, monthlyBudget],
  );
  const budgetHealth = useMemo(
    () => getBudgetHealth(metrics.usedPercent),
    [metrics.usedPercent],
  );
  const scopedExpenses = useMemo(
    () => (metrics.monthExpenses.length > 0 ? metrics.monthExpenses : expenses),
    [metrics.monthExpenses, expenses],
  );
  const categoryBreakdown = useMemo(
    () => getCategoryBreakdown(scopedExpenses),
    [scopedExpenses],
  );
  const paymentBreakdown = useMemo(
    () => getPaymentBreakdown(scopedExpenses),
    [scopedExpenses],
  );

  function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(budgetInput.trim());
    if (!budgetInput.trim() || !Number.isFinite(val) || val <= 0) {
      setBudgetError('Enter a valid monthly budget greater than ₹0.');
      return;
    }
    if (val > 100000000) {
      setBudgetError('Please enter a realistic monthly budget limit.');
      return;
    }
    setBudgetError(null);
    onUpdateBudget(Math.round(val));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  }

  const clampedProgress = Math.min(100, Math.max(0, metrics.usedPercent));

  const toneLabel: Record<'positive' | 'info' | 'warning', { label: string; className: string }> = {
    positive: { label: 'Good', className: 'text-emerald-700 dark:text-emerald-400' },
    info: { label: 'Note', className: 'text-blue-700 dark:text-blue-400' },
    warning: { label: 'Attention', className: 'text-amber-700 dark:text-amber-400' },
  };

  return (
    <div className="space-y-6">
      {/* Monthly Budget Limit Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex-1 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Budget Limit
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Progress bar turns green below 70%, amber between 70%–90%, and red above 90%.
              </p>
            </div>

            <form onSubmit={handleSaveBudget} className="flex flex-col sm:flex-row gap-2.5 max-w-md" noValidate>
              <div className="relative flex-1">
                <span
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                >
                  ₹
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={budgetInput}
                  onChange={(e) => {
                    setBudgetInput(e.target.value);
                    if (budgetError) setBudgetError(null);
                  }}
                  aria-label="Monthly budget limit in rupees"
                  className="w-full min-h-[46px] pl-8 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save Budget</span>
                )}
              </button>
            </form>

            {budgetError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                {budgetError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">Quick presets:</span>
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setBudgetInput(String(preset));
                    setBudgetError(null);
                    onUpdateBudget(preset);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums border transition-colors cursor-pointer ${
                    monthlyBudget === preset
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {formatINR(preset)}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:w-80 rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-700 to-teal-800 p-5 text-white space-y-3.5 shadow-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-emerald-100/90">
                Current Status
              </span>
              <span className="text-xs font-semibold text-white tabular-nums">
                {budgetHealth.label} · {Math.round(metrics.usedPercent)}%
              </span>
            </div>
            <div
              className="h-2.5 w-full bg-black/20 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round(metrics.usedPercent)}
              aria-valuemin={0}
              aria-valuemax={100}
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
            <dl className="space-y-2 pt-1 text-xs">
              <div className="flex justify-between">
                <dt className="text-emerald-100/80">Spent this month</dt>
                <dd className="font-semibold text-white tabular-nums">
                  {formatINR(metrics.monthTotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-emerald-100/80">Remaining</dt>
                <dd
                  className={`font-semibold tabular-nums ${
                    metrics.remainingBudget < 0 ? 'text-rose-200' : 'text-white'
                  }`}
                >
                  {metrics.remainingBudget < 0
                    ? `-${formatINR(Math.abs(metrics.remainingBudget))}`
                    : formatINR(metrics.remainingBudget)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-emerald-100/80">Daily average</dt>
                <dd className="font-semibold text-white tabular-nums">
                  {formatINR(metrics.dailyAverage)}/day
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-emerald-100/80">Safe daily limit</dt>
                <dd className="font-semibold text-white tabular-nums">
                  {formatINR(metrics.safeDailyLimit)}/day
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Fixed Monthly Bills Planner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Fixed Monthly Bills
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Track rent, Wi-Fi, recharge, or EMI due dates separately and log them in one tap when paid.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBillForm((v) => !v)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showBillForm ? 'Close' : 'Add Bill'}</span>
          </button>
        </div>

        {(() => {
          const currentMonthKey = formatCurrentLocalDateTime().slice(0, 7);
          const todayDay = new Date().getDate();
          const totalFixed = bills.reduce((sum, b) => sum + b.amount, 0);
          const flexibleLeft = monthlyBudget - totalFixed;
          const paidTotal = bills
            .filter((b) => b.paidMonths.includes(currentMonthKey))
            .reduce((sum, b) => sum + b.amount, 0);
          const sortedBills = [...bills].sort((a, b) => a.dueDay - b.dueDay);

          return (
            <>
              {bills.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Fixed</p>
                    <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                      {formatINR(totalFixed)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Paid This Month</p>
                    <p className="text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                      {formatINR(paidTotal)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Flexible Left</p>
                    <p
                      className={`text-sm sm:text-base font-bold tabular-nums mt-0.5 ${
                        flexibleLeft < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {flexibleLeft < 0
                        ? `-${formatINR(Math.abs(flexibleLeft))}`
                        : formatINR(flexibleLeft)}
                    </p>
                  </div>
                </div>
              )}

              {showBillForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleanTitle = billTitle.trim();
                    const amt = Number(billAmount);
                    const due = Math.min(31, Math.max(1, Math.round(Number(billDueDay) || 1)));
                    if (!cleanTitle) {
                      setBillError('Enter a bill name (e.g., Wi-Fi, Rent, Mobile Recharge).');
                      return;
                    }
                    if (!Number.isFinite(amt) || amt <= 0) {
                      setBillError('Enter an amount greater than ₹0.');
                      return;
                    }
                    setBillError(null);
                    onAddBill({
                      title: cleanTitle.slice(0, 60),
                      amount: Math.round(amt * 100) / 100,
                      category: billCategory,
                      paymentMode: billMode,
                      dueDay: due,
                    });
                    setBillTitle('');
                    setBillAmount('');
                    setBillDueDay('5');
                    setShowBillForm(false);
                  }}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3"
                  noValidate
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={billTitle}
                      onChange={(e) => setBillTitle(e.target.value)}
                      placeholder="Bill name (e.g., Rent, Wi-Fi)"
                      aria-label="Bill name"
                      className="sm:col-span-2 min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      min="1"
                      value={billAmount}
                      onChange={(e) => setBillAmount(e.target.value)}
                      placeholder="Amount ₹"
                      aria-label="Bill amount in rupees"
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label htmlFor="bill-due-day" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Due day (1–31)
                      </label>
                      <input
                        id="bill-due-day"
                        type="number"
                        min="1"
                        max="31"
                        value={billDueDay}
                        onChange={(e) => setBillDueDay(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs tabular-nums text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="bill-cat" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Category
                      </label>
                      <select
                        id="bill-cat"
                        value={billCategory}
                        onChange={(e) => setBillCategory(e.target.value as Category)}
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="bill-mode" className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Mode
                      </label>
                      <select
                        id="bill-mode"
                        value={billMode}
                        onChange={(e) => setBillMode(e.target.value as PaymentMode)}
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {PAYMENT_MODES.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {billError && (
                    <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {billError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Monthly Bill
                  </button>
                </form>
              )}

              {sortedBills.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  No fixed monthly bills added yet. Add recharge, rent, Wi-Fi, or EMI to see how much flexible budget remains each month.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedBills.map((bill) => {
                    const isPaid = bill.paidMonths.includes(currentMonthKey);
                    const daysLeft = bill.dueDay - todayDay;
                    const dueLabel = isPaid
                      ? 'Paid this month'
                      : daysLeft === 0
                        ? 'Due today'
                        : daysLeft > 0
                          ? `Due in ${daysLeft}d (${bill.dueDay})`
                          : `Overdue (${bill.dueDay})`;

                    return (
                      <div
                        key={bill.id}
                        className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                              isPaid
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                                : daysLeft < 0
                                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <CalendarDays className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold truncate ${
                                isPaid
                                  ? 'text-slate-400 dark:text-slate-500 line-through'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {bill.title}
                            </p>
                            <p
                              className={`text-xs truncate ${
                                !isPaid && daysLeft < 0
                                  ? 'text-rose-600 dark:text-rose-400 font-medium'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {dueLabel} · {bill.category} · {bill.paymentMode}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 pl-12 sm:pl-0 shrink-0">
                          <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100 mr-1">
                            {formatINR(bill.amount)}
                          </span>
                          {!isPaid && (
                            <button
                              type="button"
                              onClick={() => onLogBillAsExpense(bill)}
                              title="Mark paid and log to expenses"
                              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ReceiptText className="w-3 h-3" />
                              <span>Pay &amp; Log</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleBillPaid(bill.id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {isPaid ? 'Unmark' : 'Mark Paid'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteBill(bill.id)}
                            aria-label="Delete bill"
                            className="min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          );
        })()}
      </section>

      {/* Spending Insights Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Spending Insights
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Actionable tips based on your actual category split, weekly trend, and budget pace.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateInsights}
            disabled={insightsLoading || expenses.length === 0}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${insightsLoading ? 'animate-spin' : ''}`} />
            <span>{insightsReport ? 'Refresh Insights' : 'Generate Insights'}</span>
          </button>
        </div>

        {insightsError && (
          <p className="mb-4 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {insightsError}
          </p>
        )}

        {insightsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="py-4 border-t border-slate-100 dark:border-slate-800 animate-pulse space-y-2">
                <div className="h-4 w-2/5 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
                <div className="h-3.5 w-4/5 rounded bg-slate-100 dark:bg-slate-800/60" />
              </div>
            ))}
          </div>
        ) : insightsReport && insightsReport.insights.length > 0 ? (
          <div className="space-y-4">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {insightsReport.headline}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1">
              {insightsReport.insights.map((item, idx) => {
                const tone = toneLabel[item.tone] ?? toneLabel.info;
                return (
                  <article
                    key={idx}
                    className="py-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-1.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </h3>
                      <span className={`text-xs font-medium shrink-0 ${tone.className}`}>
                        {tone.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.detail}
                    </p>
                    {item.action && (
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                        Next step: {item.action}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 pt-2 tabular-nums">
              Updated{' '}
              {new Date(insightsReport.generatedAt).toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              })}
            </p>
          </div>
        ) : (
          <div className="py-6 border-t border-slate-100 dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {expenses.length === 0
                ? 'Add at least one expense (or load sample data below) to generate personalized spending insights.'
                : 'Click "Generate Insights" to get tailored observations on your spending habits and budget pace.'}
            </p>
          </div>
        )}
      </section>

      {/* Category & Payment Mode Breakdown Grid */}
      {(categoryBreakdown.length > 0 || paymentBreakdown.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {categoryBreakdown.length > 0 && (
            <section className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Category Share
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {categoryBreakdown.map((slice) => (
                  <div key={slice.category} className="py-3 flex items-center gap-3">
                    <CategoryIcon category={slice.category} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2 mb-1.5">
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {slice.category}
                          <span className="hidden sm:inline text-xs font-normal text-slate-400 dark:text-slate-500 ml-2 tabular-nums">
                            {slice.count} {slice.count === 1 ? 'entry' : 'entries'}
                          </span>
                        </span>
                        <div className="flex items-baseline gap-2.5 text-xs tabular-nums shrink-0">
                          <span className="text-slate-500 dark:text-slate-400">
                            {Math.round(slice.percentage)}%
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100 min-w-[64px] text-right">
                            {formatINR(slice.total)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, slice.percentage)}%`,
                            backgroundColor: slice.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {paymentBreakdown.length > 0 && (
            <section className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Payment Modes
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {paymentBreakdown.map((item) => (
                  <div key={item.mode} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {item.mode}
                        <span className="text-xs font-normal text-slate-400 dark:text-slate-500 ml-1.5 tabular-nums">
                          {item.count} {item.count === 1 ? 'txn' : 'txns'}
                        </span>
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatINR(item.total)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                        style={{ width: `${Math.min(100, item.percentage)}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                      {Math.round(item.percentage)}% of total spending
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Data & Preferences */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Data Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Your expenses and budget are saved privately to your account and stay synced across devices.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
          <PWAInstallButton variant="card" />
          <button
            type="button"
            onClick={onToggleSampleData}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              sampleActive
                ? 'border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>{sampleActive ? 'Remove Sample Data' : 'Load Sample Data'}</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={expenses.length === 0}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={expenses.length === 0}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear All Data</span>
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 sm:p-0 rounded-xl bg-rose-50/70 sm:bg-transparent dark:bg-rose-950/30 sm:dark:bg-transparent border border-rose-200/80 sm:border-0 dark:border-rose-900/50">
              <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                Delete all {expenses.length} entries?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllData();
                    setConfirmClear(false);
                  }}
                  className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Account Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {accountPhotoUrl ? (
              <img
                src={accountPhotoUrl}
                alt={accountName}
                className="w-11 h-11 rounded-full object-cover shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center shrink-0">
                <UserIcon className="w-5 h-5" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {accountName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {accountContact}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-400 dark:text-slate-500">
          <span>KharchNiti · Made by Sachin Gaud</span>
          <a
            href="/privacy.html"
            className="font-medium text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap"
          >
            Privacy Policy
          </a>
        </div>
      </section>
    </div>
  );
}
