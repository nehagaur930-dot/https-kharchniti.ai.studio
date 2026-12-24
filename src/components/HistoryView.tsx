import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { Category, Expense, PaymentMode } from '../types';
import { CATEGORIES, PAYMENT_MODES } from '../constants';
import {
  formatCurrentLocalDateTime,
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
  getLocalDateKey,
} from '../utils/storage';
import { CategoryIcon } from './CategoryIcon';

type DateRangeFilter = 'all' | 'today' | '7d' | 'month' | 'custom';
type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest';

interface HistoryViewProps {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
  onExportCsv: () => void;
  onOpenAddModal: () => void;
  onLoadSampleData: () => void;
}

export function HistoryView({
  expenses,
  onEdit,
  onDelete,
  onExportCsv,
  onOpenAddModal,
  onLoadSampleData,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'All'>('All');
  const [paymentFilter, setPaymentFilter] = useState<PaymentMode | 'All'>('All');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [customDate, setCustomDate] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showFilters, setShowFilters] = useState(false);

  const todayKey = formatCurrentLocalDateTime().slice(0, 10);
  const currentMonthPrefix = todayKey.slice(0, 7);

  const sevenDaysAgoKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return expenses
      .filter((exp) => {
        if (categoryFilter !== 'All' && exp.category !== categoryFilter) return false;
        if (paymentFilter !== 'All' && exp.paymentMode !== paymentFilter) return false;

        const key = getLocalDateKey(exp.dateTime);
        if (dateRange === 'today' && key !== todayKey) return false;
        if (dateRange === '7d' && key < sevenDaysAgoKey) return false;
        if (dateRange === 'month' && !key.startsWith(currentMonthPrefix)) return false;
        if (dateRange === 'custom' && customDate && key !== customDate) return false;

        if (query) {
          const hay = `${exp.note} ${exp.category} ${exp.paymentMode} ${exp.amount}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') return a.dateTime.localeCompare(b.dateTime);
        if (sortBy === 'highest') return b.amount - a.amount;
        if (sortBy === 'lowest') return a.amount - b.amount;
        return b.dateTime.localeCompare(a.dateTime);
      });
  }, [
    expenses,
    searchQuery,
    categoryFilter,
    paymentFilter,
    dateRange,
    customDate,
    sortBy,
    todayKey,
    sevenDaysAgoKey,
    currentMonthPrefix,
  ]);

  const groupedByDate = useMemo(() => {
    if (sortBy === 'highest' || sortBy === 'lowest') {
      return [{ dateKey: 'all', label: 'Sorted by amount', items: filteredExpenses }];
    }
    const groups: Array<{ dateKey: string; label: string; items: Expense[] }> = [];
    const map = new Map<string, Expense[]>();
    for (const exp of filteredExpenses) {
      const key = getLocalDateKey(exp.dateTime);
      if (!map.has(key)) {
        const items: Expense[] = [];
        map.set(key, items);
        groups.push({ dateKey: key, label: formatDisplayDate(key), items });
      }
      map.get(key)!.push(exp);
    }
    return groups;
  }, [filteredExpenses, sortBy]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses],
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== 'All' ||
    paymentFilter !== 'All' ||
    dateRange !== 'all' ||
    Boolean(customDate);

  function clearFilters() {
    setSearchQuery('');
    setCategoryFilter('All');
    setPaymentFilter('All');
    setDateRange('all');
    setCustomDate('');
  }

  const filteredAverage =
    filteredExpenses.length > 0 ? filteredTotal / filteredExpenses.length : 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Fintech Summary Strip */}
      {expenses.length > 0 && (
        <section
          aria-label="Filtered history summary"
          className="grid grid-cols-3 gap-2.5 sm:gap-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3.5 sm:px-5 py-3 sm:py-4">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
              Total
            </p>
            <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 truncate">
              {formatINR(filteredTotal)}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3.5 sm:px-5 py-3 sm:py-4">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
              Entries
            </p>
            <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {filteredExpenses.length}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3.5 sm:px-5 py-3 sm:py-4">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
              Avg / Entry
            </p>
            <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 truncate">
              {formatINR(filteredAverage)}
            </p>
          </div>
        </section>
      )}

      {/* Search & Filters */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search expenses..."
              aria-label="Search expenses"
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            aria-expanded={showFilters}
            className={`sm:hidden min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showFilters || hasActiveFilters
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={expenses.length === 0}
            aria-label="Export CSV"
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>

        <div className={`${showFilters ? 'grid' : 'hidden'} sm:grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3`}>
          <div>
            <label htmlFor="filter-date" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Date Range
            </label>
            <select
              id="filter-date"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
              className="w-full min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="month">This Month</option>
              <option value="custom">Specific Date</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Category
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as Category | 'All')}
              className="w-full min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-payment" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Payment Mode
            </label>
            <select
              id="filter-payment"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentMode | 'All')}
              className="w-full min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30"
            >
              <option value="All">All Modes</option>
              {PAYMENT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Sort By
            </label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Amount</option>
              <option value="lowest">Lowest Amount</option>
            </select>
          </div>
        </div>

        {dateRange === 'custom' && (
          <div className="pt-1">
            <label htmlFor="filter-custom-date" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Pick Date
            </label>
            <input
              id="filter-custom-date"
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="w-full sm:w-auto min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <p className="text-slate-500 dark:text-slate-400 tabular-nums">
            Showing <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredExpenses.length}</span>{' '}
            {filteredExpenses.length === 1 ? 'expense' : 'expenses'} · Total{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">{formatINR(filteredTotal)}</span>
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Expense List */}
      {expenses.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Your expense history is empty
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            Start tracking your daily spends to search, filter, edit, or export your full history anytime.
          </p>
          <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Expense</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Load Sample Data
            </button>
          </div>
        </section>
      ) : filteredExpenses.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No matching expenses found
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
            Try clearing your search term or selecting a broader date range.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => {
            const groupTotal = group.items.reduce((sum, i) => sum + i.amount, 0);
            return (
              <section
                key={group.dateKey}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-3 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {group.label}
                    <span className="font-normal text-slate-400 dark:text-slate-500 ml-1.5 tabular-nums">
                      · {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                    </span>
                  </h3>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {formatINR(groupTotal)}
                  </span>
                </div>

                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.items.map((exp) => (
                    <li
                      key={exp.id}
                      className="px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5 sm:gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100/60 dark:active:bg-slate-800/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onEdit(exp)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <CategoryIcon category={exp.category} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {exp.note || exp.category}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
                            {exp.category} · {exp.paymentMode}
                            {group.dateKey === 'all'
                              ? ` · ${formatDisplayDate(exp.dateTime.slice(0, 10))}`
                              : ''}
                            {formatDisplayTime(exp.dateTime) ? ` · ${formatDisplayTime(exp.dateTime)}` : ''}
                          </p>
                        </div>
                      </button>

                      <div className="flex flex-col items-end sm:flex-row sm:items-center gap-1 sm:gap-3 shrink-0">
                        <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                          {formatINR(exp.amount)}
                        </span>
                        <div className="flex items-center gap-0.5 sm:gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(exp)}
                            aria-label={`Edit ${exp.note || exp.category}`}
                            className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(exp)}
                            aria-label={`Delete ${exp.note || exp.category}`}
                            className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
