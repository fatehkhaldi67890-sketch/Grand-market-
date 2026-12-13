import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Barcode,
  Calculator,
  Check,
  CreditCard,
  Mic,
  MicOff,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {useArabicSearch} from '../hooks/useArabicSearch';
import {useCart} from '../hooks/useCart';
import {useVoiceCommands} from '../hooks/useVoiceCommands';
import {formatMoney} from '../lib/i18n';
import type {
  AppLang,
  Customer,
  Product,
  ProductBatch,
  Sale,
  StoreConfig,
  UserRole,
} from '../types/retail';

interface PosCashierViewProps {
  lang: AppLang;
  role: UserRole;
  store: StoreConfig;
  products: Product[];
  batches: ProductBatch[];
  sales: Sale[];
  customers: Customer[];
  onOpenScanner: () => void;
  onQuickAddProduct: () => void;
  onCompleteSale: (payload: {
    items: {
      productId: string;
      barcode: string;
      name: string;
      quantity: number;
      unitPrice: number;
      costPrice: number;
      discountAmount: number;
      total: number;
      batchId?: string;
    }[];
    subtotal: number;
    discountTotal: number;
    total: number;
    totalCost: number;
    paymentMethod: 'cash' | 'credit' | 'mixed' | 'card';
    cashReceived: number;
    changeDue: number;
    customerId?: string;
    redeemPoints: number;
  }) => Promise<Sale>;
  onOpenZReport: () => void;
  cartApi: ReturnType<typeof useCart>;
}

const DENOMINATIONS: Record<string, number[]> = {
  DZD: [100, 200, 500, 1000, 2000, 5000],
  MAD: [20, 50, 100, 200],
  SAR: [10, 50, 100, 500],
  EGP: [20, 50, 100, 200],
  USD: [5, 10, 20, 50, 100],
  EUR: [5, 10, 20, 50, 100],
};

