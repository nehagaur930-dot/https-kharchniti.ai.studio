import type { Category, Expense, PaymentMode } from './types';

export const CATEGORIES: Category[] = [
  'Food',
  'Travel',
  'Shopping',
  'Bills',
  'Health',
  'Entertainment',
  'Other',
];

export const PAYMENT_MODES: PaymentMode[] = ['UPI', 'Cash', 'Card', 'Bank'];

export const DEFAULT_MONTHLY_BUDGET = 25000;

export const BUDGET_PRESETS = [10000, 15000, 25000, 40000, 60000];

export const SMART_ADD_EXAMPLES = [
  'Paid 150 for chai and samosa via UPI',
  'Auto kiraya 40 cash',
  'Swiggy dinner 420 card se',
  'Kal wifi bill 999 bank transfer',
  'Pharmacy medicine 285 gpay',
];

export const CATEGORY_CONFIG: Record<
  Category,
  {
    color: string;
    softBg: string;
    iconColor: string;
    description: string;
  }
> = {
  Food: {
    color: '#059669',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    description: 'Meals, chai, groceries',
  },
  Travel: {
    color: '#2563EB',
    softBg: 'bg-blue-50 dark:bg-blue-950/50',
    iconColor: 'text-blue-600 dark:text-blue-400',
    description: 'Auto, metro, fuel, cabs',
  },
  Shopping: {
    color: '#7C3AED',
    softBg: 'bg-violet-50 dark:bg-violet-950/50',
    iconColor: 'text-violet-600 dark:text-violet-400',
    description: 'Clothes, gadgets, essentials',
  },
  Bills: {
    color: '#D97706',
    softBg: 'bg-amber-50 dark:bg-amber-950/50',
    iconColor: 'text-amber-600 dark:text-amber-400',
    description: 'Rent, electricity, WiFi',
  },
  Health: {
    color: '#E11D48',
    softBg: 'bg-rose-50 dark:bg-rose-950/50',
    iconColor: 'text-rose-600 dark:text-rose-400',
    description: 'Medicine, doctor, gym',
  },
  Entertainment: {
    color: '#0891B2',
    softBg: 'bg-cyan-50 dark:bg-cyan-950/50',
    iconColor: 'text-cyan-600 dark:text-cyan-400',
    description: 'Movies, outings, OTT',
  },
  Other: {
    color: '#64748B',
    softBg: 'bg-slate-100 dark:bg-slate-800',
    iconColor: 'text-slate-600 dark:text-slate-400',
    description: 'Miscellaneous spends',
  },
};

function toLocalDateTimeString(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hh}:${mm}`;
}

/**
 * Generates realistic Indian daily expense sample records relative to today
 * so charts, today's total, weekly trends, and insights feel alive immediately.
 */
export function generateSampleExpenses(): Expense[] {
  const raw: Array<{
    daysAgo: number;
    hour: number;
    minute: number;
    amount: number;
    category: Category;
    paymentMode: PaymentMode;
    note: string;
  }> = [
    { daysAgo: 0, hour: 9, minute: 15, amount: 150, category: 'Food', paymentMode: 'UPI', note: 'Chai & samosa breakfast' },
    { daysAgo: 0, hour: 10, minute: 5, amount: 40, category: 'Travel', paymentMode: 'Cash', note: 'Auto kiraya to metro' },
    { daysAgo: 0, hour: 13, minute: 40, amount: 260, category: 'Food', paymentMode: 'UPI', note: 'Office thali lunch' },
    { daysAgo: 1, hour: 18, minute: 20, amount: 520, category: 'Food', paymentMode: 'Card', note: 'Fresh veggies & milk' },
    { daysAgo: 1, hour: 11, minute: 10, amount: 200, category: 'Travel', paymentMode: 'UPI', note: 'Metro card recharge' },
    { daysAgo: 2, hour: 20, minute: 45, amount: 680, category: 'Food', paymentMode: 'Card', note: 'Swiggy dinner with family' },
    { daysAgo: 3, hour: 14, minute: 30, amount: 1299, category: 'Shopping', paymentMode: 'Card', note: 'Cotton kurta order' },
    { daysAgo: 4, hour: 10, minute: 0, amount: 999, category: 'Bills', paymentMode: 'Bank', note: 'Fiber WiFi monthly bill' },
    { daysAgo: 5, hour: 16, minute: 0, amount: 340, category: 'Health', paymentMode: 'UPI', note: 'Pharmacy vitamins & balm' },
    { daysAgo: 6, hour: 21, minute: 10, amount: 450, category: 'Entertainment', paymentMode: 'UPI', note: 'PVR movie ticket' },
  ];

  return raw.map((item, index) => {
    const dateTime = toLocalDateTimeString(item.daysAgo, item.hour, item.minute);
    const safeStamp = dateTime.replace(/[^a-zA-Z0-9_-]/g, '-');
    return {
      id: `sample-${index}-${safeStamp}`,
      amount: item.amount,
      category: item.category,
      paymentMode: item.paymentMode,
      dateTime,
      note: item.note,
      createdAt: new Date(dateTime).toISOString(),
      isSample: true,
    };
  });
}

export function generateSampleUdhaarEntries(): import('./types').UdhaarEntry[] {
  const toDateKey = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sample-udhaar-1',
      person: 'Rahul',
      amount: 300,
      direction: 'gave',
      note: 'Pizza night (₹900 ÷ 3)',
      date: toDateKey(1),
      settled: false,
      createdAt: nowIso,
    },
    {
      id: 'sample-udhaar-2',
      person: 'Aman',
      amount: 450,
      direction: 'gave',
      note: 'Movie ticket split',
      date: toDateKey(3),
      settled: false,
      createdAt: nowIso,
    },
    {
      id: 'sample-udhaar-3',
      person: 'Priya',
      amount: 220,
      direction: 'borrowed',
      note: 'Auto & chai share',
      date: toDateKey(2),
      settled: false,
      createdAt: nowIso,
    },
  ];
}

export function generateSampleBills(): import('./types').RecurringBill[] {
  const monthKey = toLocalDateTimeString(0, 10, 0).slice(0, 7);
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sample-bill-1',
      title: 'Room Rent',
      amount: 4500,
      category: 'Bills',
      paymentMode: 'Bank',
      dueDay: 5,
      paidMonths: [monthKey],
      createdAt: nowIso,
    },
    {
      id: 'sample-bill-2',
      title: 'Wi-Fi Broadband',
      amount: 799,
      category: 'Bills',
      paymentMode: 'UPI',
      dueDay: 18,
      paidMonths: [],
      createdAt: nowIso,
    },
    {
      id: 'sample-bill-3',
      title: 'Mobile Recharge',
      amount: 299,
      category: 'Bills',
      paymentMode: 'UPI',
      dueDay: 24,
      paidMonths: [],
      createdAt: nowIso,
    },
  ];
}
