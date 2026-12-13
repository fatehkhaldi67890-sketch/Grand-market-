import {createClient, SupabaseClient} from '@supabase/supabase-js';
import type {
  ActivityLog,
  Customer,
  DebtTransaction,
  Expense,
  MasteryPoints,
  Product,
  ProductBatch,
  Sale,
  StoreConfig,
  Supplier,
  SyncTableName,
} from '../types/retail';

const LS_SUPABASE_URL = 'pulse_retail_supabase_url';
const LS_SUPABASE_KEY = 'pulse_retail_supabase_anon_key';

export function getSupabaseCredentials(): {url: string; anonKey: string} {
  const envUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (envUrl && envKey) {
    return {url: envUrl, anonKey: envKey};
  }
  if (typeof window !== 'undefined') {
    return {
      url: localStorage.getItem(LS_SUPABASE_URL) || '',
      anonKey: localStorage.getItem(LS_SUPABASE_KEY) || '',
    };
  }
  return {url: '', anonKey: ''};
}

export function saveRuntimeSupabaseCredentials(url: string, anonKey: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LS_SUPABASE_URL, url.trim());
  localStorage.setItem(LS_SUPABASE_KEY, anonKey.trim());
  cachedClient = null;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const {url, anonKey} = getSupabaseCredentials();
  if (!url || !anonKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, anonKey, {
      auth: {persistSession: true, autoRefreshToken: true},
    });
  }
  return cachedClient;
}

export function isSupabaseConfigured(): boolean {
  const {url, anonKey} = getSupabaseCredentials();
  return Boolean(url && anonKey);
}

// Map local camelCase entities to snake_case Supabase table rows with store_id isolation
export function toSupabaseRow(table: SyncTableName, payload: Record<string, unknown>): Record<string, unknown> {
  switch (table) {
    case 'stores': {
      const s = payload as unknown as StoreConfig;
      return {
        id: s.id,
        name: s.name,
        logo_url: s.logoUrl ?? null,
        currency: s.currency,
        whatsapp_number: s.whatsappNumber,
        daily_goal: s.dailyGoal,
        owner_pin: s.ownerPin,
        created_at: s.createdAt,
      };
    }
    case 'products': {
      const p = payload as unknown as Product;
      return {
        id: p.id,
        store_id: p.storeId,
        barcode: p.barcode,
        name: p.name,
        category: p.category,
        unit: p.unit,
        stock: p.stock,
        min_stock: p.minStock,
        cost_price: p.costPrice,
        selling_price: p.sellingPrice,
        supplier_id: p.supplierId ?? null,
        shelf_slot: p.shelfSlot ?? null,
        promo_rule: p.promoRule ?? null,
        updated_at: p.updatedAt,
      };
    }
    case 'product_batches': {
      const b = payload as unknown as ProductBatch;
      return {
        id: b.id,
        store_id: b.storeId,
        product_id: b.productId,
        batch_number: b.batchNumber,
        quantity: b.quantity,
        expiry_date: b.expiryDate,
        cost_price: b.costPrice,
        rescued_discount: b.rescuedDiscount ?? 0,
        created_at: b.createdAt,
      };
    }
    case 'sales': {
      const s = payload as unknown as Sale;
      return {
        id: s.id,
        store_id: s.storeId,
        receipt_no: s.receiptNo,
        items: s.items,
        subtotal: s.subtotal,
        discount_total: s.discountTotal,
        total: s.total,
        total_cost: s.totalCost,
        payment_method: s.paymentMethod,
        cash_received: s.cashReceived,
        change_due: s.changeDue,
        customer_id: s.customerId ?? null,
        cashier_role: s.cashierRole,
        undone: Boolean(s.undone),
        points_awarded: s.pointsAwarded ?? 0,
        created_at: s.createdAt,
      };
    }
    case 'customers': {
      const c = payload as unknown as Customer;
      return {
        id: c.id,
        store_id: c.storeId,
        name: c.name,
        phone: c.phone,
        segment: c.segment,
        balance: c.balance,
        loyalty_points: c.loyaltyPoints,
        last_purchase_at: c.lastPurchaseAt ?? null,
        created_at: c.createdAt,
      };
    }
    case 'debts': {
      const d = payload as unknown as DebtTransaction;
      return {
        id: d.id,
        store_id: d.storeId,
        customer_id: d.customerId,
        type: d.type,
        amount: d.amount,
        note: d.note,
        sale_id: d.saleId ?? null,
        created_at: d.createdAt,
      };
    }
    case 'suppliers': {
      const sup = payload as unknown as Supplier;
      return {
        id: sup.id,
        store_id: sup.storeId,
        name: sup.name,
        phone: sup.phone,
        whatsapp: sup.whatsapp,
        categories: sup.categories,
        balance_owed: sup.balanceOwed,
        last_order_date: sup.lastOrderDate ?? null,
        price_alert_product: sup.priceAlertProduct ?? null,
        price_hike_percent: sup.priceHikePercent ?? null,
      };
    }
    case 'expenses': {
      const e = payload as unknown as Expense;
      return {
        id: e.id,
        store_id: e.storeId,
        title: e.title,
        category: e.category,
        amount: e.amount,
        date: e.date,
        note: e.note ?? null,
      };
    }
    case 'activity_logs': {
      const l = payload as unknown as ActivityLog;
      return {
        id: l.id,
        store_id: l.storeId,
        actor_role: l.actorRole,
        action: l.action,
        details: l.details,
        created_at: l.createdAt,
      };
    }
    case 'mastery_points': {
      const m = payload as unknown as MasteryPoints;
      return {
        store_id: m.storeId,
        points: m.points,
        rank: m.rank,
        badges: m.badges,
        z_reports_count: m.zReportsCount,
        rescued_items_count: m.rescuedItemsCount,
        restocks_count: m.restocksCount,
        debt_reminders_count: m.debtRemindersCount,
        last_updated: m.lastUpdated,
      };
    }
  }
}

