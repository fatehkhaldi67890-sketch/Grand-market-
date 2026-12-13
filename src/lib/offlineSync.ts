import {openDB, type DBSchema, type IDBPDatabase} from 'idb';
import type {
  ActivityLog,
  Customer,
  DebtTransaction,
  Expense,
  MasteryPoints,
  MissedRequest,
  Product,
  ProductBatch,
  Sale,
  ShelfSlot,
  StoreConfig,
  StorefrontOrder,
  StoreSnapshot,
  Supplier,
  SyncMutation,
  SyncTableName,
  WasteLog,
} from '../types/retail';
import {isSupabaseConfigured, pushMutationToSupabase} from './supabase';

const DB_NAME = 'pulse_retail_os_db';
const DB_VERSION = 1;

interface PulseRetailDB extends DBSchema {
  stores: {key: string; value: StoreConfig};
  products: {key: string; value: Product; indexes: {'by-store': string; 'by-barcode': string}};
  product_batches: {key: string; value: ProductBatch; indexes: {'by-store': string; 'by-product': string}};
  sales: {key: string; value: Sale; indexes: {'by-store': string}};
  customers: {key: string; value: Customer; indexes: {'by-store': string}};
  debts: {key: string; value: DebtTransaction; indexes: {'by-store': string; 'by-customer': string}};
  suppliers: {key: string; value: Supplier; indexes: {'by-store': string}};
  expenses: {key: string; value: Expense; indexes: {'by-store': string}};
  shelf_slots: {key: string; value: ShelfSlot; indexes: {'by-store': string}};
  waste_logs: {key: string; value: WasteLog; indexes: {'by-store': string}};
  missed_requests: {key: string; value: MissedRequest; indexes: {'by-store': string}};
  storefront_orders: {key: string; value: StorefrontOrder; indexes: {'by-store': string}};
  activity_logs: {key: string; value: ActivityLog; indexes: {'by-store': string}};
  mastery_points: {key: string; value: MasteryPoints};
  sync_queue: {key: string; value: SyncMutation; indexes: {'by-store': string}};
}