export const PosCashierView: React.FC<PosCashierViewProps> = ({
  lang,
  role,
  store,
  products,
  batches,
  sales,
  customers,
  onOpenScanner,
  onQuickAddProduct,
  onCompleteSale,
  onOpenZReport,
  cartApi,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [expressMode, setExpressMode] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'credit' | 'card'>('cash');
  const [cashReceivedStr, setCashReceivedStr] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [weightProduct, setWeightProduct] = useState<Product | null>(null);
  const [customGrams, setCustomGrams] = useState('500');
  const [voiceInputText, setVoiceInputText] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);

  const voice = useVoiceCommands();

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [products]);

  const topSellingIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sales) {
      if (s.undone) continue;
      for (const it of s.items) {
        counts.set(it.productId, (counts.get(it.productId) || 0) + it.quantity);
      }
    }
    return counts;
  }, [sales]);

  const filteredProducts = useArabicSearch(
    products,
    search,
    (p) => `${p.name} ${p.barcode} ${p.category}`
  );

  const displayedProducts = useMemo(() => {
    let list = selectedCat === 'all' ? filteredProducts : filteredProducts.filter((p) => p.category === selectedCat);
    if (expressMode) {
      list = [...list].sort((a, b) => (topSellingIds.get(b.id) || 0) - (topSellingIds.get(a.id) || 0)).slice(0, 12);
    }
    return list;
  }, [filteredProducts, selectedCat, expressMode, topSellingIds]);

  const earliestBatchMap = useMemo(() => {
    const map = new Map<string, ProductBatch>();
    const sorted = [...batches]
      .filter((b) => b.quantity > 0)
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    for (const b of sorted) {
      if (!map.has(b.productId)) map.set(b.productId, b);
    }
    return map;
  }, [batches]);

  const crossSellSuggestions = useMemo(() => {
    if (cartApi.lines.length === 0) return [];
    const inCart = new Set(cartApi.lines.map((l) => l.product.id));
    return products.filter((p) => !inCart.has(p.id) && p.stock > 0).slice(0, 3);
  }, [cartApi.lines, products]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);
  const cashReceived = cashReceivedStr ? Number(cashReceivedStr) : cartApi.totals.total;
  const changeDue = paymentMethod === 'cash' ? Math.max(0, Math.round((cashReceived - cartApi.totals.total) * 100) / 100) : 0;

  const handleProductTap = (p: Product) => {
    if (p.unit === 'kg') {
      setWeightProduct(p);
      setCustomGrams('500');
      return;
    }
    cartApi.addItem(p, 1);
  };

  const handleApplyVoiceCommand = () => {
    if (!voice.pendingCommand) return;
    const cmd = voice.pendingCommand;
    const matched = products.find((p) =>
      p.name.toLowerCase().includes(cmd.query.toLowerCase()) ||
      cmd.query.toLowerCase().includes(p.name.toLowerCase())
    );
    const fuzzyFallback =
      matched ||
      products.find((p) =>
        p.name
          .replace(/[أإآ]/g, 'ا')
          .replace(/ة/g, 'ه')
          .toLowerCase()
          .includes(cmd.query.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').toLowerCase())
      );

    if (fuzzyFallback) {
      cartApi.addItem(fuzzyFallback, cmd.quantity);
    }
    voice.clearPending();
  };

  const handleCheckout = async () => {
    if (cartApi.lines.length === 0) return;
    if (paymentMethod === 'credit' && !selectedCustomerId) return;
    setCheckingOut(true);
    try {
      await onCompleteSale({
        items: cartApi.lines.map((l) => ({
          productId: l.product.id,
          barcode: l.product.barcode,
          name: l.product.name,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          costPrice: l.product.costPrice,
          discountAmount: l.discountAmount,
          total: l.lineTotal,
          batchId: l.batchId,
        })),
        subtotal: cartApi.totals.subtotal,
        discountTotal: cartApi.totals.discountTotal,
        total: cartApi.totals.total,
        totalCost: cartApi.totals.totalCost,
        paymentMethod,
        cashReceived: paymentMethod === 'credit' ? 0 : cashReceived,
        changeDue,
        customerId: selectedCustomerId || undefined,
        redeemPoints: cartApi.redeemPoints,
      });
      cartApi.clearCart();
      setCashReceivedStr('');
      setSelectedCustomerId('');
      setPaymentMethod('cash');
    } finally {
      setCheckingOut(false);
    }
  };

  const denoms = DENOMINATIONS[store.currency] || DENOMINATIONS.DZD;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left / Main Catalog & Smart Tools */}
      <div className="lg:col-span-7 space-y-4">
        {/* Search, Scan, Voice & Express Toolbar */}
        <div className="rounded-3xl glass-card p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث بالاسم أو الباركود (بحث ذكي)...' : 'Fuzzy search name or barcode...'}
                className="w-full min-h-[46px] rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-white/90 dark:bg-slate-900 ps-10 pe-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63DC]"
              />
            </div>

            <button
              type="button"
              onClick={onOpenScanner}
              className="min-h-[46px] px-4 rounded-2xl bg-[#1D63DC] hover:bg-[#1752BA] text-white text-xs font-bold inline-flex items-center gap-2 transition active:scale-[0.98]"
            >
              <Barcode className="w-4 h-4" />
              <span>{lang === 'ar' ? 'مسح باركود' : 'Scan'}</span>
            </button>

            <button
              type="button"
              onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
              className={`min-h-[46px] min-w-[46px] px-3 rounded-2xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                voice.isListening
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-[#0F2557] dark:text-sky-200'
              }`}
              title={lang === 'ar' ? 'أوامر صوتية بالعربية' : 'Arabic Voice Command'}
            >
              {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="hidden sm:inline">{lang === 'ar' ? 'أمر صوتي' : 'Voice'}</span>
            </button>

            <button
              type="button"
              onClick={() => setExpressMode((v) => !v)}
              className={`min-h-[46px] px-3.5 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                expressMode
                  ? 'bg-[#0F2557] border-[#0F2557] text-white'
                  : 'border-[#DBEAFE] dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Zap className="w-4 h-4 text-sky-400" />
              <span>{lang === 'ar' ? 'الوضع السريع' : 'Express'}</span>
            </button>
          </div>

          {/* Voice Command Confirmation Card or Fallback Input */}
          {(voice.error || voice.pendingCommand) && (
            <div className="rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/90 dark:bg-slate-800/90 p-3 text-xs space-y-2">
              {voice.pendingCommand && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#0F2557] dark:text-white">
                      {lang === 'ar' ? 'تأكيد الأمر الصوتي:' : 'Confirm voice command:'}
                    </span>{' '}
                    <span>
                      "{voice.pendingCommand.rawText}" → {voice.pendingCommand.quantity} × {voice.pendingCommand.query}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={voice.clearPending}
                      className="min-h-[36px] px-3 rounded-xl border border-slate-300 dark:border-slate-600 font-semibold"
                    >
                      {lang === 'ar' ? 'تجاهل' : 'Dismiss'}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyVoiceCommand}
                      className="min-h-[36px] px-3 rounded-xl bg-[#1D63DC] text-white font-bold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'تطبيق للسلة' : 'Apply'}</span>
                    </button>
                  </div>
                </div>
              )}
              {voice.error && <p className="text-amber-700 dark:text-amber-300">{voice.error}</p>}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!voiceInputText.trim()) return;
              voice.parseManualText(voiceInputText);
              setVoiceInputText('');
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={voiceInputText}
              onChange={(e) => setVoiceInputText(e.target.value)}
              placeholder={lang === 'ar' ? 'أمر نصي سريع: مثلاً "أضف 5 حليب" أو "بعت 3 قهوة"' : 'Quick command e.g. "أضف 5 حليب"'}
              className="flex-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 px-3 text-xs"
            />
            <button
              type="submit"
              className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              {lang === 'ar' ? 'تنفيذ' : 'Parse'}
            </button>
            <button
              type="button"
              onClick={onOpenZReport}
              className="min-h-[38px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Calculator className="w-3.5 h-3.5 text-[#1D63DC]" />
              <span>Z-Report</span>
            </button>
          </form>

          {/* Categories Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                  selectedCat === cat
                    ? 'bg-[#0F2557] text-white'
                    : 'bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-700'
                }`}
              >
                {cat === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {displayedProducts.length === 0 ? (
          <div className="rounded-3xl glass-card p-8 text-center">
            <ShoppingCart className="w-9 h-9 text-slate-400 mx-auto" />
            <p className="mt-3 text-sm font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'لا توجد منتجات مطابقة' : 'No products found'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'امسح باركود أو أضف منتجاً جديداً لبدء البيع فوراً.' : 'Scan a barcode or add a product to start selling.'}
            </p>
            <button
              type="button"
              onClick={onQuickAddProduct}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#1D63DC] text-white text-xs font-bold"
            >
              {lang === 'ar' ? 'تسجيل منتج جديد' : 'Register New Product'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {displayedProducts.map((p) => {
              const batch = earliestBatchMap.get(p.id);
              const rescuedPrice = batch?.rescuedDiscount
                ? Math.round(p.sellingPrice * (1 - batch.rescuedDiscount / 100) * 100) / 100
                : p.sellingPrice;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleProductTap(p)}
                  className="text-start rounded-2xl glass-card p-3.5 hover:border-[#1D63DC] active:scale-[0.98] transition flex flex-col justify-between min-h-[112px]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-xs font-bold text-[#0F2557] dark:text-white line-clamp-2">
                        {p.name}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {p.category} · {lang === 'ar' ? 'متوفر' : 'Stock'}:{' '}
                      <span className={`font-num font-bold ${p.stock <= p.minStock ? 'text-amber-600' : ''}`}>
                        {p.stock}
                      </span>
                    </p>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between gap-1">
                    <span className="text-sm font-bold font-num text-[#1D63DC] dark:text-sky-300">
                      {formatMoney(rescuedPrice, store.currency, lang)}
                    </span>
                    {p.unit === 'kg' && (
                      <span className="text-[11px] text-slate-500">/ kg</span>
                    )}
                    {p.promoRule && (
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {p.promoRule.buyQty}+1 (-{p.promoRule.discountPercent}%)
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right / Cart & Checkout Panel */}
      <div className="lg:col-span-5 rounded-3xl glass-card p-4 sm:p-5 space-y-4 lg:sticky lg:top-20">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-[#1D63DC]" />
            <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'سلة البيع' : 'Checkout Cart'}
            </h3>
            <span className="text-xs font-num text-slate-500">({cartApi.lines.length})</span>
          </div>
          {cartApi.lines.length > 0 && (
            <button
              type="button"
              onClick={cartApi.clearCart}
              className="text-xs font-semibold text-rose-600 hover:underline min-h-[36px] px-2"
            >
              {lang === 'ar' ? 'تفريغ' : 'Clear'}
            </button>
          )}
        </div>

        {/* Cart Lines */}
        {cartApi.lines.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'اضغط على أي سلعة أو امسح الباركود لإضافتها.' : 'Tap any item or scan a barcode to begin.'}
          </div>
        ) : (
          <div className="space-y-2.5 max-h-72 overflow-y-auto pe-1">
            {cartApi.lines.map((line) => (
              <div
                key={line.product.id}
                className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate text-[#0F2557] dark:text-white">
                    {line.product.name}
                  </p>
                  <p className="text-[11px] font-num text-slate-500 dark:text-slate-400">
                    {formatMoney(line.unitPrice, store.currency, lang)} × {line.quantity}
                    {line.discountAmount > 0 && (
                      <span className="text-emerald-600 ms-1.5">
                        (-{formatMoney(line.discountAmount, store.currency, lang)})
                      </span>
                    )}
                  </p>
                  {line.belowCost && role === 'owner' && (
                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1 mt-0.5">
                      <AlertTriangle className="w-3 h-3" />
                      <span>{lang === 'ar' ? 'تنبيه: بيع أقل من التكلفة!' : 'Below cost warning!'}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      cartApi.updateQuantity(
                        line.product.id,
                        line.product.unit === 'kg' ? line.quantity - 0.25 : line.quantity - 1
                      )
                    }
                    className="min-w-[36px] min-h-[36px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-9 text-center text-xs font-num font-bold">{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() =>
                      cartApi.updateQuantity(
                        line.product.id,
                        line.product.unit === 'kg' ? line.quantity + 0.25 : line.quantity + 1
                      )
                    }
                    className="min-w-[36px] min-h-[36px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => cartApi.removeItem(line.product.id)}
                    className="min-w-[36px] min-h-[36px] rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Cross-sell Suggestions */}
        {crossSellSuggestions.length > 0 && (
          <div className="pt-1">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-500" />
              <span>{lang === 'ar' ? 'اقتراح بيع إضافي:' : 'Cross-sell suggestions:'}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {crossSellSuggestions.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleProductTap(sp)}
                  className="min-h-[34px] px-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-sky-50/70 dark:bg-slate-800/70 text-[11px] font-semibold hover:border-[#1D63DC]"
                >
                  + {sp.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Below Cost Warning */}
        {cartApi.totals.hasBelowCost && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'ar' ? 'تحذير: السعر الإجمالي أو أحد المنتجات أقل من سعر التكلفة!' : 'Warning: Sale below cost price!'}
            </span>
          </div>
        )}

        {/* Customer & Loyalty Redemption */}
        <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <select
              value={selectedCustomerId}
              onChange={(e) => {
                setSelectedCustomerId(e.target.value);
                cartApi.setRedeemPoints(0);
              }}
              className="flex-1 min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            >
              <option value="">{lang === 'ar' ? 'عميل عابر (بدون حساب)' : 'Walk-in Customer'}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.loyaltyPoints} {lang === 'ar' ? 'نقطة' : 'pts'}
                </option>
              ))}
            </select>
          </div>

          {selectedCustomer && selectedCustomer.loyaltyPoints > 0 && (
            <div className="flex items-center justify-between text-xs bg-sky-50/70 dark:bg-slate-800/70 rounded-xl px-3 py-2">
              <span>
                {lang === 'ar'
                  ? `نقاط الولاء المتاحة: ${selectedCustomer.loyaltyPoints}`
                  : `Loyalty Points: ${selectedCustomer.loyaltyPoints}`}
              </span>
              <button
                type="button"
                onClick={() =>
                  cartApi.setRedeemPoints(
                    cartApi.redeemPoints > 0
                      ? 0
                      : Math.min(selectedCustomer.loyaltyPoints, Math.floor(cartApi.totals.subtotal))
                  )
                }
                className="font-bold text-[#1D63DC] dark:text-sky-300 hover:underline"
              >
                {cartApi.redeemPoints > 0
                  ? lang === 'ar'
                    ? 'إلغاء الاستبدال'
                    : 'Remove'
                  : lang === 'ar'
                  ? 'استبدال كخصم'
                  : 'Redeem'}
              </button>
            </div>
          )}
        </div>

        {/* Payment Method & Quick Cash Denominations */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPaymentMethod('cash')}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition ${
                paymentMethod === 'cash' ? 'bg-white dark:bg-slate-900 text-[#0F2557] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang === 'ar' ? 'نقداً' : 'Cash'}
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('card')}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition ${
                paymentMethod === 'card' ? 'bg-white dark:bg-slate-900 text-[#0F2557] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang === 'ar' ? 'بطاقة' : 'Card'}
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('credit')}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition ${
                paymentMethod === 'credit' ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang === 'ar' ? 'دين (كريدي)' : 'Credit'}
            </button>
          </div>

          {paymentMethod === 'cash' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashReceivedStr(String(cartApi.totals.total))}
                  className="min-h-[36px] px-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold hover:bg-sky-50 dark:hover:bg-slate-800"
                >
                  {lang === 'ar' ? 'المبلغ بالضبط' : 'Exact'}
                </button>
                {denoms.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashReceivedStr(String(amt))}
                    className="min-h-[36px] px-2.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-num font-semibold hover:bg-sky-50 dark:hover:bg-slate-800"
                  >
                    {amt}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {lang === 'ar' ? 'المبلغ المستلم' : 'Cash Received'}
                  </label>
                  <input
                    type="number"
                    value={cashReceivedStr}
                    onChange={(e) => setCashReceivedStr(e.target.value)}
                    placeholder={String(cartApi.totals.total)}
                    className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-num"
                  />
                </div>
                <div className="rounded-xl bg-sky-50/80 dark:bg-slate-800/80 px-3 py-2 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-500">{lang === 'ar' ? 'الصرف (الباقي)' : 'Change Due'}</span>
                  <span className="text-sm font-bold font-num text-[#1D63DC] dark:text-sky-300">
                    {formatMoney(changeDue, store.currency, lang)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {paymentMethod === 'credit' && !selectedCustomerId && (
            <p className="text-xs text-amber-600 dark:text-amber-300">
              {lang === 'ar' ? 'يرجى اختيار العميل لتسجيل الفاتورة على الحساب.' : 'Select a customer to record credit sale.'}
            </p>
          )}
        </div>

        {/* Totals & Checkout CTA */}
        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
          {cartApi.totals.discountTotal > 0 && (
            <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400">
              <span>{lang === 'ar' ? 'إجمالي الخصومات' : 'Total Discounts'}</span>
              <span className="font-num">-{formatMoney(cartApi.totals.discountTotal, store.currency, lang)}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'الإجمالي المستحق' : 'Grand Total'}
            </span>
            <span className="text-xl font-bold font-num text-[#0F2557] dark:text-white">
              {formatMoney(cartApi.totals.total, store.currency, lang)}
            </span>
          </div>

          <button
            type="button"
            disabled={checkingOut || cartApi.lines.length === 0 || (paymentMethod === 'credit' && !selectedCustomerId)}
            onClick={handleCheckout}
            className="w-full min-h-[50px] rounded-2xl bg-[#1D63DC] hover:bg-[#1752BA] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition active:scale-[0.98] disabled:opacity-50"
          >
            <CreditCard className="w-4 h-4" />
            <span>
              {checkingOut
                ? lang === 'ar'
                  ? 'جاري إتمام البيع...'
                  : 'Completing...'
                : lang === 'ar'
                ? 'إتمام البيع وإصدار الفاتورة'
                : 'Complete Sale & Receipt'}
            </span>
          </button>
        </div>
      </div>

      {/* Weight / Kg Modal */}
      {weightProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl glass-card p-5 space-y-4">
            <h3 className="text-base font-bold text-[#0F2557] dark:text-white">{weightProduct.name}</h3>
            <p className="text-xs text-slate-500">
              {lang === 'ar' ? 'سعر الكيلوغرام:' : 'Price per kg:'}{' '}
              <span className="font-num font-bold">{formatMoney(weightProduct.sellingPrice, store.currency, lang)}</span>
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[250, 500, 1000].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    cartApi.addItem(weightProduct, g / 1000);
                    setWeightProduct(null);
                  }}
                  className="min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 font-num text-xs font-bold hover:bg-sky-50 dark:hover:bg-slate-800"
                >
                  {g >= 1000 ? '1 kg' : `${g} g`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={customGrams}
                onChange={(e) => setCustomGrams(e.target.value)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-num"
                placeholder="g"
              />
              <button
                type="button"
                onClick={() => {
                  const kg = Math.max(0.05, (Number(customGrams) || 250) / 1000);
                  cartApi.addItem(weightProduct, kg);
                  setWeightProduct(null);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#1D63DC] text-white text-xs font-bold"
              >
                {lang === 'ar' ? 'إضافة' : 'Add'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setWeightProduct(null)}
              className="w-full min-h-[40px] rounded-xl text-xs font-semibold text-slate-500"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