export async function pushMutationToSupabase(
  table: SyncTableName,
  operation: 'upsert' | 'delete',
  payload: Record<string, unknown>
): Promise<{ok: boolean; error?: string}> {
  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Supabase not configured'};

  try {
    if (operation === 'delete') {
      const id = String(payload.id || '');
      const {error} = await client.from(table).delete().eq('id', id);
      if (error) return {ok: false, error: error.message};
      return {ok: true};
    }
    const row = toSupabaseRow(table, payload);
    const conflictCol = table === 'mastery_points' ? 'store_id' : 'id';
    const {error} = await client.from(table).upsert(row, {onConflict: conflictCol});
    if (error) return {ok: false, error: error.message};
    return {ok: true};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Network error'};
  }
}

export async function pullStoreFromSupabase(storeId: string): Promise<{
  ok: boolean;
  data?: {
    products: Product[];
    productBatches: ProductBatch[];
    customers: Customer[];
  };
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Supabase not configured'};

  try {
    const [prodRes, batchRes, custRes] = await Promise.all([
      client.from('products').select('*').eq('store_id', storeId),
      client.from('product_batches').select('*').eq('store_id', storeId),
      client.from('customers').select('*').eq('store_id', storeId),
    ]);
    if (prodRes.error) return {ok: false, error: prodRes.error.message};

    const products: Product[] = (prodRes.data || []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      storeId: String(r.store_id),
      barcode: String(r.barcode || ''),
      name: String(r.name),
      category: String(r.category || 'عام'),
      unit: (r.unit as Product['unit']) || 'piece',
      stock: Number(r.stock || 0),
      minStock: Number(r.min_stock || 0),
      costPrice: Number(r.cost_price || 0),
      sellingPrice: Number(r.selling_price || 0),
      supplierId: r.supplier_id ? String(r.supplier_id) : undefined,
      shelfSlot: r.shelf_slot ? String(r.shelf_slot) : undefined,
      promoRule: (r.promo_rule as Product['promoRule']) || undefined,
      updatedAt: String(r.updated_at || new Date().toISOString()),
    }));

    const productBatches: ProductBatch[] = (batchRes.data || []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      storeId: String(r.store_id),
      productId: String(r.product_id),
      batchNumber: String(r.batch_number || 'B1'),
      quantity: Number(r.quantity || 0),
      expiryDate: String(r.expiry_date),
      costPrice: Number(r.cost_price || 0),
      rescuedDiscount: Number(r.rescued_discount || 0),
      createdAt: String(r.created_at || new Date().toISOString()),
    }));

    const customers: Customer[] = (custRes.data || []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      storeId: String(r.store_id),
      name: String(r.name),
      phone: String(r.phone || ''),
      segment: (r.segment as Customer['segment']) || 'regular',
      balance: Number(r.balance || 0),
      loyaltyPoints: Number(r.loyalty_points || 0),
      lastPurchaseAt: r.last_purchase_at ? String(r.last_purchase_at) : undefined,
      createdAt: String(r.created_at || new Date().toISOString()),
    }));

    return {ok: true, data: {products, productBatches, customers}};
  } catch (err) {
    return {ok: false, error: err instanceof Error ? err.message : 'Sync pull error'};
  }
}

