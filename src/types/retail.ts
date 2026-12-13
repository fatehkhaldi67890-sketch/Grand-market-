export type CurrencyCode = 'DZD' | 'MAD' | 'SAR' | 'EGP' | 'USD' | 'EUR';
export type UserRole = 'owner' | 'cashier';
export type AppLang = 'ar' | 'en';
export type MainTab = 'home' | 'pos' | 'inventory' | 'customers';

export interface StoreConfig {
  id: string;
  name: string;
  logoUrl?: string;
  currency: CurrencyCode;
  whatsappNumber: string;
  dailyGoal: number;
  ownerPin: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface PromoRule {
  buyQty: number;
  discountPercent: number; // e.g. buy 3 get 4th at 50%
}

export interface Product {
  id: string;
  storeId: string;
  barcode: string;
  name: string;
  category: string;
  unit: 'piece' | 'kg' | 'liter' | 'pack';
  stock: number;
  minStock: number;
  costPrice: number;
  sellingPrice: number;
  supplierId?: string;
  shelfSlot?: string;
  promoRule?: PromoRule;
  updatedAt: string;
}

export interface ProductBatch {
  id: string;
  storeId: string;
  productId: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string; // YYYY-MM-DD
  costPrice: number;
  rescuedDiscount?: number;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  barcode: string;
  name: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  discountAmount: number;
  total: number;
  batchId?: string;
}

export interface Sale {
  id: string;
  storeId: string;
  receiptNo: string;
  items: SaleItem[];
  subtotal: number;
  discountTotal: number;
  total: number;
  totalCost: number;
  paymentMethod: 'cash' | 'credit' | 'mixed' | 'card';
  cashReceived: number;
  changeDue: number;
  customerId?: string;
  cashierRole: UserRole;
  createdAt: string;
  undone?: boolean;
  pointsAwarded?: number;
}

export interface Customer {
  id: string;
  storeId: string;
  name: string;
  phone: string;
  segment: 'loyal' | 'regular' | 'overdue';
  balance: number; // amount owed by customer
  loyaltyPoints: number;
  lastPurchaseAt?: string;
  createdAt: string;
}

export interface DebtTransaction {
  id: string;
  storeId: string;
  customerId: string;
  type: 'charge' | 'payment';
  amount: number;
  note: string;
  saleId?: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  storeId: string;
  name: string;
  phone: string;
  whatsapp: string;
  categories: string[];
  balanceOwed: number;
  lastOrderDate?: string;
  priceAlertProduct?: string;
  priceHikePercent?: number;
}

export interface Expense {
  id: string;
  storeId: string;
  title: string;
  category: 'rent' | 'electricity' | 'salaries' | 'transport' | 'other';
  amount: number;
  date: string;
  note?: string;
}

export interface ShelfSlot {
  id: string;
  storeId: string;
  code: string;
  aisle: string;
  label: string;
  productId?: string;
  status: 'ok' | 'low' | 'empty';
  lastCheckedAt?: string;
}

export interface WasteLog {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  quantity: number;
  costLoss: number;
  reason: 'expired' | 'damaged' | 'spoilage';
  createdAt: string;
}

export interface MissedRequest {
  id: string;
  storeId: string;
  itemName: string;
  notes?: string;
  count: number;
  createdAt: string;
}

export interface StorefrontOrder {
  id: string;
  storeId: string;
  customerName: string;
  customerPhone: string;
  address: string;
  items: { productId: string; name: string; qty: number; price: number }[];
  total: number;
  status: 'preparing' | 'on_the_way' | 'delivered';
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  storeId: string;
  actorRole: UserRole;
  action: string;
  details: string;
  createdAt: string;
}

export type ScholarRank = 'مبتدئ' | 'باحث' | 'خبير' | 'عالم الإدارة';

export interface MasteryPoints {
  storeId: string;
  points: number;
  rank: ScholarRank;
  badges: string[];
  zReportsCount: number;
  rescuedItemsCount: number;
  restocksCount: number;
  debtRemindersCount: number;
  lastUpdated: string;
}

export type SyncTableName =
  | 'stores'
  | 'products'
  | 'product_batches'
  | 'sales'
  | 'customers'
  | 'debts'
  | 'suppliers'
  | 'expenses'
  | 'activity_logs'
  | 'mastery_points';

export interface SyncMutation {
  id: string;
  storeId: string;
  table: SyncTableName;
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  createdAt: string;
  retries: number;
  lastError?: string;
}

export interface StoreSnapshot {
  stores: StoreConfig[];
  products: Product[];
  productBatches: ProductBatch[];
  sales: Sale[];
  customers: Customer[];
  debts: DebtTransaction[];
  suppliers: Supplier[];
  expenses: Expense[];
  shelfSlots: ShelfSlot[];
  wasteLogs: WasteLog[];
  missedRequests: MissedRequest[];
  storefrontOrders: StorefrontOrder[];
  activityLogs: ActivityLog[];
  masteryPoints: MasteryPoints[];
}
