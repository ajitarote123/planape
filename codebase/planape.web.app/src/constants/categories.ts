import type { CurrencyCode, PaymentMethodTag } from '@/types';

export interface MoneyCategoryDef {
  id: string;
  label: string;
  emoji: string;
  color: string;
  type: 'expense' | 'income';
  keywords: string[];
}

export const EXPENSE_CATEGORIES: readonly MoneyCategoryDef[] = [
  {
    id: 'Food & Chai',
    label: 'Food & Chai',
    emoji: '☕',
    color: '#F97316',
    type: 'expense',
    keywords: ['chai', 'coffee', 'tea', 'food', 'lunch', 'dinner', 'breakfast', 'tiffin', 'zomato', 'swiggy', 'snack'],
  },
  {
    id: 'Groceries',
    label: 'Groceries',
    emoji: '🥬',
    color: '#10B981',
    type: 'expense',
    keywords: ['grocery', 'groceries', 'milk', 'sabzi', 'zepto', 'blinkit', 'bigbasket', 'kirana', 'fruits'],
  },
  {
    id: 'Travel & Metro',
    label: 'Travel & Metro',
    emoji: '🚇',
    color: '#06B6D4',
    type: 'expense',
    keywords: ['metro', 'auto', 'cab', 'uber', 'ola', 'rapido', 'bus', 'train', 'petrol', 'fuel', 'travel'],
  },
  {
    id: 'Bills & Recharge',
    label: 'Bills & Recharge',
    emoji: '📱',
    color: '#6366F1',
    type: 'expense',
    keywords: ['bill', 'recharge', 'jio', 'airtel', 'wifi', 'broadband', 'electricity', 'water', 'gas', 'rent', 'emi'],
  },
  {
    id: 'Shopping',
    label: 'Shopping',
    emoji: '🛍️',
    color: '#EC4899',
    type: 'expense',
    keywords: ['shopping', 'amazon', 'flipkart', 'myntra', 'clothes', 'shoes', 'order'],
  },
  {
    id: 'Health',
    label: 'Health',
    emoji: '💊',
    color: '#EF4444',
    type: 'expense',
    keywords: ['health', 'medicine', 'doctor', 'pharmacy', 'gym', 'fitness', 'hospital'],
  },
  {
    id: 'Family',
    label: 'Family',
    emoji: '🏠',
    color: '#F59E0B',
    type: 'expense',
    keywords: ['family', 'parents', 'mom', 'dad', 'home', 'gift', 'school', 'festival'],
  },
  {
    id: 'Entertainment',
    label: 'Entertainment',
    emoji: '🎬',
    color: '#8B5CF6',
    type: 'expense',
    keywords: ['movie', 'netflix', 'spotify', 'youtube', 'game', 'concert', 'book'],
  },
  {
    id: 'Other',
    label: 'Other',
    emoji: '📦',
    color: '#64748B',
    type: 'expense',
    keywords: [],
  },
] as const;

export const INCOME_CATEGORIES: readonly MoneyCategoryDef[] = [
  {
    id: 'Salary/Allowance',
    label: 'Salary / Allowance',
    emoji: '💼',
    color: '#10B981',
    type: 'income',
    keywords: ['salary', 'allowance', 'stipend', 'paycheck', 'pocket money'],
  },
  {
    id: 'Freelance/Bonus',
    label: 'Freelance / Bonus',
    emoji: '⚡',
    color: '#06B6D4',
    type: 'income',
    keywords: ['freelance', 'bonus', 'client', 'project', 'invoice', 'side hustle'],
  },
  {
    id: 'Cashback/Refund',
    label: 'Cashback / Refund',
    emoji: '🎁',
    color: '#F59E0B',
    type: 'income',
    keywords: ['cashback', 'refund', 'reward', 'dividend'],
  },
  {
    id: 'Family/Gift',
    label: 'Family / Gift',
    emoji: '🤝',
    color: '#8B5CF6',
    type: 'income',
    keywords: ['gift', 'family', 'reimbursement'],
  },
] as const;

export const ALL_MONEY_CATEGORIES: readonly MoneyCategoryDef[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
];

export const PAYMENT_TAGS: readonly {
  id: PaymentMethodTag;
  label: string;
  emoji: string;
}[] = [
  { id: 'upi', label: 'UPI', emoji: '⚡' },
  { id: 'cash', label: 'Cash', emoji: '💵' },
  { id: 'card', label: 'Card', emoji: '💳' },
  { id: 'bank', label: 'Bank', emoji: '🏦' },
] as const;

export const CURRENCY_OPTIONS: readonly {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
}[] = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)', locale: 'en-IN' },
  { code: 'USD', symbol: '$', label: 'US Dollar ($)', locale: 'en-US' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)', locale: 'de-DE' },
] as const;

export function getCategoryMeta(categoryName: string): MoneyCategoryDef {
  return (
    ALL_MONEY_CATEGORIES.find(
      (c) => c.id.toLowerCase() === categoryName.toLowerCase() || c.label.toLowerCase() === categoryName.toLowerCase(),
    ) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
  );
}

export function inferExpenseCategory(text: string): string {
  const lower = text.toLowerCase();
  for (const cat of EXPENSE_CATEGORIES) {
    if (cat.keywords.some((kw) => lower.includes(kw))) {
      return cat.id;
    }
  }
  return 'Other';
}
