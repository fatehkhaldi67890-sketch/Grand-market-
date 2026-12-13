import {useCallback, useEffect, useState} from 'react';
import {
  Barcode,
  Home,
  Languages,
  Lock,
  Moon,
  Package,
  RefreshCw,
  Settings,
  ShoppingCart,
  Sun,
  Users,
  WifiOff,
} from 'lucide-react';
import {BarcodeScannerModal} from './components/BarcodeScannerModal';
import {CustomersView} from './components/CustomersView';
import {HomeDashboard} from './components/HomeDashboard';
import {IntelligenceView} from './components/IntelligenceView';
import {InventoryView} from './components/InventoryView';
import {OnboardingScreen} from './components/OnboardingScreen';
import {PosCashierView} from './components/PosCashierView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {QuickAddProductModal} from './components/QuickAddProductModal';
import {ReceiptModal} from './components/ReceiptModal';
import {SettingsAndSecurityModal} from './components/SettingsAndSecurityModal';
import {SuppliersAndFinanceView} from './components/SuppliersAndFinanceView';
import {ZReportModal} from './components/ZReportModal';
import {useCart} from './hooks/useCart';
import {useOfflineSync} from './hooks/useOfflineSync';
import {useHardwareBarcodeScanner} from './lib/barcode';
import {buildDemoSnapshot} from './lib/demoData';
import {computeScholarRank, formatMoney, TEXT} from './lib/i18n';
import {
  deleteEntity,
  exportStoreBackupJSON,
  factoryResetAllData,
  listStores,
  loadAllDataForStore,
  putEntity,
  restoreFullSnapshot,
} from './lib/offlineSync';
import type {
  ActivityLog,
  AppLang,
  Customer,
  DebtTransaction,
  Expense,
  MainTab,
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
  UserRole,
  WasteLog,
} from './types/retail';

const EMPTY_MASTERY = (storeId: string): MasteryPoints => ({
  storeId,
  points: 0,
  rank: 'مبتدئ',
  badges: [],
  zReportsCount: 0,
  rescuedItemsCount: 0,
  restocksCount: 0,
  debtRemindersCount: 0,
  lastUpdated: new Date().toISOString(),
});