let dbPromise: Promise<IDBPDatabase<PulseRetailDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<PulseRetailDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PulseRetailDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('stores')) {
          db.createObjectStore('stores', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('products')) {
          const store = db.createObjectStore('products', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
          store.createIndex('by-barcode', 'barcode');
        }
        if (!db.objectStoreNames.contains('product_batches')) {
          const store = db.createObjectStore('product_batches', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
          store.createIndex('by-product', 'productId');
        }
        if (!db.objectStoreNames.contains('sales')) {
          const store = db.createObjectStore('sales', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('customers')) {
          const store = db.createObjectStore('customers', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('debts')) {
          const store = db.createObjectStore('debts', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
          store.createIndex('by-customer', 'customerId');
        }
        if (!db.objectStoreNames.contains('suppliers')) {
          const store = db.createObjectStore('suppliers', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('expenses')) {
          const store = db.createObjectStore('expenses', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('shelf_slots')) {
          const store = db.createObjectStore('shelf_slots', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('waste_logs')) {
          const store = db.createObjectStore('waste_logs', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('missed_requests')) {
          const store = db.createObjectStore('missed_requests', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('storefront_orders')) {
          const store = db.createObjectStore('storefront_orders', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('activity_logs')) {
          const store = db.createObjectStore('activity_logs', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
        if (!db.objectStoreNames.contains('mastery_points')) {
          db.createObjectStore('mastery_points', {keyPath: 'storeId'});
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          const store = db.createObjectStore('sync_queue', {keyPath: 'id'});
          store.createIndex('by-store', 'storeId');
        }
      },
    });
  }
  return dbPromise;
}

export async function loadAllDataForStore(storeId: string): Promise<StoreSnapshot> {
  const db = await getDB();
  const [
    stores,
    products,
    productBatches,
    sales,
    customers,
    debts,
    suppliers,
    expenses,
    shelfSlots,
    wasteLogs,
    missedRequests,
    storefrontOrders,
    activityLogs,
    mastery,
  ] = await Promise.all([
    db.getAll('stores'),
    db.getAllFromIndex('products', 'by-store', storeId),
    db.getAllFromIndex('product_batches', 'by-store', storeId),
    db.getAllFromIndex('sales', 'by-store', storeId),
    db.getAllFromIndex('customers', 'by-store', storeId),
    db.getAllFromIndex('debts', 'by-store', storeId),
    db.getAllFromIndex('suppliers', 'by-store', storeId),
    db.getAllFromIndex('expenses', 'by-store', storeId),
    db.getAllFromIndex('shelf_slots', 'by-store', storeId),
    db.getAllFromIndex('waste_logs', 'by-store', storeId),
    db.getAllFromIndex('missed_requests', 'by-store', storeId),
    db.getAllFromIndex('storefront_orders', 'by-store', storeId),
    db.getAllFromIndex('activity_logs', 'by-store', storeId),
    db.get('mastery_points', storeId),
  ]);

  return {
    stores,
    products,
    productBatches,
    sales: sales.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    customers,
    debts: debts.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    suppliers,
    expenses: expenses.sort((a, b) => b.date.localeCompare(a.date)),
    shelfSlots,
    wasteLogs: wasteLogs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    missedRequests: missedRequests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    storefrontOrders: storefrontOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    activityLogs: activityLogs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    masteryPoints: mastery ? [mastery] : [],
  };
}

export async function listStores(): Promise<StoreConfig[]> {
  const db = await getDB();
  return db.getAll('stores');
}

export async function queueSyncMutation(
  storeId: string,
  table: SyncTableName,
  operation: 'upsert' | 'delete',
  payload: Record<string, unknown>
): Promise<void> {
  const db = await getDB();
  const mutation: SyncMutation = {
    id: `${table}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    storeId,
    table,
    operation,
    payload,
    createdAt: new Date().toISOString(),
    retries: 0,
  };
  await db.put('sync_queue', mutation);
}

export async function getPendingSyncCount(): Promise<number> {
  const db = await getDB();
  return db.count('sync_queue');
}

export async function flushSyncQueue(): Promise<{synced: number; remaining: number; lastError?: string}> {
  const db = await getDB();
  const queue = await db.getAll('sync_queue');
  if (queue.length === 0) return {synced: 0, remaining: 0};
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {synced: 0, remaining: queue.length};
  }
  if (!isSupabaseConfigured()) {
    return {synced: 0, remaining: queue.length};
  }

  let synced = 0;
  let lastError: string | undefined;
  for (const item of queue) {
    const res = await pushMutationToSupabase(item.table, item.operation, item.payload);
    if (res.ok) {
      await db.delete('sync_queue', item.id);
      synced += 1;
    } else {
      lastError = res.error;
      await db.put('sync_queue', {
        ...item,
        retries: item.retries + 1,
        lastError: res.error,
      });
    }
  }
  const remaining = await db.count('sync_queue');
  return {synced, remaining, lastError};
}

type StoreObjectName =
  | 'stores'
  | 'products'
  | 'product_batches'
  | 'sales'
  | 'customers'
  | 'debts'
  | 'suppliers'
  | 'expenses'
  | 'shelf_slots'
  | 'waste_logs'
  | 'missed_requests'
  | 'storefront_orders'
  | 'activity_logs'
  | 'mastery_points';

const SYNCED_TABLES = new Set<SyncTableName>([
  'stores',
  'products',
  'product_batches',
  'sales',
  'customers',
  'debts',
  'suppliers',
  'expenses',
  'activity_logs',
  'mastery_points',
]);

export async function putEntity<K extends StoreObjectName>(
  storeName: K,
  value: PulseRetailDB[K]['value'],
  storeIdForSync?: string
): Promise<void> {
  const db = await getDB();
  await db.put(storeName, value);
  if (SYNCED_TABLES.has(storeName as SyncTableName)) {
    const sid =
      storeIdForSync ||
      ((value as {storeId?: string; id?: string}).storeId ?? (value as {id?: string}).id ?? 'default');
    await queueSyncMutation(sid, storeName as SyncTableName, 'upsert', value as unknown as Record<string, unknown>);
  }
}

export async function deleteEntity<K extends StoreObjectName>(
  storeName: K,
  key: string,
  storeIdForSync: string
): Promise<void> {
  const db = await getDB();
  await db.delete(storeName, key);
  if (SYNCED_TABLES.has(storeName as SyncTableName)) {
    await queueSyncMutation(storeIdForSync, storeName as SyncTableName, 'delete', {id: key});
  }
}

export async function restoreFullSnapshot(snapshot: StoreSnapshot): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    [
      'stores',
      'products',
      'product_batches',
      'sales',
      'customers',
      'debts',
      'suppliers',
      'expenses',
      'shelf_slots',
      'waste_logs',
      'missed_requests',
      'storefront_orders',
      'activity_logs',
      'mastery_points',
    ],
    'readwrite'
  );

  for (const s of snapshot.stores || []) await tx.objectStore('stores').put(s);
  for (const p of snapshot.products || []) await tx.objectStore('products').put(p);
  for (const b of snapshot.productBatches || []) await tx.objectStore('product_batches').put(b);
  for (const s of snapshot.sales || []) await tx.objectStore('sales').put(s);
  for (const c of snapshot.customers || []) await tx.objectStore('customers').put(c);
  for (const d of snapshot.debts || []) await tx.objectStore('debts').put(d);
  for (const sup of snapshot.suppliers || []) await tx.objectStore('suppliers').put(sup);
  for (const e of snapshot.expenses || []) await tx.objectStore('expenses').put(e);
  for (const sl of snapshot.shelfSlots || []) await tx.objectStore('shelf_slots').put(sl);
  for (const w of snapshot.wasteLogs || []) await tx.objectStore('waste_logs').put(w);
  for (const m of snapshot.missedRequests || []) await tx.objectStore('missed_requests').put(m);
  for (const o of snapshot.storefrontOrders || []) await tx.objectStore('storefront_orders').put(o);
  for (const l of snapshot.activityLogs || []) await tx.objectStore('activity_logs').put(l);
  for (const mp of snapshot.masteryPoints || []) await tx.objectStore('mastery_points').put(mp);

  await tx.done;
}

export async function factoryResetAllData(): Promise<void> {
  const db = await getDB();
  const storeNames: (keyof PulseRetailDB)[] = [
    'stores',
    'products',
    'product_batches',
    'sales',
    'customers',
    'debts',
    'suppliers',
    'expenses',
    'shelf_slots',
    'waste_logs',
    'missed_requests',
    'storefront_orders',
    'activity_logs',
    'mastery_points',
    'sync_queue',
  ];
  for (const name of storeNames) {
    // @ts-expect-error idb store names match
    await db.clear(name);
  }
}

export async function exportStoreBackupJSON(storeId: string): Promise<string> {
  const data = await loadAllDataForStore(storeId);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'Pulse Retail',
      version: 1,
      snapshot: data,
    },
    null,
    2
  );
}
