import type {AppLang, CurrencyCode, ScholarRank} from '../types/retail';

export const CURRENCY_LABELS: Record<CurrencyCode, {ar: string; en: string}> = {
  DZD: {ar: 'دج', en: 'DZD'},
  MAD: {ar: 'د.م', en: 'MAD'},
  SAR: {ar: 'ر.س', en: 'SAR'},
  EGP: {ar: 'ج.م', en: 'EGP'},
  USD: {ar: '$', en: 'USD'},
  EUR: {ar: '€', en: 'EUR'},
};

export function formatMoney(amount: number, currency: CurrencyCode, lang: AppLang): string {
  const rounded = Math.round(amount * 100) / 100;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);
  const symbol = CURRENCY_LABELS[currency]?.[lang] || currency;
  return `${formatted} ${symbol}`;
}

export function computeScholarRank(points: number): {
  rank: ScholarRank;
  nextRank?: ScholarRank;
  nextThreshold: number;
  progressPercent: number;
} {
  if (points >= 1500) {
    return {rank: 'عالم الإدارة', nextThreshold: 1500, progressPercent: 100};
  }
  if (points >= 700) {
    return {
      rank: 'خبير',
      nextRank: 'عالم الإدارة',
      nextThreshold: 1500,
      progressPercent: Math.round(((points - 700) / 800) * 100),
    };
  }
  if (points >= 250) {
    return {
      rank: 'باحث',
      nextRank: 'خبير',
      nextThreshold: 700,
      progressPercent: Math.round(((points - 250) / 450) * 100),
    };
  }
  return {
    rank: 'مبتدئ',
    nextRank: 'باحث',
    nextThreshold: 250,
    progressPercent: Math.round((points / 250) * 100),
  };
}

export const TEXT = {
  ar: {
    brand: 'Pulse Retail',
    brandSub: 'البقالة الذكية',
    tabs: {
      home: 'الرئيسية',
      pos: 'الكاشير',
      inventory: 'المخزون',
      customers: 'العملاء',
    },
    owner: 'مالك',
    cashier: 'كاشير',
    online: 'متصل',
    offline: 'بدون إنترنت',
    pendingSync: 'بانتظار المزامنة',
    syncNow: 'مزامنة الآن',
    settings: 'الإعدادات',
    installApp: 'تثبيت التطبيق',
  },
  en: {
    brand: 'Pulse Retail',
    brandSub: 'Smart Grocery OS',
    tabs: {
      home: 'Home',
      pos: 'POS',
      inventory: 'Inventory',
      customers: 'Customers',
    },
    owner: 'Owner',
    cashier: 'Cashier',
    online: 'Online',
    offline: 'Offline',
    pendingSync: 'Pending Sync',
    syncNow: 'Sync Now',
    settings: 'Settings',
    installApp: 'Install App',
  },
} as const;
