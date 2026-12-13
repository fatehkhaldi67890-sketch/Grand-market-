import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  Barcode,
  Camera,
  ClipboardCheck,
  Edit3,
  LayoutGrid,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import {useArabicSearch} from '../hooks/useArabicSearch';
import {formatMoney} from '../lib/i18n';
import type {
  AppLang,
  MissedRequest,
  Product,
  ProductBatch,
  Sale,
  ShelfSlot,
  StoreConfig,
  UserRole,
  WasteLog,
} from '../types/retail';

interface InventoryViewProps {
  lang: AppLang;
  role: UserRole;
  store: StoreConfig;
  products: Product[];
  batches: ProductBatch[];
  sales: Sale[];
  shelfSlots: ShelfSlot[];
  wasteLogs: WasteLog[];
  missedRequests: MissedRequest[];
  onOpenScanner: () => void;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => Promise<void>;
  onRescueBatch: (batch: ProductBatch, discountPercent: number) => Promise<void>;
  onSaveAuditStock: (productId: string, countedQty: number) => Promise<void>;
  onLogWaste: (product: Product, qty: number, reason: WasteLog['reason']) => Promise<void>;
  onAddMissedRequest: (itemName: string, notes: string) => Promise<void>;
  onSaveShelfSlot: (slot: Omit<ShelfSlot, 'id' | 'storeId'> & {id?: string}) => Promise<void>;
  onOpenSuppliers: () => void;
}

type InvSubTab = 'products' | 'rescue' | 'shelves' | 'audit';

