import type { Category, ParsedExpenseDraft, PaymentMode } from '../types';

const CATEGORY_KEYWORDS: Array<{ category: Category; words: string[] }> = [
  {
    category: 'Food',
    words: [
      'chai', 'tea', 'coffee', 'samosa', 'momos', 'momo', 'maggi', 'paratha', 'roti',
      'sabzi', 'sabji', 'doodh', 'milk', 'paneer', 'biryani', 'thali', 'lunch', 'dinner',
      'breakfast', 'nashta', 'khana', 'food', 'pizza', 'burger', 'sandwich', 'snacks',
      'snack', 'zomato', 'swiggy', 'blinkit', 'zepto', 'instamart', 'bigbasket', 'grocery',
      'groceries', 'rashan', 'kirana', 'fruits', 'veggies', 'vegetable', 'water', 'paani',
      'juice', 'lassi', 'icecream', 'cake', 'mithai', 'restaurant', 'cafe', 'canteen',
    ],
  },
  {
    category: 'Travel',
    words: [
      'auto', 'rickshaw', 'erickshaw', 'e-rickshaw', 'metro', 'uber', 'ola', 'rapido',
      'cab', 'taxi', 'bus', 'train', 'irctc', 'ticket', 'flight', 'petrol', 'diesel',
      'fuel', 'cng', 'parking', 'toll', 'fastag', 'trip', 'travel', 'ride', 'bhada',
      'yatra', 'safar', 'bike', 'car', 'service',
    ],
  },
  {
    category: 'Bills',
    words: [
      'bill', 'wifi', 'wi-fi', 'broadband', 'fiber', 'jio', 'airtel', 'vi', 'bsnl',
      'recharge', 'mobile', 'phone', 'electricity', 'bijli', 'light', 'water', 'gas',
      'cylinder', 'lpg', 'rent', 'kiraya', 'room', 'flat', 'hostel', 'pg', 'emi',
      'maintenance', 'dth', 'tata play', 'insurance', 'tax', 'subscription', 'fees',
      'school', 'college', 'tuition', 'coaching',
    ],
  },
  {
    category: 'Health',
    words: [
      'medicine', 'med', 'dawai', 'dawa', 'pharmacy', 'medical', 'chemist', 'apollo',
      'doctor', 'dr', 'clinic', 'hospital', 'checkup', 'test', 'lab', 'blood', 'xray',
      'dentist', 'gym', 'protein', 'vitamin', 'vitamins', 'balm', 'tablets', 'tablet',
      'health', 'fitness', 'yoga', 'ointment', 'syrup',
    ],
  },
  {
    category: 'Entertainment',
    words: [
      'movie', 'cinema', 'pvr', 'inox', 'bookmyshow', 'netflix', 'prime', 'hotstar',
      'disney', 'sonyliv', 'zee5', 'spotify', 'youtube', 'game', 'gaming', 'concert',
      'outing', 'party', 'club', 'picnic', 'fun', 'entertainment', 'popcorn', 'bowling',
      'match', 'cricket', 'amusement',
    ],
  },
  {
    category: 'Shopping',
    words: [
      'amazon', 'flipkart', 'myntra', 'meesho', 'ajio', 'nykaa', 'zudio', 'mall',
      'clothes', 'kapde', 'shirt', 'tshirt', 'jeans', 'kurta', 'saree', 'shoes',
      'juta', 'slipper', 'chappal', 'bag', 'watch', 'phone', 'earphone', 'earbuds',
      'charger', 'laptop', 'gadget', 'electronics', 'gift', 'book', 'books', 'stationery',
      'copy', 'pen', 'notebook', 'cosmetic', 'shampoo', 'soap', 'shopping', 'order',
    ],
  },
];

