import type { Expense, ParsedExpenseDraft } from '../types';
import { AiSmartAddBar } from './AiSmartAddBar';
import { ExpenseForm } from './ExpenseForm';

interface QuickAddViewProps {
  pendingDraft: ParsedExpenseDraft | null;
  onClearDraft: () => void;
  onQuickSaveDraft: (draft: ParsedExpenseDraft) => void;
  onEditDraft: (draft: ParsedExpenseDraft) => void;
  onSaveExpense: (data: Omit<Expense, 'id' | 'createdAt'>, existingId?: string) => void;
}

export function QuickAddView({
  pendingDraft,
  onClearDraft,
  onQuickSaveDraft,
  onEditDraft,
  onSaveExpense,
}: QuickAddViewProps) {
  return (
    <div className="max-w-2xl space-y-6">
      <AiSmartAddBar onQuickSave={onQuickSaveDraft} onEditDraft={onEditDraft} />

      <div className="flex items-center gap-3 text-xs text-slate-400 dark:text-slate-500">
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
        <span>Or enter details manually</span>
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <ExpenseForm
          initialDraft={pendingDraft}
          onSave={(data, id) => {
            onSaveExpense(data, id);
            onClearDraft();
          }}
          submitLabel="Add Expense"
        />
      </section>
    </div>
  );
}