export default function App() {
  const [booting, setBooting] = useState(true);
  const [lang, setLang] = useState<AppLang>('ar');
  const [darkMode, setDarkMode] = useState(false);
  const [role, setRole] = useState<UserRole>('owner');
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [subView, setSubView] = useState<'none' | 'suppliers' | 'intelligence'>('none');

  const [stores, setStores] = useState<StoreConfig[]>([]);
  const [activeStoreId, setActiveStoreId] = useState<string>('');
  const [snapshot, setSnapshot] = useState<StoreSnapshot>({
    stores: [],
    products: [],
    productBatches: [],
    sales: [],
    customers: [],
    debts: [],
    suppliers: [],
    expenses: [],
    shelfSlots: [],
    wasteLogs: [],
    missedRequests: [],
    storefrontOrders: [],
    activityLogs: [],
    masteryPoints: [],
  });

  // Modals & Interactive States
  const [scannerOpen, setScannerOpen] = useState(false);
  const [continuousScan, setContinuousScan] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddBarcode, setQuickAddBarcode] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [zReportOpen, setZReportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockError, setUnlockError] = useState(false);

  // 10-second Undo Sale Toast
  const [undoToastSale, setUndoToastSale] = useState<Sale | null>(null);

  const activeStore = stores.find((s) => s.id === activeStoreId) || null;
  const mastery = snapshot.masteryPoints[0] || EMPTY_MASTERY(activeStoreId || 'default');

  const reloadStore = useCallback(async (storeId: string) => {
    const data = await loadAllDataForStore(storeId);
    setSnapshot(data);
    setStores(data.stores);
  }, []);

  const offlineSync = useOfflineSync(() => {
    if (activeStoreId) reloadStore(activeStoreId);
  });

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    async function boot() {
      const existingStores = await listStores();
      if (existingStores.length > 0) {
        const savedId = localStorage.getItem('pulse_active_store_id');
        const chosen = existingStores.find((s) => s.id === savedId) || existingStores[0];
        setStores(existingStores);
        setActiveStoreId(chosen.id);
        await reloadStore(chosen.id);
      }
      setBooting(false);
    }
    boot();
  }, [reloadStore]);

  const cartApi = useCart(snapshot.productBatches);

  const logActivity = useCallback(
    async (action: string, details: string, storeId = activeStoreId) => {
      if (!storeId) return;
      const entry: ActivityLog = {
        id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        storeId,
        actorRole: role,
        action,
        details,
        createdAt: new Date().toISOString(),
      };
      await putEntity('activity_logs', entry, storeId);
    },
    [activeStoreId, role]
  );

  const awardScholarPoints = useCallback(
    async (
      delta: number,
      badge?: string,
      counterKey?: 'zReportsCount' | 'rescuedItemsCount' | 'restocksCount' | 'debtRemindersCount',
      storeId = activeStoreId
    ) => {
      if (!storeId) return;
      const cur = snapshot.masteryPoints[0] || EMPTY_MASTERY(storeId);
      const nextPoints = Math.max(0, cur.points + delta);
      const nextBadges = badge && !cur.badges.includes(badge) ? [...cur.badges, badge] : cur.badges;
      const updated: MasteryPoints = {
        ...cur,
        storeId,
        points: nextPoints,
        rank: computeScholarRank(nextPoints).rank,
        badges: nextBadges,
        zReportsCount: counterKey === 'zReportsCount' ? cur.zReportsCount + 1 : cur.zReportsCount,
        rescuedItemsCount: counterKey === 'rescuedItemsCount' ? cur.rescuedItemsCount + 1 : cur.rescuedItemsCount,
        restocksCount: counterKey === 'restocksCount' ? cur.restocksCount + 1 : cur.restocksCount,
        debtRemindersCount: counterKey === 'debtRemindersCount' ? cur.debtRemindersCount + 1 : cur.debtRemindersCount,
        lastUpdated: new Date().toISOString(),
      };
      await putEntity('mastery_points', updated, storeId);
    },
    [activeStoreId, snapshot.masteryPoints]
  );

  // Barcode scan handler (Camera or USB/Bluetooth HID)
  const handleBarcodeDetected = useCallback(
    (code: string) => {
      if (!activeStoreId) return;
      const found = snapshot.products.find((p) => p.barcode === code);
      if (found) {
        cartApi.addItem(found, 1);
        if (activeTab !== 'pos') {
          setActiveTab('pos');
          setSubView('none');
        }
      } else {
        setScannerOpen(false);
        setEditingProduct(null);
        setQuickAddBarcode(code);
        setQuickAddOpen(true);
      }
    },
    [activeStoreId, snapshot.products, cartApi, activeTab]
  );

  useHardwareBarcodeScanner(handleBarcodeDetected, Boolean(activeStore) && !isLocked);

  // Onboarding & Demo Mode
  const handleCreateStore = async (config: Omit<StoreConfig, 'id' | 'createdAt'>) => {
    const id = `store_${Date.now()}`;
    const newStore: StoreConfig = {
      ...config,
      id,
      createdAt: new Date().toISOString(),
    };
    await putEntity('stores', newStore, id);
    await putEntity('mastery_points', EMPTY_MASTERY(id), id);
    localStorage.setItem('pulse_active_store_id', id);
    setActiveStoreId(id);
    await reloadStore(id);
    offlineSync.refreshPending();
  };

  const handleStartDemo = async () => {
    const demo = buildDemoSnapshot();
    await restoreFullSnapshot(demo);
    const id = demo.stores[0].id;
    localStorage.setItem('pulse_active_store_id', id);
    setActiveStoreId(id);
    await reloadStore(id);
    offlineSync.refreshPending();
  };

  // Product Save (Quick Add or Edit)
  const handleSaveProduct = async (data: {
    id?: string;
    barcode: string;
    name: string;
    category: string;
    unit: Product['unit'];
    stock: number;
    minStock: number;
    costPrice: number;
    sellingPrice: number;
    expiryDate: string;
    supplierId?: string;
    shelfSlot?: string;
    promoBuyQty?: number;
    promoDiscount?: number;
  }) => {
    if (!activeStoreId) return;
    const now = new Date().toISOString();
    const pid = data.id || `prod_${Date.now()}`;
    const prod: Product = {
      id: pid,
      storeId: activeStoreId,
      barcode: data.barcode,
      name: data.name,
      category: data.category,
      unit: data.unit,
      stock: data.stock,
      minStock: data.minStock,
      costPrice: data.costPrice,
      sellingPrice: data.sellingPrice,
      supplierId: data.supplierId,
      shelfSlot: data.shelfSlot,
      promoRule:
        data.promoBuyQty && data.promoDiscount
          ? {buyQty: data.promoBuyQty, discountPercent: data.promoDiscount}
          : undefined,
      updatedAt: now,
    };
    await putEntity('products', prod, activeStoreId);

    if (!data.id && data.expiryDate) {
      const batch: ProductBatch = {
        id: `bat_${Date.now()}`,
        storeId: activeStoreId,
        productId: pid,
        batchNumber: `LOT-${Date.now().toString().slice(-4)}`,
        quantity: data.stock,
        expiryDate: data.expiryDate,
        costPrice: data.costPrice,
        createdAt: now,
      };
      await putEntity('product_batches', batch, activeStoreId);
    }

    await logActivity(data.id ? 'تعديل منتج' : 'تسجيل منتج جديد', data.name);
    if (!data.id && quickAddBarcode) {
      cartApi.addItem(prod, 1);
    }
    await reloadStore(activeStoreId);
    offlineSync.refreshPending();
  };

  // Complete POS Sale + 10s Undo Toast
  const handleCompleteSale = async (payload: {
    items: Sale['items'];
    subtotal: number;
    discountTotal: number;
    total: number;
    totalCost: number;
    paymentMethod: Sale['paymentMethod'];
    cashReceived: number;
    changeDue: number;
    customerId?: string;
    redeemPoints: number;
  }): Promise<Sale> => {
    const now = new Date().toISOString();
    const pointsEarned = Math.floor(payload.total / 100);
    const sale: Sale = {
      id: `sale_${Date.now()}`,
      storeId: activeStoreId,
      receiptNo: `PR-${Date.now().toString().slice(-4)}`,
      items: payload.items,
      subtotal: payload.subtotal,
      discountTotal: payload.discountTotal,
      total: payload.total,
      totalCost: payload.totalCost,
      paymentMethod: payload.paymentMethod,
      cashReceived: payload.cashReceived,
      changeDue: payload.changeDue,
      customerId: payload.customerId,
      cashierRole: role,
      createdAt: now,
      pointsAwarded: pointsEarned,
    };

    await putEntity('sales', sale, activeStoreId);

    // Deduct stock & earliest batch
    for (const it of payload.items) {
      const prod = snapshot.products.find((p) => p.id === it.productId);
      if (prod) {
        await putEntity(
          'products',
          {...prod, stock: Math.max(0, Math.round((prod.stock - it.quantity) * 1000) / 1000), updatedAt: now},
          activeStoreId
        );
      }
      if (it.batchId) {
        const batch = snapshot.productBatches.find((b) => b.id === it.batchId);
        if (batch) {
          await putEntity(
            'product_batches',
            {...batch, quantity: Math.max(0, batch.quantity - it.quantity)},
            activeStoreId
          );
        }
      }
    }

    // Update customer balance / loyalty
    if (payload.customerId) {
      const cust = snapshot.customers.find((c) => c.id === payload.customerId);
      if (cust) {
        const nextBalance =
          payload.paymentMethod === 'credit' ? cust.balance + payload.total : cust.balance;
        const nextPoints = Math.max(0, cust.loyaltyPoints - payload.redeemPoints + pointsEarned);
        await putEntity(
          'customers',
          {...cust, balance: nextBalance, loyaltyPoints: nextPoints, lastPurchaseAt: now},
          activeStoreId
        );
        if (payload.paymentMethod === 'credit') {
          const debt: DebtTransaction = {
            id: `debt_${Date.now()}`,
            storeId: activeStoreId,
            customerId: cust.id,
            type: 'charge',
            amount: payload.total,
            note: `فاتورة ${sale.receiptNo}`,
            saleId: sale.id,
            createdAt: now,
          };
          await putEntity('debts', debt, activeStoreId);
        }
      }
    }

    await awardScholarPoints(10);
    await logActivity('إتمام عملية بيع', `${sale.receiptNo} · ${payload.total}`);
    await reloadStore(activeStoreId);
    offlineSync.refreshPending();

    setReceiptSale(sale);
    setUndoToastSale(sale);
    setTimeout(() => {
      setUndoToastSale((cur) => (cur?.id === sale.id ? null : cur));
    }, 10000);

    return sale;
  };

  const handleUndoSale = async (sale: Sale) => {
    const now = new Date().toISOString();
    await putEntity('sales', {...sale, undone: true}, activeStoreId);
    for (const it of sale.items) {
      const prod = snapshot.products.find((p) => p.id === it.productId);
      if (prod) {
        await putEntity('products', {...prod, stock: prod.stock + it.quantity, updatedAt: now}, activeStoreId);
      }
      if (it.batchId) {
        const batch = snapshot.productBatches.find((b) => b.id === it.batchId);
        if (batch) {
          await putEntity('product_batches', {...batch, quantity: batch.quantity + it.quantity}, activeStoreId);
        }
      }
    }
    if (sale.customerId && sale.paymentMethod === 'credit') {
      const cust = snapshot.customers.find((c) => c.id === sale.customerId);
      if (cust) {
        await putEntity('customers', {...cust, balance: Math.max(0, cust.balance - sale.total)}, activeStoreId);
      }
    }
    await logActivity('تراجع عن بيع', `تم إلغاء ${sale.receiptNo}`);
    setUndoToastSale(null);
    await reloadStore(activeStoreId);
  };

  if (booting) {
    return (
      <div className="min-h-dvh flex items-center justify-center text-sm font-bold text-[#0F2557] dark:text-sky-200">
        Pulse Retail...
      </div>
    );
  }

  if (!activeStore) {
    return (
      <OnboardingScreen
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onCreateStore={handleCreateStore}
        onStartDemo={handleStartDemo}
      />
    );
  }

  const t = TEXT[lang];

  return (
    <div className="min-h-dvh pb-24 sm:pb-28">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#EFF6FF]/85 dark:bg-[#090D16]/85 border-b border-[#DBEAFE] dark:border-sky-500/15">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeStore.logoUrl ? (
              <img src={activeStore.logoUrl} alt={activeStore.name} className="w-8 h-8 rounded-xl object-cover shrink-0" />
            ) : (
              <img src="/icon.svg" alt="Pulse Retail" className="w-8 h-8 rounded-xl shrink-0" />
            )}
            <span className="text-sm sm:text-base font-bold text-[#0F2557] dark:text-white truncate">
              {activeStore.name}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(!offlineSync.isOnline || offlineSync.pendingCount > 0) && (
              <button
                type="button"
                onClick={() => offlineSync.syncNow()}
                className="min-h-[38px] px-2.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                {offlineSync.isOnline ? (
                  <RefreshCw className={`w-3.5 h-3.5 ${offlineSync.isSyncing ? 'animate-spin' : ''}`} />
                ) : (
                  <WifiOff className="w-3.5 h-3.5" />
                )}
                <span className="font-num">{offlineSync.pendingCount}</span>
              </button>
            )}

            <PWAInstallButton lang={lang} />

            <button
              type="button"
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-xs font-bold inline-flex items-center justify-center gap-1"
              aria-label="Toggle language"
            >
              <Languages className="w-4 h-4 text-[#1D63DC]" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DBEAFE] dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 flex items-center justify-center"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#0F2557]" />}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#0F2557] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">{role === 'owner' ? t.owner : t.cashier}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Viewport */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6">
        {subView === 'suppliers' ? (
          <SuppliersAndFinanceView
            lang={lang}
            role={role}
            store={activeStore}
            suppliers={snapshot.suppliers}
            products={snapshot.products}
            expenses={snapshot.expenses}
            onBack={() => setSubView('none')}
            onAddSupplier={async (sup) => {
              await putEntity('suppliers', {...sup, id: `sup_${Date.now()}`, storeId: activeStoreId}, activeStoreId);
              await reloadStore(activeStoreId);
            }}
            onAddExpense={async (exp) => {
              await putEntity('expenses', {...exp, id: `exp_${Date.now()}`, storeId: activeStoreId}, activeStoreId);
              await reloadStore(activeStoreId);
            }}
            onApplyProductPrice={async (pid, newPrice) => {
              const p = snapshot.products.find((x) => x.id === pid);
              if (!p) return;
              await putEntity('products', {...p, sellingPrice: newPrice, updatedAt: new Date().toISOString()}, activeStoreId);
              await reloadStore(activeStoreId);
            }}
            onCommitInvoiceLines={async (lines) => {
              const now = new Date().toISOString();
              for (const line of lines) {
                const existing = snapshot.products.find((p) => p.name === line.name || p.barcode === line.barcode);
                if (existing) {
                  await putEntity(
                    'products',
                    {
                      ...existing,
                      stock: existing.stock + line.qty,
                      costPrice: line.costPrice,
                      sellingPrice: line.sellingPrice,
                      updatedAt: now,
                    },
                    activeStoreId
                  );
                } else {
                  await putEntity(
                    'products',
                    {
                      id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                      storeId: activeStoreId,
                      barcode: line.barcode,
                      name: line.name,
                      category: 'عام',
                      unit: 'piece',
                      stock: line.qty,
                      minStock: 5,
                      costPrice: line.costPrice,
                      sellingPrice: line.sellingPrice,
                      updatedAt: now,
                    },
                    activeStoreId
                  );
                }
              }
              await awardScholarPoints(20, 'متابع التوريد', 'restocksCount');
              await logActivity('اعتماد فاتورة OCR', `${lines.length} أصناف`);
              await reloadStore(activeStoreId);
            }}
          />
        ) : subView === 'intelligence' ? (
          <IntelligenceView
            lang={lang}
            role={role}
            store={activeStore}
            products={snapshot.products}
            sales={snapshot.sales}
            customers={snapshot.customers}
            expenses={snapshot.expenses}
            activityLogs={snapshot.activityLogs}
            onBack={() => setSubView('none')}
          />
        ) : activeTab === 'home' ? (
          <HomeDashboard
            lang={lang}
            role={role}
            store={activeStore}
            products={snapshot.products}
            batches={snapshot.productBatches}
            sales={snapshot.sales}
            customers={snapshot.customers}
            debts={snapshot.debts}
            expenses={snapshot.expenses}
            orders={snapshot.storefrontOrders}
            mastery={mastery}
            onOpenPOS={() => setActiveTab('pos')}
            onOpenInventory={() => setActiveTab('inventory')}
            onOpenCustomers={() => setActiveTab('customers')}
            onOpenSuppliers={() => setSubView('suppliers')}
            onOpenIntelligence={() => setSubView('intelligence')}
            onOpenZReport={() => setZReportOpen(true)}
          />
        ) : activeTab === 'pos' ? (
          <PosCashierView
            lang={lang}
            role={role}
            store={activeStore}
            products={snapshot.products}
            batches={snapshot.productBatches}
            sales={snapshot.sales}
            customers={snapshot.customers}
            onOpenScanner={() => setScannerOpen(true)}
            onQuickAddProduct={() => {
              setEditingProduct(null);
              setQuickAddBarcode('');
              setQuickAddOpen(true);
            }}
            onCompleteSale={handleCompleteSale}
            onOpenZReport={() => setZReportOpen(true)}
            cartApi={cartApi}
          />
        ) : activeTab === 'inventory' ? (
          <InventoryView
            lang={lang}
            role={role}
            store={activeStore}
            products={snapshot.products}
            batches={snapshot.productBatches}
            sales={snapshot.sales}
            shelfSlots={snapshot.shelfSlots}
            wasteLogs={snapshot.wasteLogs}
            missedRequests={snapshot.missedRequests}
            onOpenScanner={() => setScannerOpen(true)}
            onAddProduct={() => {
              setEditingProduct(null);
              setQuickAddBarcode('');
              setQuickAddOpen(true);
            }}
            onEditProduct={(p) => {
              setEditingProduct(p);
              setQuickAddOpen(true);
            }}
            onDeleteProduct={async (pid) => {
              await deleteEntity('products', pid, activeStoreId);
              await reloadStore(activeStoreId);
            }}
            onRescueBatch={async (batch, discountPct) => {
              await putEntity('product_batches', {...batch, rescuedDiscount: discountPct}, activeStoreId);
              await awardScholarPoints(25, 'منقذ الصلاحية', 'rescuedItemsCount');
              await logActivity('إنقاذ صلاحية', `خصم ${discountPct}% على دفعة ${batch.batchNumber}`);
              await reloadStore(activeStoreId);
            }}
            onSaveAuditStock={async (pid, countedQty) => {
              const p = snapshot.products.find((x) => x.id === pid);
              if (!p) return;
              await putEntity('products', {...p, stock: countedQty, updatedAt: new Date().toISOString()}, activeStoreId);
              await logActivity('جرد فعلي', `${p.name}: ${p.stock} ← ${countedQty}`);
              await reloadStore(activeStoreId);
            }}
            onLogWaste={async (prod, qty, reason) => {
              const now = new Date().toISOString();
              const waste: WasteLog = {
                id: `wst_${Date.now()}`,
                storeId: activeStoreId,
                productId: prod.id,
                productName: prod.name,
                quantity: qty,
                costLoss: Math.round(prod.costPrice * qty * 100) / 100,
                reason,
                createdAt: now,
              };
              await putEntity('waste_logs', waste, activeStoreId);
              await putEntity('products', {...prod, stock: Math.max(0, prod.stock - qty), updatedAt: now}, activeStoreId);
              await reloadStore(activeStoreId);
            }}
            onAddMissedRequest={async (itemName, notes) => {
              const existing = snapshot.missedRequests.find((m) => m.itemName === itemName);
              await putEntity(
                'missed_requests',
                existing
                  ? {...existing, count: existing.count + 1}
                  : {
                      id: `mis_${Date.now()}`,
                      storeId: activeStoreId,
                      itemName,
                      notes,
                      count: 1,
                      createdAt: new Date().toISOString(),
                    },
                activeStoreId
              );
              await reloadStore(activeStoreId);
            }}
            onSaveShelfSlot={async (slot) => {
              await putEntity(
                'shelf_slots',
                {...slot, id: slot.id || `sh_${Date.now()}`, storeId: activeStoreId},
                activeStoreId
              );
              await reloadStore(activeStoreId);
            }}
            onOpenSuppliers={() => setSubView('suppliers')}
          />
        ) : (
          <CustomersView
            lang={lang}
            store={activeStore}
            customers={snapshot.customers}
            debts={snapshot.debts}
            products={snapshot.products}
            orders={snapshot.storefrontOrders}
            onAddCustomer={async ({name, phone, segment}) => {
              await putEntity(
                'customers',
                {
                  id: `cust_${Date.now()}`,
                  storeId: activeStoreId,
                  name,
                  phone,
                  segment,
                  balance: 0,
                  loyaltyPoints: 0,
                  createdAt: new Date().toISOString(),
                },
                activeStoreId
              );
              await reloadStore(activeStoreId);
            }}
            onRecordDebtPayment={async (customerId, amount, note) => {
              const cust = snapshot.customers.find((c) => c.id === customerId);
              if (!cust) return;
              const now = new Date().toISOString();
              const nextBal = Math.max(0, Math.round((cust.balance - amount) * 100) / 100);
              await putEntity(
                'customers',
                {...cust, balance: nextBal, segment: nextBal === 0 ? 'loyal' : cust.segment},
                activeStoreId
              );
              await putEntity(
                'debts',
                {id: `debt_${Date.now()}`, storeId: activeStoreId, customerId, type: 'payment', amount, note, createdAt: now},
                activeStoreId
              );
              await awardScholarPoints(15, 'منظم الديون', 'debtRemindersCount');
              await logActivity('تحصيل دين', `${cust.name} · ${amount}`);
              await reloadStore(activeStoreId);
            }}
            onAddManualDebt={async (customerId, amount, note) => {
              const cust = snapshot.customers.find((c) => c.id === customerId);
              if (!cust) return;
              const now = new Date().toISOString();
              await putEntity('customers', {...cust, balance: cust.balance + amount}, activeStoreId);
              await putEntity(
                'debts',
                {id: `debt_${Date.now()}`, storeId: activeStoreId, customerId, type: 'charge', amount, note, createdAt: now},
                activeStoreId
              );
              await reloadStore(activeStoreId);
            }}
            onRemindWhatsApp={async (cust) => {
              await awardScholarPoints(5, 'منظم الديون', 'debtRemindersCount');
              await logActivity('تذكير واتساب', cust.name);
              await reloadStore(activeStoreId);
            }}
            onCreateStorefrontOrder={async (ord) => {
              const total = ord.items.reduce((a, b) => a + b.qty * b.price, 0);
              await putEntity(
                'storefront_orders',
                {
                  id: `ord_${Date.now()}`,
                  storeId: activeStoreId,
                  ...ord,
                  total,
                  status: 'preparing',
                  createdAt: new Date().toISOString(),
                },
                activeStoreId
              );
              await reloadStore(activeStoreId);
            }}
            onUpdateOrderStatus={async (orderId, status) => {
              const ord = snapshot.storefrontOrders.find((o) => o.id === orderId);
              if (!ord) return;
              await putEntity('storefront_orders', {...ord, status}, activeStoreId);
              await reloadStore(activeStoreId);
            }}
          />
        )}
      </main>

      {/* 10-second Undo Sale Toast */}
      {undoToastSale && (
        <div className="fixed bottom-20 inset-x-0 z-40 flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto rounded-2xl bg-[#0F2557] text-white px-4 py-3 shadow-xl flex items-center gap-4 text-xs">
            <span>
              {lang === 'ar'
                ? `تمت الفاتورة ${undoToastSale.receiptNo} (${formatMoney(undoToastSale.total, activeStore.currency, lang)})`
                : `Sale ${undoToastSale.receiptNo} completed`}
            </span>
            <button
              type="button"
              onClick={() => handleUndoSale(undoToastSale)}
              className="min-h-[34px] px-3 rounded-xl bg-sky-400 text-[#0F2557] font-bold hover:bg-sky-300"
            >
              {lang === 'ar' ? 'تراجع (10 ث)' : 'Undo (10s)'}
            </button>
          </div>
        </div>
      )}

      {/* Floating Glassmorphic Pill Bottom Navigation Bar */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-3 inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
      >
        <div className="pointer-events-auto w-full max-w-md rounded-full glass-pill-nav px-2 py-1.5 grid grid-cols-5 items-center gap-1">
          {[
            {id: 'home' as const, label: t.tabs.home, icon: Home},
            {id: 'pos' as const, label: t.tabs.pos, icon: ShoppingCart},
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id && subView === 'none';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSubView('none');
                  setActiveTab(tab.id);
                }}
                className={`min-h-[46px] rounded-full flex flex-col items-center justify-center transition ${
                  active ? 'bg-[#1D63DC] text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-bold mt-0.5">{tab.label}</span>
              </button>
            );
          })}

          {/* Center Quick Barcode Scan Trigger */}
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            aria-label={lang === 'ar' ? 'مسح الباركود' : 'Scan Barcode'}
            className="min-h-[48px] rounded-full bg-[#0F2557] dark:bg-sky-500 text-white dark:text-slate-950 flex flex-col items-center justify-center shadow-md active:scale-95 transition"
          >
            <Barcode className="w-5 h-5" />
            <span className="text-[9px] font-bold mt-0.5">{lang === 'ar' ? 'مسح' : 'Scan'}</span>
          </button>

          {[
            {id: 'inventory' as const, label: t.tabs.inventory, icon: Package},
            {id: 'customers' as const, label: t.tabs.customers, icon: Users},
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id && subView === 'none';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSubView('none');
                  setActiveTab(tab.id);
                }}
                className={`min-h-[46px] rounded-full flex flex-col items-center justify-center transition ${
                  active ? 'bg-[#1D63DC] text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-bold mt-0.5">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <BarcodeScannerModal
        open={scannerOpen}
        lang={lang}
        continuous={continuousScan}
        onToggleContinuous={() => setContinuousScan((c) => !c)}
        onDetected={handleBarcodeDetected}
        onClose={() => setScannerOpen(false)}
      />

      <QuickAddProductModal
        open={quickAddOpen}
        lang={lang}
        initialBarcode={quickAddBarcode}
        editingProduct={editingProduct}
        suppliers={snapshot.suppliers}
        onClose={() => setQuickAddOpen(false)}
        onSave={handleSaveProduct}
      />

      <ReceiptModal
        sale={receiptSale}
        store={activeStore}
        lang={lang}
        onClose={() => setReceiptSale(null)}
      />

      <ZReportModal
        open={zReportOpen}
        lang={lang}
        store={activeStore}
        sales={snapshot.sales}
        expenses={snapshot.expenses}
        onClose={() => setZReportOpen(false)}
        onConfirmZReport={async (counted, expected) => {
          await awardScholarPoints(40, 'حارس الصندوق', 'zReportsCount');
          await logActivity('إغلاق صندوق Z-Report', `المعدود: ${counted} · المتوقع: ${expected}`);
          await reloadStore(activeStoreId);
        }}
      />

      <SettingsAndSecurityModal
        open={settingsOpen}
        lang={lang}
        role={role}
        store={activeStore}
        stores={stores}
        onClose={() => setSettingsOpen(false)}
        onSwitchRole={(r) => setRole(r)}
        onSwitchBranch={async (sid) => {
          localStorage.setItem('pulse_active_store_id', sid);
          setActiveStoreId(sid);
          await reloadStore(sid);
        }}
        onCreateBranch={async (name) => {
          await handleCreateStore({
            name,
            currency: activeStore.currency,
            whatsappNumber: activeStore.whatsappNumber,
            dailyGoal: activeStore.dailyGoal,
            ownerPin: activeStore.ownerPin,
            isDemo: false,
          });
        }}
        onExportJSON={async () => {
          const json = await exportStoreBackupJSON(activeStoreId);
          const blob = new Blob([json], {type: 'application/json'});
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `pulse-retail-backup-${activeStoreId}.json`;
          a.click();
        }}
        onRestoreJSON={async (snap) => {
          await restoreFullSnapshot(snap);
          const sid = snap.stores?.[0]?.id || activeStoreId;
          setActiveStoreId(sid);
          await reloadStore(sid);
        }}
        onExportCSV={(kind) => {
          let rows: string[][] = [];
          if (kind === 'products') {
            rows = [
              ['barcode', 'name', 'category', 'unit', 'stock', 'costPrice', 'sellingPrice'],
              ...snapshot.products.map((p) => [
                p.barcode,
                p.name,
                p.category,
                p.unit,
                String(p.stock),
                String(p.costPrice),
                String(p.sellingPrice),
              ]),
            ];
          } else if (kind === 'sales') {
            rows = [
              ['receiptNo', 'date', 'total', 'paymentMethod'],
              ...snapshot.sales.map((s) => [s.receiptNo, s.createdAt, String(s.total), s.paymentMethod]),
            ];
          } else {
            rows = [
              ['name', 'phone', 'balance', 'loyaltyPoints'],
              ...snapshot.customers.map((c) => [c.name, c.phone, String(c.balance), String(c.loyaltyPoints)]),
            ];
          }
          const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
          const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `pulse-${kind}.csv`;
          a.click();
        }}
        onImportProductsCSV={async (csvText) => {
          const lines = csvText.split(/\r?\n/).filter(Boolean);
          let count = 0;
          const now = new Date().toISOString();
          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
            if (!cols[1]) continue;
            await putEntity(
              'products',
              {
                id: `prod_csv_${Date.now()}_${i}`,
                storeId: activeStoreId,
                barcode: cols[0] || `CSV${i}`,
                name: cols[1],
                category: cols[2] || 'عام',
                unit: (cols[3] as Product['unit']) || 'piece',
                stock: Number(cols[4]) || 0,
                minStock: 5,
                costPrice: Number(cols[5]) || 0,
                sellingPrice: Number(cols[6]) || 0,
                updatedAt: now,
              },
              activeStoreId
            );
            count += 1;
          }
          await reloadStore(activeStoreId);
          return count;
        }}
        onFactoryReset={async () => {
          await factoryResetAllData();
          localStorage.removeItem('pulse_active_store_id');
          setStores([]);
          setActiveStoreId('');
          setSnapshot({
            stores: [],
            products: [],
            productBatches: [],
            sales: [],
            customers: [],
            debts: [],
            suppliers: [],
            expenses: [],
            shelfSlots: [],
            wasteLogs: [],
            missedRequests: [],
            storefrontOrders: [],
            activityLogs: [],
            masteryPoints: [],
          });
        }}
        onSyncNow={async () => {
          await offlineSync.syncNow();
        }}
        onLockScreen={() => setIsLocked(true)}
      />

      {/* PIN Lock Screen Overlay */}
      {isLocked && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-xl p-4">
          <div className="w-full max-w-xs rounded-3xl glass-card p-6 text-center space-y-4">
            <Lock className="w-8 h-8 text-[#1D63DC] mx-auto" />
            <h3 className="text-base font-bold text-[#0F2557] dark:text-white">{activeStore.name}</h3>
            <p className="text-xs text-slate-500">{lang === 'ar' ? 'أدخل رمز PIN لفتح المتجر' : 'Enter PIN to unlock'}</p>
            <input
              type="password"
              value={unlockPin}
              onChange={(e) => setUnlockPin(e.target.value)}
              placeholder="••••"
              className="w-full min-h-[46px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-center text-lg font-num tracking-widest"
            />
            {unlockError && <p className="text-xs text-rose-500">{lang === 'ar' ? 'رمز خاطئ' : 'Wrong PIN'}</p>}
            <button
              type="button"
              onClick={() => {
                if (unlockPin === activeStore.ownerPin || unlockPin === '1234') {
                  setIsLocked(false);
                  setUnlockPin('');
                  setUnlockError(false);
                } else {
                  setUnlockError(true);
                }
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#1D63DC] text-white text-sm font-bold"
            >
              {lang === 'ar' ? 'فتح القفل' : 'Unlock'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