const PAYMENT_KEYWORDS: Array<{ mode: PaymentMode; words: string[] }> = [
  {
    mode: 'UPI',
    words: ['upi', 'gpay', 'g-pay', 'google pay', 'phonepe', 'phone pe', 'paytm', 'bhim', 'cred', 'scan', 'qr'],
  },
  {
    mode: 'Cash',
    words: ['cash', 'nakad', 'naqad', 'hand', 'pocket', 'change', 'note'],
  },
  {
    mode: 'Card',
    words: ['card', 'debit', 'credit', 'visa', 'mastercard', 'rupay', 'swipe', 'atm'],
  },
  {
    mode: 'Bank',
    words: ['bank', 'neft', 'imps', 'rtgs', 'netbanking', 'net banking', 'transfer', 'cheque'],
  },
];

function formatLocalDateTime(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hh}:${mm}`;
}

function extractAmount(raw: string): number | null {
  const normalized = raw.replace(/,/g, '');
  const kMatch = normalized.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const val = Number(kMatch[1]) * 1000;
    if (Number.isFinite(val) && val > 0 && val <= 10000000) return Math.round(val * 100) / 100;
  }
  const currencyMatch = normalized.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d{1,2})?)/i);
  if (currencyMatch) {
    const val = Number(currencyMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 10000000) return val;
  }
  const genericMatch = normalized.match(/\b(\d+(?:\.\d{1,2})?)\b/);
  if (genericMatch) {
    const val = Number(genericMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 10000000) return val;
  }
  return null;
}

function detectCategory(lower: string): Category {
  // Handle contextual ambiguity for "kiraya" (rent vs auto/cab fare)
  if (lower.includes('kiraya')) {
    if (/\b(room|flat|ghar|house|hostel|pg|month|monthly)\b/.test(lower)) return 'Bills';
    return 'Travel';
  }
  for (const group of CATEGORY_KEYWORDS) {
    for (const word of group.words) {
      const regex = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (regex.test(lower)) {
        return group.category;
      }
    }
  }
  return 'Other';
}

function detectPaymentMode(lower: string): PaymentMode {
  for (const group of PAYMENT_KEYWORDS) {
    for (const word of group.words) {
      const regex = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (regex.test(lower)) {
        return group.mode;
      }
    }
  }
  return 'UPI';
}

function detectDate(lower: string): Date {
  const dt = new Date();
  if (/\b(parso|day before yesterday)\b/.test(lower)) {
    dt.setDate(dt.getDate() - 2);
  } else if (/\b(kal|yesterday)\b/.test(lower)) {
    dt.setDate(dt.getDate() - 1);
  }
  return dt;
}

function buildCleanNote(raw: string, category: Category): string {
  const cleaned = raw
    .replace(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d+)?\s*k?/gi, ' ')
    .replace(/\b[\d,]+(?:\.\d+)?\s*k?\s*(?:\/-|rupay|rupaye|rupees?|bucks?)?\b/gi, ' ')
    .replace(/\b(paid|spent|gave|diya|diye|kharch|via|by|with|through|using|from|for|ka|ke|ki|ko|se|mein|me|on|aaj|kal|parso|today|yesterday|upi|gpay|g-pay|phonepe|paytm|bhim|cash|nakad|naqad|card|debit|credit|bank|neft|imps|transfer)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return category;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).slice(0, 119);
}

/**
 * Instant offline-capable English & Hinglish natural-language expense parser.
 * Works with zero internet connection and zero latency.
 */
export function parseExpenseLocally(input: string): ParsedExpenseDraft | null {
  const raw = input.trim();
  if (!raw) return null;

  const amount = extractAmount(raw);
  if (!amount) return null;

  const lower = raw.toLowerCase();
  const category = detectCategory(lower);
  const paymentMode = detectPaymentMode(lower);
  const dateObj = detectDate(lower);
  const note = buildCleanNote(raw, category);

  return {
    amount,
    category,
    paymentMode,
    note,
    dateTime: formatLocalDateTime(dateObj),
    summary: `Parsed on device: ${note} (${category}, ${paymentMode})`,
  };
}