export const InventoryView: React.FC<InventoryViewProps> = ({
  lang,
  role,
  store,
  products,
  batches,
  sales,
  shelfSlots,
  wasteLogs,
  missedRequests,
  onOpenScanner,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onRescueBatch,
  onSaveAuditStock,
  onLogWaste,
  onAddMissedRequest,
  onSaveShelfSlot,
  onOpenSuppliers,
}) => {
  const [subTab, setSubTab] = useState<InvSubTab>('products');
  const [query, setQuery] = useState('');
  const [auditCounts, setAuditCounts] = useState<Record<string, string>>({});
  const [wasteProductId, setWasteProductId] = useState('');
  const [wasteQty, setWasteQty] = useState('1');
  const [wasteReason, setWasteReason] = useState<WasteLog['reason']>('expired');
  const [missedName, setMissedName] = useState('');
  const [missedNotes, setMissedNotes] = useState('');

  const [slotCode, setSlotCode] = useState('');
  const [slotAisle, setSlotAisle] = useState('');
  const [slotLabel, setSlotLabel] = useState('');
  const [slotProductId, setSlotProductId] = useState('');

  const filtered = useArabicSearch(products, query, (p) => `${p.name} ${p.barcode} ${p.category}`);

  // Daily velocity per product (last 7 days) for stock depletion forecasting
  const velocityMap = useMemo(() => {
    const map = new Map<string, number>();
    const cutoff = Date.now() - 7 * 86400000;
    for (const s of sales) {
      if (s.undone || new Date(s.createdAt).getTime() < cutoff) continue;
      for (const it of s.items) {
        map.set(it.productId, (map.get(it.productId) || 0) + it.quantity);
      }
    }
    const perDay = new Map<string, number>();
    map.forEach((totalQty, pid) => perDay.set(pid, totalQty / 7));
    return perDay;
  }, [sales]);

  const batchesByProduct = useMemo(() => {
    const map = new Map<string, ProductBatch[]>();
    for (const b of batches) {
      if (b.quantity <= 0) continue;
      const arr = map.get(b.productId) || [];
      arr.push(b);
      map.set(b.productId, arr);
    }
    map.forEach((arr) => arr.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)));
    return map;
  }, [batches]);

  const nearExpiryBatches = useMemo(() => {
    const now = Date.now();
    return batches
      .filter((b) => b.quantity > 0)
      .map((b) => {
        const daysLeft = Math.ceil((new Date(b.expiryDate).getTime() - now) / 86400000);
        const product = products.find((p) => p.id === b.productId);
        return {batch: b, daysLeft, product};
      })
      .filter((x) => x.product && x.daysLeft <= 21)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [batches, products]);

  return (
    <div className="space-y-4">
      {/* Sub-navigation + Top Actions */}
      <div className="rounded-3xl glass-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            {id: 'products' as const, label: lang === 'ar' ? 'السلع والدفعات' : 'Products', icon: Package},
            {id: 'rescue' as const, label: lang === 'ar' ? `إنقاذ الصلاحية (${nearExpiryBatches.length})` : `Waste Rescue (${nearExpiryBatches.length})`, icon: Sparkles},
            {id: 'shelves' as const, label: lang === 'ar' ? 'خريطة الرفوف' : 'Shelf Map', icon: LayoutGrid},
            {id: 'audit' as const, label: lang === 'ar' ? 'الجرد والتالف' : 'Audit & Waste', icon: ClipboardCheck},
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                  subTab === tab.id
                    ? 'bg-[#0F2557] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSuppliers}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:border-[#1D63DC]"
          >
            <Truck className="w-4 h-4 text-[#1D63DC]" />
            <span>{lang === 'ar' ? 'الموردون والـ OCR' : 'Suppliers & OCR'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="min-h-[42px] px-3.5 rounded-xl bg-sky-100 dark:bg-sky-900/40 text-[#0F2557] dark:text-sky-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Barcode className="w-4 h-4" />
            <span>{lang === 'ar' ? 'مسح' : 'Scan'}</span>
          </button>
          <button
            type="button"
            onClick={onAddProduct}
            className="min-h-[42px] px-4 rounded-xl bg-[#1D63DC] hover:bg-[#1752BA] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إضافة منتج' : 'Add'}</span>
          </button>
        </div>
      </div>

      {/* SubTab 1: Products & Batches */}
      {subTab === 'products' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-4" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث في المخزون بالاسم أو الباركود...' : 'Search inventory...'}
              className="w-full min-h-[46px] rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 ps-11 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63DC]"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-3xl glass-card p-10 text-center">
              <Package className="w-10 h-10 text-slate-400 mx-auto" />
              <h3 className="mt-3 text-sm font-bold text-[#0F2557] dark:text-white">
                {lang === 'ar' ? 'المخزون فارغ حالياً' : 'Inventory is empty'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {lang === 'ar' ? 'استخدم ماسح الباركود أو زر إضافة منتج لإدخال أول سلعة.' : 'Scan a barcode or tap Add Product to begin.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filtered.map((p) => {
                const pBatches = batchesByProduct.get(p.id) || [];
                const earliest = pBatches[0];
                const dailyRate = velocityMap.get(p.id) || 0;
                const daysLeftStock = dailyRate > 0 ? Math.round(p.stock / dailyRate) : null;
                const marginPct =
                  p.sellingPrice > 0
                    ? Math.round(((p.sellingPrice - p.costPrice) / p.sellingPrice) * 1000) / 10
                    : 0;

                return (
                  <div key={p.id} className="rounded-3xl glass-card p-4 sm:p-5 flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">{p.name}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-num">
                          {p.barcode} · {p.category} {p.shelfSlot ? `· ${lang === 'ar' ? 'رف' : 'Shelf'} ${p.shelfSlot}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditProduct(p)}
                          className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
                          aria-label="Edit product"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {role === 'owner' && (
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(p.id)}
                            className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center text-rose-500"
                            aria-label="Delete product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <div>
                        <span className="text-slate-500 block">{lang === 'ar' ? 'سعر البيع' : 'Sell'}</span>
                        <span className="font-num font-bold text-[#1D63DC] dark:text-sky-300">
                          {formatMoney(p.sellingPrice, store.currency, lang)}
                        </span>
                      </div>
                      {role === 'owner' ? (
                        <div>
                          <span className="text-slate-500 block">{lang === 'ar' ? 'التكلفة / الهامش' : 'Cost / Margin'}</span>
                          <span className="font-num font-bold">
                            {formatMoney(p.costPrice, store.currency, lang)} ({marginPct}%)
                          </span>
                        </div>
                      ) : (
                        <div>
                          <span className="text-slate-500 block">{lang === 'ar' ? 'الوحدة' : 'Unit'}</span>
                          <span className="font-bold">{p.unit}</span>
                        </div>
                      )}
                      <div>
                        <span className="text-slate-500 block">{lang === 'ar' ? 'المخزون' : 'Stock'}</span>
                        <span className={`font-num font-bold ${p.stock <= p.minStock ? 'text-amber-600' : 'text-emerald-700 dark:text-emerald-300'}`}>
                          {p.stock} {p.stock <= p.minStock ? (lang === 'ar' ? '(منخفض)' : '(Low)') : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {earliest ? (
                        <span>
                          {lang === 'ar' ? 'أقرب صلاحية:' : 'Earliest expiry:'}{' '}
                          <span className="font-num font-semibold text-[#0F2557] dark:text-slate-200">
                            {earliest.expiryDate} ({earliest.quantity})
                          </span>
                          {pBatches.length > 1 && ` · +${pBatches.length - 1} ${lang === 'ar' ? 'دفعات' : 'batches'}`}
                        </span>
                      ) : (
                        <span>{lang === 'ar' ? 'بدون دفعات صلاحية مسجلة' : 'No batch expiry'}</span>
                      )}
                      {daysLeftStock !== null && (
                        <span className="font-num">
                          {lang === 'ar' ? `ينفد خلال ~${daysLeftStock} يوم` : `~${daysLeftStock}d left`}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SubTab 2: Waste Rescue */}
      {subTab === 'rescue' && (
        <div className="space-y-3">
          {nearExpiryBatches.length === 0 ? (
            <div className="rounded-3xl glass-card p-8 text-center text-xs text-slate-500">
              {lang === 'ar' ? 'ممتاز! لا توجد دفعات قريبة من انتهاء الصلاحية خلال 21 يوماً.' : 'Great! No batches expiring within 21 days.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {nearExpiryBatches.map(({batch, daysLeft, product}) => {
                if (!product) return null;
                const expired = daysLeft <= 0;
                return (
                  <div key={batch.id} className="rounded-3xl glass-card p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">{product.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5 font-num">
                          {batch.batchNumber} · {lang === 'ar' ? 'الكمية:' : 'Qty:'} {batch.quantity} · {batch.expiryDate}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          expired ? 'text-rose-600' : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {expired
                          ? lang === 'ar'
                            ? 'منتهي الصلاحية'
                            : 'Expired'
                          : lang === 'ar'
                          ? `باقي ${daysLeft} يوم`
                          : `${daysLeft}d left`}
                      </span>
                    </div>

                    {batch.rescuedDiscount ? (
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {lang === 'ar'
                          ? `تم تطبيق خصم الإنقاذ (-${batch.rescuedDiscount}%)`
                          : `Rescue discount active (-${batch.rescuedDiscount}%)`}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {[15, 25, 40].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => onRescueBatch(batch, pct)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-xs font-bold font-num transition"
                        >
                          {lang === 'ar' ? `خصم إنقاذ ${pct}%` : `Rescue -${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SubTab 3: Visual Shelf Map */}
      {subTab === 'shelves' && (
        <div className="space-y-4">
          <div className="rounded-3xl glass-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
                  {lang === 'ar' ? 'خريطة الرفوف المرئية' : 'Visual Shelf Map'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? 'راقب الرفوف الفارغة أو المنخفضة وتحقق بالكاميرا' : 'Monitor empty/low shelf slots and verify via camera'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[42px] px-4 rounded-xl bg-[#1D63DC] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                <span>{lang === 'ar' ? 'فحص الرف بالكاميرا' : 'Camera Shelf Check'}</span>
              </button>
            </div>

            {shelfSlots.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                {lang === 'ar' ? 'أضف أول رف لبدء تتبع أماكن العرض.' : 'Add your first shelf slot below.'}
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {shelfSlots.map((slot) => {
                  const linked = products.find((p) => p.id === slot.productId);
                  const computedStatus: ShelfSlot['status'] = linked
                    ? linked.stock <= 0
                      ? 'empty'
                      : linked.stock <= linked.minStock
                      ? 'low'
                      : 'ok'
                    : slot.status;

                  const statusLabel =
                    computedStatus === 'empty'
                      ? lang === 'ar'
                        ? 'فارغ'
                        : 'Empty'
                      : computedStatus === 'low'
                      ? lang === 'ar'
                        ? 'منخفض'
                        : 'Low'
                      : lang === 'ar'
                      ? 'ممتلئ'
                      : 'OK';

                  return (
                    <div
                      key={slot.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        computedStatus === 'empty'
                          ? 'border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/30'
                          : computedStatus === 'low'
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30'
                          : 'border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-num font-bold text-[#0F2557] dark:text-white">{slot.code}</span>
                        <span
                          className={`font-semibold ${
                            computedStatus === 'empty'
                              ? 'text-rose-600'
                              : computedStatus === 'low'
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs font-bold truncate">{linked ? linked.name : slot.label}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {slot.aisle} {linked ? `· ${linked.stock}` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveShelfSlot({
                            id: slot.id,
                            code: slot.code,
                            aisle: slot.aisle,
                            label: slot.label,
                            productId: slot.productId,
                            status: computedStatus === 'ok' ? 'low' : computedStatus === 'low' ? 'empty' : 'ok',
                            lastCheckedAt: new Date().toISOString(),
                          })
                        }
                        className="mt-2.5 w-full min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-white dark:hover:bg-slate-800"
                      >
                        {lang === 'ar' ? 'تحديث الحالة' : 'Cycle Status'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!slotCode.trim() || !slotLabel.trim()) return;
                await onSaveShelfSlot({
                  code: slotCode.trim(),
                  aisle: slotAisle.trim() || (lang === 'ar' ? 'ممر عام' : 'General'),
                  label: slotLabel.trim(),
                  productId: slotProductId || undefined,
                  status: 'ok',
                  lastCheckedAt: new Date().toISOString(),
                });
                setSlotCode('');
                setSlotAisle('');
                setSlotLabel('');
                setSlotProductId('');
              }}
              className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2"
            >
              <input
                type="text"
                value={slotCode}
                onChange={(e) => setSlotCode(e.target.value)}
                placeholder={lang === 'ar' ? 'الرمز (E-01)' : 'Code (E-01)'}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
              />
              <input
                type="text"
                value={slotAisle}
                onChange={(e) => setSlotAisle(e.target.value)}
                placeholder={lang === 'ar' ? 'الممر' : 'Aisle'}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
              <input
                type="text"
                value={slotLabel}
                onChange={(e) => setSlotLabel(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم الرف' : 'Shelf label'}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
              <select
                value={slotProductId}
                onChange={(e) => setSlotProductId(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
              >
                <option value="">{lang === 'ar' ? 'ربط بمنتج...' : 'Link product...'}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 min-h-[42px] rounded-xl bg-[#0F2557] text-white text-xs font-bold"
              >
                {lang === 'ar' ? 'إضافة رف' : 'Add Slot'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SubTab 4: Audit, Waste & Missed Requests */}
      {subTab === 'audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Physical Stock Audit */}
          <div className="rounded-3xl glass-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'وضع الجرد الفعلي السريع' : 'Physical Stock Audit'}
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {products.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{p.name}</p>
                    <p className="text-[11px] font-num text-slate-500">
                      {lang === 'ar' ? 'المسجل:' : 'System:'} {p.stock}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={auditCounts[p.id] ?? String(p.stock)}
                      onChange={(e) => setAuditCounts((prev) => ({...prev, [p.id]: e.target.value}))}
                      className="w-20 min-h-[38px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs font-num"
                    />
                    <button
                      type="button"
                      onClick={() => onSaveAuditStock(p.id, Number(auditCounts[p.id] ?? p.stock))}
                      className="min-h-[38px] px-3 rounded-xl bg-[#1D63DC] text-white text-xs font-bold"
                    >
                      {lang === 'ar' ? 'مطابقة' : 'Apply'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Waste Log & Missed Requests */}
          <div className="space-y-4">
            <div className="rounded-3xl glass-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
                {lang === 'ar' ? 'سجل التالف والهدر' : 'Waste & Damage Log'}
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const p = products.find((x) => x.id === wasteProductId);
                  if (!p) return;
                  await onLogWaste(p, Number(wasteQty) || 1, wasteReason);
                  setWasteQty('1');
                }}
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                <select
                  value={wasteProductId}
                  onChange={(e) => setWasteProductId(e.target.value)}
                  className="col-span-2 min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                >
                  <option value="">{lang === 'ar' ? 'اختر المنتج...' : 'Select product...'}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={wasteQty}
                  onChange={(e) => setWasteQty(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
                />
                <select
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value as WasteLog['reason'])}
                  className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                >
                  <option value="expired">{lang === 'ar' ? 'منتهي' : 'Expired'}</option>
                  <option value="damaged">{lang === 'ar' ? 'تالف/مكسور' : 'Damaged'}</option>
                  <option value="spoilage">{lang === 'ar' ? 'تلف تبريد' : 'Spoilage'}</option>
                </select>
                <button
                  type="submit"
                  className="col-span-2 sm:col-span-4 min-h-[42px] rounded-xl bg-rose-600 text-white text-xs font-bold"
                >
                  {lang === 'ar' ? 'تسجيل التالف وخصم المخزون' : 'Record Waste'}
                </button>
              </form>
              <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                {wasteLogs.map((w) => (
                  <div key={w.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>{w.productName} × {w.quantity}</span>
                    <span className="font-num text-rose-600">-{formatMoney(w.costLoss, store.currency, lang)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl glass-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F2557] dark:text-white flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-[#1D63DC]" />
                <span>{lang === 'ar' ? 'الطلبات المفقودة (سأل عنها الزبائن)' : 'Missed Customer Requests'}</span>
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!missedName.trim()) return;
                  await onAddMissedRequest(missedName.trim(), missedNotes.trim());
                  setMissedName('');
                  setMissedNotes('');
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  type="text"
                  value={missedName}
                  onChange={(e) => setMissedName(e.target.value)}
                  placeholder={lang === 'ar' ? 'اسم السلعة المطلوبة...' : 'Requested item...'}
                  className="flex-1 min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
                <input
                  type="text"
                  value={missedNotes}
                  onChange={(e) => setMissedNotes(e.target.value)}
                  placeholder={lang === 'ar' ? 'ملاحظة' : 'Notes'}
                  className="w-32 min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#0F2557] text-white text-xs font-bold"
                >
                  {lang === 'ar' ? 'تسجيل' : 'Log'}
                </button>
              </form>
              <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                {missedRequests.map((m) => (
                  <div key={m.id} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>{m.itemName}</span>
                    <span className="font-num font-bold text-[#1D63DC]">×{m.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
