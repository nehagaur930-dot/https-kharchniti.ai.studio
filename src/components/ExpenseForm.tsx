import { useEffect, useState } from 'react';
import { Banknote, CreditCard, Landmark, Smartphone, X } from 'lucide-react';
import type { Category, Expense, ParsedExpenseDraft, PaymentMode } from '../types';
import { CATEGORIES, PAYMENT_MODES } from '../constants';
import { formatCurrentLocalDateTime } from '../utils/storage';
import { CategoryIcon } from './CategoryIcon';

interface ExpenseFormProps {
  initialExpense?: Expense | null;
  initialDraft?: ParsedExpenseDraft | null;
  onSave: (data: Omit<Expense, 'id' | 'createdAt'>, existingId?: string) => void;
  onCancel?: () => void;
  submitLabel?: string;
  title?: string;
  autoFocusAmount?: boolean;
}

const PAYMENT_ICONS: Record<PaymentMode, typeof Smartphone> = {
  UPI: Smartphone,
  Cash: Banknote,
  Card: CreditCard,
  Bank: Landmark,
};

export function ExpenseForm({
  initialExpense,
  initialDraft,
  onSave,
  onCancel,
  submitLabel,
  title,
  autoFocusAmount = false,
}: ExpenseFormProps) {
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<Category>('Food');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [dateTime, setDateTime] = useState(() => formatCurrentLocalDateTime());
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; dateTime?: string; note?: string }>({});

  useEffect(() => {
    if (initialExpense) {
      setAmountStr(String(initialExpense.amount));
      setCategory(initialExpense.category);
      setPaymentMode(initialExpense.paymentMode);
      setDateTime(initialExpense.dateTime.slice(0, 16));
      setNote(initialExpense.note);
      setErrors({});
    } else if (initialDraft) {
      setAmountStr(String(initialDraft.amount));
      setCategory(initialDraft.category);
      setPaymentMode(initialDraft.paymentMode);
      setDateTime(initialDraft.dateTime.slice(0, 16));
      setNote(initialDraft.note);
      setErrors({});
    } else {
      setAmountStr('');
      setCategory('Food');
      setPaymentMode('UPI');
      setDateTime(formatCurrentLocalDateTime());
      setNote('');
      setErrors({});
    }
  }, [initialExpense, initialDraft]);

  function validate(): { amount: number; dateTime: string; note: string } | null {
    const nextErrors: { amount?: string; dateTime?: string; note?: string } = {};
    const parsedAmount = Number(amountStr.trim());

    if (!amountStr.trim()) {
      nextErrors.amount = 'Enter an expense amount.';
    } else if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Amount must be greater than ₹0.';
    } else if (parsedAmount > 10000000) {
      nextErrors.amount = 'Amount seems unusually high. Please double-check.';
    }

    if (!dateTime || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dateTime)) {
      nextErrors.dateTime = 'Select a valid date and time.';
    }

    const trimmedNote = note.trim();
    if (trimmedNote.length > 120) {
      nextErrors.note = 'Keep the note under 120 characters.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return null;

    return {
      amount: Math.round(parsedAmount * 100) / 100,
      dateTime: dateTime.slice(0, 16),
      note: trimmedNote,
    };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const valid = validate();
    if (!valid) return;

    onSave(
      {
        amount: valid.amount,
        category,
        paymentMode,
        dateTime: valid.dateTime,
        note: valid.note,
      },
      initialExpense?.id,
    );

    if (!initialExpense) {
      setAmountStr('');
      setNote('');
      setDateTime(formatCurrentLocalDateTime());
      setErrors({});
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {(title || onCancel) && (
        <div className="flex items-center justify-between gap-4 pb-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {title || (initialExpense ? 'Edit Expense' : 'Add Expense')}
          </h2>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close form"
              className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      )}

      {/* Amount (₹) */}
      <div>
        <label
          htmlFor="expense-amount"
          className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
        >
          Amount (₹)
        </label>
        <div className="relative">
          <span
            className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-slate-400 dark:text-slate-500 select-none"
            aria-hidden="true"
          >
            ₹
          </span>
          <input
            id="expense-amount"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={amountStr}
            onChange={(e) => {
              setAmountStr(e.target.value);
              if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
            }}
            placeholder="0"
            autoFocus={autoFocusAmount}
            className={`w-full min-h-[62px] pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-700 focus:outline-none focus:ring-2 transition-colors ${
              errors.amount
                ? 'border-rose-500 focus:ring-rose-500/30'
                : 'border-slate-200 dark:border-slate-800 focus:border-emerald-600 focus:ring-emerald-500/30'
            }`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          {[50, 100, 200, 500].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                const current = Number(amountStr.trim());
                const next = Number.isFinite(current) && current > 0 ? current + val : val;
                setAmountStr(String(next));
                if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
              }}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              +₹{val}
            </button>
          ))}
        </div>
        {errors.amount && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {errors.amount}
          </p>
        )}
      </div>

      {/* Category */}
      <div>
        <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
          Category
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-left inline-flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <CategoryIcon category={cat} size="sm" withContainer={false} />
                <span className="truncate">{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Date & Time + Payment Mode */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0">
          <label
            htmlFor="expense-datetime"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
          >
            Date &amp; Time
          </label>
          <input
            id="expense-datetime"
            type="datetime-local"
            value={dateTime}
            onChange={(e) => {
              setDateTime(e.target.value);
              if (errors.dateTime) setErrors((prev) => ({ ...prev, dateTime: undefined }));
            }}
            className={`block w-full min-w-0 max-w-full min-h-[46px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border text-base sm:text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 transition-colors ${
              errors.dateTime
                ? 'border-rose-500 focus:ring-rose-500/30'
                : 'border-slate-200 dark:border-slate-800 focus:border-emerald-600 focus:ring-emerald-500/30'
            }`}
          />
          {errors.dateTime && (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {errors.dateTime}
            </p>
          )}
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Payment Mode
          </span>
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
            {PAYMENT_MODES.map((mode) => {
              const Icon = PAYMENT_ICONS[mode];
              const active = paymentMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentMode(mode)}
                  className={`min-h-[40px] min-w-0 px-1 sm:px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>{mode}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Note */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="expense-note"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Short Note (optional)
          </label>
          <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
            {note.length}/120
          </span>
        </div>
        <input
          id="expense-note"
          type="text"
          value={note}
          maxLength={120}
          onChange={(e) => {
            setNote(e.target.value);
            if (errors.note) setErrors((prev) => ({ ...prev, note: undefined }));
          }}
          placeholder="e.g. Chai & samosa with friends"
          className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:border-emerald-600 focus:ring-emerald-500/30 transition-colors"
        />
        {errors.note && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {errors.note}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors whitespace-nowrap flex-1 sm:flex-initial cursor-pointer"
        >
          {submitLabel || (initialExpense ? 'Update Expense' : 'Save Expense')}
        </button>
      </div>
    </form>
  );
}

interface ExpenseModalProps {
  isOpen: boolean;
  initialExpense?: Expense | null;
  initialDraft?: ParsedExpenseDraft | null;
  onSave: (data: Omit<Expense, 'id' | 'createdAt'>, existingId?: string) => void;
  onClose: () => void;
}

export function ExpenseModal({
  isOpen,
  initialExpense,
  initialDraft,
  onSave,
  onClose,
}: ExpenseModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={initialExpense ? 'Edit expense' : 'Add expense'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 max-h-[92dvh] overflow-y-auto overflow-x-hidden shadow-xl animate-slide-up pb-safe">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" aria-hidden="true" />
        <ExpenseForm
          initialExpense={initialExpense}
          initialDraft={initialDraft}
          onSave={(data, existingId) => {
            onSave(data, existingId);
            onClose();
          }}
          onCancel={onClose}
          title={initialExpense ? 'Edit Expense' : initialDraft ? 'Review & Save Expense' : 'Quick Add Expense'}
        />
      </div>
    </div>
  );
}
