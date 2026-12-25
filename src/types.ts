export type Category =
  | 'Food'
  | 'Travel'
  | 'Shopping'
  | 'Bills'
  | 'Health'
  | 'Entertainment'
  | 'Other';

export type PaymentMode = 'UPI' | 'Cash' | 'Card' | 'Bank';

export type AppView = 'dashboard' | 'add' | 'udhaar' | 'history' | 'budget';

export type UdhaarDirection = 'gave' | 'borrowed';

export interface UdhaarEntry {
  id: string;
  person: string;
  amount: number;
  direction: UdhaarDirection;
  note: string;
  /** Local date string YYYY-MM-DD */
  date: string;
  settled: boolean;
  createdAt: string;
}

export interface RecurringBill {
  id: string;
  title: string;
  amount: number;
  category: Category;
  paymentMode: PaymentMode;
  dueDay: number;
  /** Month keys formatted as YYYY-MM when marked paid */
  paidMonths: string[];
  createdAt: string;
}

export interface Expense {
  id: string;
  amount: number;
  category: Category;
  paymentMode: PaymentMode;
  /** Local ISO datetime string formatted as YYYY-MM-DDTHH:mm */
  dateTime: string;
  note: string;
  createdAt: string;
  isSample?: boolean;
}

export interface ParsedExpenseDraft {
  amount: number;
  category: Category;
  paymentMode: PaymentMode;
  note: string;
  dateTime: string;
  summary: string;
}

export interface AiInsightItem {
  title: string;
  detail: string;
  action: string;
  tone: 'positive' | 'info' | 'warning';
}

export interface AiInsightsReport {
  headline: string;
  insights: AiInsightItem[];
  generatedAt: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  variant?: 'default' | 'success' | 'error';
  undoLabel?: string;
  onUndo?: () => void;
}
