import { useState } from 'react';
import { ArrowRight, Check, Loader2, Pencil, X } from 'lucide-react';
import type { ParsedExpenseDraft } from '../types';
import { SMART_ADD_EXAMPLES } from '../constants';
import { formatCurrentLocalDateTime, formatDisplayDate, formatDisplayTime, formatINR } from '../utils/storage';
import { CategoryIcon } from './CategoryIcon';
import { getApiUrl } from '../utils/api';
import { parseExpenseLocally } from '../utils/localExpenseParser';

interface AiSmartAddBarProps {
  onQuickSave: (draft: ParsedExpenseDraft) => void;
  onEditDraft: (draft: ParsedExpenseDraft) => void;
  compact?: boolean;
}

export function AiSmartAddBar({ onQuickSave, onEditDraft, compact = false }: AiSmartAddBarProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParsedExpenseDraft | null>(null);

  async function handleParse(textToParse?: string) {
    const query = (textToParse ?? input).trim();
    if (!query) {
      setError('Type an expense like "chai aur samosa 150 upi".');
      return;
    }

    setError(null);
    setDraft(null);

    // Offline-first: parse immediately on-device without waiting for internet
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const localDraft = parseExpenseLocally(query);
      if (localDraft) {
        setDraft(localDraft);
      } else {
        setError('Include an amount like "chai 20 cash" or "auto 80 upi".');
      }
      return;
    }

    setIsLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);

    try {
      const response = await fetch(getApiUrl('/api/ai/parse-expense'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: query,
          currentLocalDateTime: formatCurrentLocalDateTime(),
        }),
        signal: controller.signal,
      });

      const data = (await response.json()) as Partial<ParsedExpenseDraft> & { error?: string };
      if (
        response.ok &&
        typeof data.amount === 'number' &&
        data.category &&
        data.paymentMode &&
        data.dateTime
      ) {
        setDraft({
          amount: data.amount,
          category: data.category,
          paymentMode: data.paymentMode,
          note: data.note || query,
          dateTime: data.dateTime,
          summary: data.summary || '',
        });
        return;
      }

      const fallback = parseExpenseLocally(query);
      if (fallback) {
        setDraft(fallback);
      } else {
        setError(data.error || 'Include an amount like "chai 20 cash" or "auto 80 upi".');
      }
    } catch {
      const fallback = parseExpenseLocally(query);
      if (fallback) {
        setDraft(fallback);
      } else {
        setError('Include an amount like "chai 20 cash" or "auto 80 upi".');
      }
    } finally {
      window.clearTimeout(timer);
      setIsLoading(false);
    }
  }

  function handleConfirmSave() {
    if (!draft) return;
    onQuickSave(draft);
    setDraft(null);
    setInput('');
    setError(null);
  }

  function handleEditBeforeSave() {
    if (!draft) return;
    onEditDraft(draft);
    setDraft(null);
    setInput('');
    setError(null);
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Smart Add
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Type in English or Hinglish to log quickly.
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleParse();
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <label htmlFor="smart-add-input" className="sr-only">
          Describe your expense
        </label>
        <input
          id="smart-add-input"
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (error) setError(null);
          }}
          placeholder='e.g. "Chai 150 UPI" or "Auto kiraya 40 cash"'
          maxLength={280}
          className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600 dark:focus:border-emerald-500 transition-colors"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Parsing</span>
            </>
          ) : (
            <>
              <span>Parse Expense</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {!compact && !draft && (
        <div className="flex items-center gap-2 mt-3 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap text-xs text-slate-500 dark:text-slate-400">
          <span className="shrink-0">Try:</span>
          {SMART_ADD_EXAMPLES.slice(0, 3).map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setInput(example);
                void handleParse(example);
              }}
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              {example}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      {draft && (
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <CategoryIcon category={draft.category} />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatINR(draft.amount)}
                  </span>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                    {draft.note}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {draft.category} · {draft.paymentMode} · {formatDisplayDate(draft.dateTime.slice(0, 10))}
                  {formatDisplayTime(draft.dateTime) ? `, ${formatDisplayTime(draft.dateTime)}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={handleEditBeforeSave}
                className="flex-1 sm:flex-initial min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmSave}
                className="flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Discard parsed expense"
                className="min-h-[42px] min-w-[42px] rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