export const SUPABASE_SCHEMA_SQL = `-- Pulse Retail Multi-Tenant SaaS Schema + RLS (Free Tier Compatible)
create table if not exists stores (
  id text primary key,
  owner_uid uuid default auth.uid(),
  name text not null,
  logo_url text,
  currency text default 'DZD',
  whatsapp_number text,
  daily_goal numeric default 50000,
  owner_pin text default '1234',
  created_at timestamptz default now()
);

create table if not exists store_members (
  store_id text references stores(id) on delete cascade,
  user_id uuid default auth.uid(),
  role text check (role in ('owner', 'cashier')) default 'owner',
  primary key (store_id, user_id)
);

create table if not exists products (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  barcode text not null,
  name text not null,
  category text default 'عام',
  unit text default 'piece',
  stock numeric default 0,
  min_stock numeric default 5,
  cost_price numeric default 0,
  selling_price numeric default 0,
  supplier_id text,
  shelf_slot text,
  promo_rule jsonb,
  updated_at timestamptz default now()
);

create table if not exists product_batches (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  product_id text references products(id) on delete cascade not null,
  batch_number text,
  quantity numeric default 0,
  expiry_date date not null,
  cost_price numeric default 0,
  rescued_discount numeric default 0,
  created_at timestamptz default now()
);

create table if not exists sales (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  receipt_no text,
  items jsonb not null,
  subtotal numeric not null,
  discount_total numeric default 0,
  total numeric not null,
  total_cost numeric default 0,
  payment_method text default 'cash',
  cash_received numeric default 0,
  change_due numeric default 0,
  customer_id text,
  cashier_role text default 'owner',
  undone boolean default false,
  points_awarded numeric default 0,
  created_at timestamptz default now()
);

create table if not exists customers (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  name text not null,
  phone text,
  segment text default 'regular',
  balance numeric default 0,
  loyalty_points numeric default 0,
  last_purchase_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists debts (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  customer_id text references customers(id) on delete cascade not null,
  type text check (type in ('charge', 'payment')) not null,
  amount numeric not null,
  note text,
  sale_id text,
  created_at timestamptz default now()
);

create table if not exists suppliers (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  name text not null,
  phone text,
  whatsapp text,
  categories jsonb default '[]'::jsonb,
  balance_owed numeric default 0,
  last_order_date text,
  price_alert_product text,
  price_hike_percent numeric
);

create table if not exists expenses (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  title text not null,
  category text default 'other',
  amount numeric not null,
  date text not null,
  note text
);

create table if not exists activity_logs (
  id text primary key,
  store_id text references stores(id) on delete cascade not null,
  actor_role text not null,
  action text not null,
  details text,
  created_at timestamptz default now()
);

create table if not exists mastery_points (
  store_id text primary key references stores(id) on delete cascade,
  points numeric default 0,
  rank text default 'مبتدئ',
  badges jsonb default '[]'::jsonb,
  z_reports_count int default 0,
  rescued_items_count int default 0,
  restocks_count int default 0,
  debt_reminders_count int default 0,
  last_updated timestamptz default now()
);

-- Enable Multi-Tenant Row-Level Security (store_id isolation)
alter table stores enable row level security;
alter table products enable row level security;
alter table product_batches enable row level security;
alter table sales enable row level security;
alter table customers enable row level security;
alter table debts enable row level security;
alter table suppliers enable row level security;
alter table expenses enable row level security;
alter table activity_logs enable row level security;
alter table mastery_points enable row level security;

create policy "tenant_isolation_stores" on stores
  for all using (owner_uid = auth.uid() or exists (
    select 1 from store_members sm where sm.store_id = stores.id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_products" on products
  for all using (exists (
    select 1 from store_members sm where sm.store_id = products.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_batches" on product_batches
  for all using (exists (
    select 1 from store_members sm where sm.store_id = product_batches.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_sales" on sales
  for all using (exists (
    select 1 from store_members sm where sm.store_id = sales.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_customers" on customers
  for all using (exists (
    select 1 from store_members sm where sm.store_id = customers.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_debts" on debts
  for all using (exists (
    select 1 from store_members sm where sm.store_id = debts.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_suppliers" on suppliers
  for all using (exists (
    select 1 from store_members sm where sm.store_id = suppliers.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_expenses" on expenses
  for all using (exists (
    select 1 from store_members sm where sm.store_id = expenses.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_logs" on activity_logs
  for all using (exists (
    select 1 from store_members sm where sm.store_id = activity_logs.store_id and sm.user_id = auth.uid()
  ));

create policy "tenant_isolation_mastery" on mastery_points
  for all using (exists (
    select 1 from store_members sm where sm.store_id = mastery_points.store_id and sm.user_id = auth.uid()
  ));
`;
