import { X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const toneClasses =
    toast.variant === 'error'
      ? 'bg-rose-600 text-white'
      : 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(8.75rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-50 flex justify-center md:justify-end pointer-events-none"
    >
      <div
        className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg max-w-md w-full md:w-auto animate-slide-up ${toneClasses}`}
      >
        <p className="text-sm font-medium flex-1">{toast.message}</p>
        {toast.onUndo && (
          <button
            type="button"
            onClick={() => {
              toast.onUndo?.();
              onDismiss();
            }}
            className="text-sm font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 hover:opacity-85 cursor-pointer"
          >
            {toast.undoLabel || 'Undo'}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded-md hover:opacity-75 transition-opacity shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
