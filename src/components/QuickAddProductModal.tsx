import React, {useEffect, useState} from 'react';
import {Barcode, Calendar, Globe, Loader2, X} from 'lucide-react';
import {lookupOpenFoodFacts} from '../lib/barcode';
import type {AppLang, Product, Supplier} from '../types/retail';

interface QuickAddProductModalProps {
  open: boolean;
  lang: AppLang;
  initialBarcode?: string;
  editingProduct?: Product | null;
  suppliers: Supplier[];
  onClose: () => void;
  onSave: (data: {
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
  }) => Promise<void>;
}

function addMonths(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

const CATEGORIES = ['ألبان وأجبان', 'مشروبات', 'مواد أساسية', 'معلبات', 'مخبوزات', 'منظفات', 'حلويات', 'عام'];

export const QuickAddProductModal: React.FC<QuickAddProductModalProps> = ({
  open,
  lang,
  initialBarcode = '',
  editingProduct,
  suppliers,
  onClose,
  onSave,
}) => {
  const [barcode, setBarcode] = useState(initialBarcode);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('عام');
  const [unit, setUnit] = useState<Product['unit']>('piece');
  const [stock, setStock] = useState('12');
  const [minStock, setMinStock] = useState('5');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [expiryDate, setExpiryDate] = useState(addMonths(6));
  const [supplierId, setSupplierId] = useState('');
  const [shelfSlot, setShelfSlot] = useState('');
  const [promoBuyQty, setPromoBuyQty] = useState('');
  const [promoDiscount, setPromoDiscount] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [offSuggestion, setOffSuggestion] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setBarcode(editingProduct.barcode);
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setStock(String(editingProduct.stock));
      setMinStock(String(editingProduct.minStock));
      setCostPrice(String(editingProduct.costPrice));
      setSellingPrice(String(editingProduct.sellingPrice));
      setSupplierId(editingProduct.supplierId || '');
      setShelfSlot(editingProduct.shelfSlot || '');
      setPromoBuyQty(editingProduct.promoRule ? String(editingProduct.promoRule.buyQty) : '');
      setPromoDiscount(editingProduct.promoRule ? String(editingProduct.promoRule.discountPercent) : '');
      setOffSuggestion(null);
      return;
    }

    setBarcode(initialBarcode);
    setName('');
    setCategory('عام');
    setUnit('piece');
    setStock('12');
    setMinStock('5');
    setCostPrice('');
    setSellingPrice('');
    setExpiryDate(addMonths(6));
    setSupplierId(suppliers[0]?.id || '');
    setShelfSlot('');
    setPromoBuyQty('');
    setPromoDiscount('');
    setOffSuggestion(null);

    if (initialBarcode && navigator.onLine) {
      setLookingUp(true);
      lookupOpenFoodFacts(initialBarcode)
        .then((info) => {
          if (info?.name) {
            setOffSuggestion(info.name);
            setName((prev) => prev || info.name || '');
          }
        })
        .finally(() => setLookingUp(false));
    }
  }, [open, initialBarcode, editingProduct, suppliers]);

  if (!open) return null;

  const cost = Number(costPrice) || 0;
  const sell = Number(sellingPrice) || 0;
  const marginPct = sell > 0 ? Math.round(((sell - cost) / sell) * 1000) / 10 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sellingPrice) return;
    setSaving(true);
    try {
      await onSave({
        id: editingProduct?.id,
        barcode: barcode.trim() || `GEN${Date.now().toString().slice(-8)}`,
        name: name.trim(),
        category,
        unit,
        stock: Number(stock) || 0,
        minStock: Number(minStock) || 5,
        costPrice: cost,
        sellingPrice: sell,
        expiryDate,
        supplierId: supplierId || undefined,
        shelfSlot: shelfSlot.trim() || undefined,
        promoBuyQty: promoBuyQty ? Number(promoBuyQty) : undefined,
        promoDiscount: promoDiscount ? Number(promoDiscount) : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl glass-card p-5 sm:p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-[#0F2557] dark:text-white">
              {editingProduct
                ? lang === 'ar'
                  ? 'تعديل المنتج'
                  : 'Edit Product'
                : lang === 'ar'
                ? 'تسجيل باركود سريع'
                : 'Quick Barcode Registration'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'ar' ? 'جاهز للبيع فور الحفظ مع تتبع الصلاحية' : 'Ready to sell immediately with batch tracking'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Barcode + Open Food Facts helper */}
          <div>
            <label className="block text-xs font-semibold mb-1">
              {lang === 'ar' ? 'الباركود' : 'Barcode'}
            </label>
            <div className="relative">
              <Barcode className="w-4 h-4 text-[#1D63DC] absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="6130011000112"
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 ps-9 pe-3 text-sm font-num"
              />
            </div>
            {lookingUp && (
              <p className="mt-1.5 text-xs text-[#1D63DC] flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === 'ar' ? 'جاري البحث في Open Food Facts...' : 'Checking Open Food Facts...'}</span>
              </p>
            )}
            {offSuggestion && (
              <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? `اقتراح من Open Food Facts: ${offSuggestion}` : `Suggested: ${offSuggestion}`}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                {lang === 'ar' ? 'اسم المنتج *' : 'Product Name *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: حليب كونديا 1 لتر' : 'Product Name'}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'ar' ? 'سعر البيع *' : 'Selling Price *'}
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-num"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold">
                  {lang === 'ar' ? 'سعر الشراء (التكلفة)' : 'Cost Price'}
                </label>
                {sell > 0 && (
                  <span className={`text-[11px] font-num font-semibold ${marginPct < 10 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {lang === 'ar' ? `الهامش ${marginPct}%` : `Margin ${marginPct}%`}
                  </span>
                )}
              </div>
              <input
                type="number"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'ar' ? 'الكمية الحالية' : 'Stock Qty'}
              </label>
              <input
                type="number"
                step="0.01"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'ar' ? 'الفئة' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Expiry Date + Quick Presets */}
          {!editingProduct && (
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'تاريخ انتهاء الصلاحية (أول دفعة)' : 'Expiry Date (First Batch)'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpiryDate(addMonths(3))}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-sky-50/70 dark:bg-slate-800 text-xs font-num font-semibold hover:bg-sky-100 dark:hover:bg-slate-700"
                >
                  +3m
                </button>
                <button
                  type="button"
                  onClick={() => setExpiryDate(addMonths(6))}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-sky-50/70 dark:bg-slate-800 text-xs font-num font-semibold hover:bg-sky-100 dark:hover:bg-slate-700"
                >
                  +6m
                </button>
                <button
                  type="button"
                  onClick={() => setExpiryDate(addMonths(12))}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-sky-50/70 dark:bg-slate-800 text-xs font-num font-semibold hover:bg-sky-100 dark:hover:bg-slate-700"
                >
                  +1y
                </button>
                <div className="relative flex-1 min-w-[160px]">
                  <Calendar className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 ps-9 pe-3 text-xs font-num"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Unit, Shelf & Promo */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الوحدة' : 'Unit'}</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as Product['unit'])}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              >
                <option value="piece">{lang === 'ar' ? 'قطعة' : 'Piece'}</option>
                <option value="kg">{lang === 'ar' ? 'كيلوغرام (kg)' : 'Weight (kg)'}</option>
                <option value="liter">{lang === 'ar' ? 'لتر' : 'Liter'}</option>
                <option value="pack">{lang === 'ar' ? 'علبة / حزمة' : 'Pack'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'موقع الرف' : 'Shelf Slot'}</label>
              <input
                type="text"
                value={shelfSlot}
                onChange={(e) => setShelfSlot(e.target.value)}
                placeholder="A-01"
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'حد التنبيه' : 'Min Stock'}</label>
              <input
                type="number"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'ar' ? 'عرض: اشترِ (عدد)' : 'Bundle: Buy Qty'}
              </label>
              <input
                type="number"
                min="1"
                value={promoBuyQty}
                onChange={(e) => setPromoBuyQty(e.target.value)}
                placeholder="3"
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {lang === 'ar' ? 'خصم التالي (%)' : 'Next Item Off (%)'}
              </label>
              <input
                type="number"
                min="5"
                max="100"
                value={promoDiscount}
                onChange={(e) => setPromoDiscount(e.target.value)}
                placeholder="50"
                className="w-full min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] rounded-xl bg-[#1D63DC] hover:bg-[#1752BA] text-white text-sm font-bold transition disabled:opacity-50"
            >
              {saving
                ? lang === 'ar'
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                ? 'حفظ وإتاحة للبيع فوراً'
                : 'Save & Ready to Sell'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
