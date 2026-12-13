import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  FileText,
  Plus,
  Receipt,
  Send,
  Sliders,
  Truck,
} from 'lucide-react';
import {formatMoney} from '../lib/i18n';
import type {AppLang, Expense, Product, StoreConfig, Supplier, UserRole} from '../types/retail';

interface SuppliersAndFinanceViewProps {
  lang: AppLang;
  role: UserRole;
  store: StoreConfig;
  suppliers: Supplier[];
  products: Product[];
  expenses: Expense[];
  onBack: () => void;
  onAddSupplier: (s: Omit<Supplier, 'id' | 'storeId'>) => Promise<void>;
  onAddExpense: (e: Omit<Expense, 'id' | 'storeId'>) => Promise<void>;
  onApplyProductPrice: (productId: string, newPrice: number) => Promise<void>;
  onCommitInvoiceLines: (
    lines: {name: string; barcode: string; qty: number; costPrice: number; sellingPrice: number}[]
  ) => Promise<void>;
}

interface ParsedOcrLine {
  id: string;
  name: string;
  barcode: string;
  qty: number;
  costPrice: number;
  sellingPrice: number;
}

export const SuppliersAndFinanceView: React.FC<SuppliersAndFinanceViewProps> = ({
  lang,
  role,
  store,
  suppliers,
  products,
  expenses,
  onBack,
  onAddSupplier,
  onAddExpense,
  onApplyProductPrice,
  onCommitInvoiceLines,
}) => {
  const [subTab, setSubTab] = useState<'suppliers' | 'ocr' | 'expenses' | 'simulator'>('suppliers');

  // New supplier form
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supBalance, setSupBalance] = useState('');

  // Expense form
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState<Expense['category']>('other');
  const [expAmt, setExpAmt] = useState('');

  // Invoice OCR review state
  const [invoicePreview, setInvoicePreview] = useState<string | null>(null);
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrLines, setOcrLines] = useState<ParsedOcrLine[]>([]);
  const [ocrSavedMsg, setOcrSavedMsg] = useState<string | null>(null);

  // Price Simulator state
  const [simProductId, setSimProductId] = useState<string>(products[0]?.id || '');
  const [simDeltaPct, setSimDeltaPct] = useState(5);

  const lowStockBySupplier = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      if (p.stock > p.minStock) continue;
      const sid = p.supplierId || 'unassigned';
      const arr = map.get(sid) || [];
      arr.push(p);
      map.set(sid, arr);
    }
    return map;
  }, [products]);

  const simProduct = products.find((p) => p.id === simProductId) || products[0];
  const simResult = useMemo(() => {
    if (!simProduct) return null;
    const newPrice = Math.round(simProduct.sellingPrice * (1 + simDeltaPct / 100) * 100) / 100;
    const estMonthlyUnits = Math.max(12, Math.round(simProduct.minStock * 3));
    const currentMonthlyProfit = (simProduct.sellingPrice - simProduct.costPrice) * estMonthlyUnits;
    const newMonthlyProfit = (newPrice - simProduct.costPrice) * estMonthlyUnits;
    const newMargin = newPrice > 0 ? Math.round(((newPrice - simProduct.costPrice) / newPrice) * 1000) / 10 : 0;
    return {
      newPrice,
      profitDelta: Math.round(newMonthlyProfit - currentMonthlyProfit),
      newMargin,
    };
  }, [simProduct, simDeltaPct]);

  const handleInvoicePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInvoicePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleParseOcrText = () => {
    const rows = ocrRawText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: ParsedOcrLine[] = rows.map((line, i) => {
      const parts = line.split(/[,،|]+/).map((s) => s.trim());
      const name = parts[0] || `صنف فاتورة ${i + 1}`;
      const qty = Number(parts[1]) || 10;
      const costPrice = Number(parts[2]) || 100;
      const sellingPrice = Number(parts[3]) || Math.round(costPrice * 1.2);
      const barcode = parts[4] || `INV${Date.now().toString().slice(-6)}${i}`;
      return {
        id: `ocr_${i}_${Date.now()}`,
        name,
        barcode,
        qty,
        costPrice,
        sellingPrice,
      };
    });
    setOcrLines(parsed);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl glass-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
          >
            {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
          </button>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              {id: 'suppliers' as const, label: lang === 'ar' ? 'الموردون والطلبيات' : 'Suppliers & PO', icon: Truck},
              {id: 'ocr' as const, label: lang === 'ar' ? 'مراجعة فاتورة OCR' : 'Invoice OCR', icon: FileText},
              {id: 'expenses' as const, label: lang === 'ar' ? 'المصاريف' : 'Expenses', icon: Receipt},
              {id: 'simulator' as const, label: lang === 'ar' ? 'محاكي الأسعار' : 'Price Simulator', icon: Sliders},
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    subTab === t.id ? 'bg-[#0F2557] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Suppliers & 1-Tap WhatsApp Purchase Orders */}
      {subTab === 'suppliers' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!supName.trim()) return;
              await onAddSupplier({
                name: supName.trim(),
                phone: supPhone.trim(),
                whatsapp: supPhone.trim(),
                categories: ['عام'],
                balanceOwed: Number(supBalance) || 0,
                lastOrderDate: new Date().toISOString().slice(0, 10),
              });
              setSupName('');
              setSupPhone('');
              setSupBalance('');
            }}
            className="rounded-3xl glass-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
          >
            <input
              type="text"
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم المورد أو الجملة...' : 'Supplier name...'}
              className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            />
            <input
              type="tel"
              dir="ltr"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder="21355..."
              className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
            />
            <input
              type="number"
              value={supBalance}
              onChange={(e) => setSupBalance(e.target.value)}
              placeholder={lang === 'ar' ? 'الرصيد المستحق له' : 'Balance owed'}
              className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
            />
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#1D63DC] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إضافة مورد' : 'Add Supplier'}</span>
            </button>
          </form>

          {suppliers.length === 0 ? (
            <div className="rounded-3xl glass-card p-8 text-center text-xs text-slate-500">
              {lang === 'ar' ? 'لا يوجد موردون مسجلون بعد.' : 'No suppliers added yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {suppliers.map((sup) => {
                const lowItems = lowStockBySupplier.get(sup.id) || [];
                const poLines =
                  lowItems.length > 0
                    ? lowItems.map((p) => `• ${p.name} (الكمية المطلوبة: ${Math.max(10, p.minStock * 2 - p.stock)})`).join('\n')
                    : '• طلب تزويد دوري للمنتجات الأساسية';
                const waOrderText = `السلام عليكم ${sup.name}،\nطلبية شراء من ${store.name}:\n${poLines}`;
                const alertedProduct = sup.priceAlertProduct
                  ? products.find((p) => p.name === sup.priceAlertProduct)
                  : undefined;

                return (
                  <div key={sup.id} className="rounded-3xl glass-card p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">{sup.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5 font-num">
                          {sup.phone || '-'} · {lang === 'ar' ? 'آخر طلب:' : 'Last:'} {sup.lastOrderDate || '-'}
                        </p>
                      </div>
                      <div className="text-end">
                        <span className="block text-[11px] text-slate-500">{lang === 'ar' ? 'مستحق للمورد' : 'Owed'}</span>
                        <span className="font-num font-bold text-sm text-[#0F2557] dark:text-white">
                          {formatMoney(sup.balanceOwed, store.currency, lang)}
                        </span>
                      </div>
                    </div>

                    {sup.priceAlertProduct && sup.priceHikePercent && (
                      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 p-3 text-xs space-y-2">
                        <p className="text-amber-800 dark:text-amber-200 flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? `ارتفاع سعر المورد على "${sup.priceAlertProduct}" بنسبة +${sup.priceHikePercent}%`
                              : `Supplier price hike on "${sup.priceAlertProduct}" (+${sup.priceHikePercent}%)`}
                          </span>
                        </p>
                        {alertedProduct && (
                          <button
                            type="button"
                            onClick={() => {
                              const suggested = Math.ceil(alertedProduct.sellingPrice * (1 + (sup.priceHikePercent || 5) / 100));
                              onApplyProductPrice(alertedProduct.id, suggested);
                            }}
                            className="min-h-[34px] px-3 rounded-lg bg-amber-600 text-white text-[11px] font-bold"
                          >
                            {lang === 'ar'
                              ? `تحديث سعر البيع المقترح (${formatMoney(Math.ceil(alertedProduct.sellingPrice * (1 + (sup.priceHikePercent || 5) / 100)), store.currency, lang)})`
                              : 'Apply Suggested Selling Price'}
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <span className="text-xs text-slate-500">
                        {lang === 'ar' ? `سلع منخفضة لهذا المورد: ${lowItems.length}` : `Low stock items: ${lowItems.length}`}
                      </span>
                      <a
                        href={`https://wa.me/${(sup.whatsapp || sup.phone).replace(/\D/g, '')}?text=${encodeURIComponent(waOrderText)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'إرسال طلبية واتساب' : '1-Tap WhatsApp PO'}</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Invoice Photo / OCR Review */}
      {subTab === 'ocr' && (
        <div className="rounded-3xl glass-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
                {lang === 'ar' ? 'مراجعة فاتورة المشتريات (OCR)' : 'Invoice Photo & OCR Review'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'صوّر الفاتورة أو الصق بنودها للمراجعة قبل إدخالها للمخزون.'
                  : 'Capture invoice photo and review line items before adding to stock.'}
              </p>
            </div>
            <label className="min-h-[42px] px-4 rounded-xl bg-[#1D63DC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>{lang === 'ar' ? 'التقاط / رفع فاتورة' : 'Upload Invoice Photo'}</span>
              <input type="file" accept="image/*" capture="environment" onChange={handleInvoicePhoto} className="hidden" />
            </label>
          </div>

          {invoicePreview && (
            <img
              src={invoicePreview}
              alt="Invoice preview"
              className="max-h-56 rounded-2xl border border-[#DBEAFE] object-contain bg-slate-50"
            />
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold">
              {lang === 'ar'
                ? 'أدخل بنود الفاتورة للمراجعة (الاسم، الكمية، سعر الشراء، سعر البيع):'
                : 'Invoice lines (Name, Qty, Cost, Sell):'}
            </label>
            <textarea
              rows={4}
              value={ocrRawText}
              onChange={(e) => setOcrRawText(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'حليب 1 لتر, 24, 120, 150\nقهوة 250غ, 12, 300, 380'
                  : 'Milk 1L, 24, 120, 150'
              }
              className="w-full rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs font-num"
            />
            <button
              type="button"
              onClick={handleParseOcrText}
              className="min-h-[42px] px-4 rounded-xl bg-[#0F2557] text-white text-xs font-bold"
            >
              {lang === 'ar' ? 'استخراج البنود للمراجعة' : 'Parse Lines for Review'}
            </button>
          </div>

          {ocrLines.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
              {ocrLines.map((line, idx) => (
                <div key={line.id} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
                  <input
                    type="text"
                    value={line.name}
                    onChange={(e) => {
                      const next = [...ocrLines];
                      next[idx] = {...line, name: e.target.value};
                      setOcrLines(next);
                    }}
                    className="col-span-2 min-h-[38px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    value={line.qty}
                    onChange={(e) => {
                      const next = [...ocrLines];
                      next[idx] = {...line, qty: Number(e.target.value)};
                      setOcrLines(next);
                    }}
                    className="min-h-[38px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-num"
                  />
                  <input
                    type="number"
                    value={line.costPrice}
                    onChange={(e) => {
                      const next = [...ocrLines];
                      next[idx] = {...line, costPrice: Number(e.target.value)};
                      setOcrLines(next);
                    }}
                    className="min-h-[38px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-num"
                  />
                  <input
                    type="number"
                    value={line.sellingPrice}
                    onChange={(e) => {
                      const next = [...ocrLines];
                      next[idx] = {...line, sellingPrice: Number(e.target.value)};
                      setOcrLines(next);
                    }}
                    className="min-h-[38px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-num"
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={async () => {
                  await onCommitInvoiceLines(ocrLines);
                  setOcrLines([]);
                  setOcrRawText('');
                  setOcrSavedMsg(lang === 'ar' ? 'تمت إضافة الفاتورة إلى المخزون بنجاح!' : 'Invoice stock added!');
                  setTimeout(() => setOcrSavedMsg(null), 3500);
                }}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{lang === 'ar' ? 'اعتماد وإضافة للمخزون' : 'Confirm & Add to Stock'}</span>
              </button>
            </div>
          )}

          {ocrSavedMsg && <p className="text-xs font-bold text-emerald-600">{ocrSavedMsg}</p>}
        </div>
      )}

      {/* Expenses Tracking */}
      {subTab === 'expenses' && (
        <div className="rounded-3xl glass-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
            {lang === 'ar' ? 'تتبع المصاريف التشغيلية (لصافي الربح الحقيقي)' : 'Operating Expenses'}
          </h3>
          {role === 'cashier' ? (
            <p className="text-xs text-slate-500">
              {lang === 'ar' ? 'عرض وإدارة المصاريف متاح للمالك فقط.' : 'Expenses are restricted to Owner role.'}
            </p>
          ) : (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!expTitle.trim() || !expAmt) return;
                  await onAddExpense({
                    title: expTitle.trim(),
                    category: expCat,
                    amount: Number(expAmt),
                    date: new Date().toISOString().slice(0, 10),
                  });
                  setExpTitle('');
                  setExpAmt('');
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder={lang === 'ar' ? 'عنوان المصروف...' : 'Expense title...'}
                  className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
                <select
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as Expense['category'])}
                  className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                >
                  <option value="rent">{lang === 'ar' ? 'إيجار' : 'Rent'}</option>
                  <option value="electricity">{lang === 'ar' ? 'كهرباء وماء' : 'Utilities'}</option>
                  <option value="salaries">{lang === 'ar' ? 'أجور' : 'Salaries'}</option>
                  <option value="transport">{lang === 'ar' ? 'نقل' : 'Transport'}</option>
                  <option value="other">{lang === 'ar' ? 'أخرى' : 'Other'}</option>
                </select>
                <input
                  type="number"
                  required
                  value={expAmt}
                  onChange={(e) => setExpAmt(e.target.value)}
                  placeholder={lang === 'ar' ? 'المبلغ' : 'Amount'}
                  className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
                />
                <button type="submit" className="min-h-[42px] rounded-xl bg-[#1D63DC] text-white text-xs font-bold">
                  {lang === 'ar' ? 'تسجيل مصروف' : 'Add Expense'}
                </button>
              </form>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {expenses.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <p className="font-bold">{ex.title}</p>
                      <p className="text-[11px] font-num text-slate-500">{ex.date}</p>
                    </div>
                    <span className="font-num font-bold text-rose-600">
                      -{formatMoney(ex.amount, store.currency, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Price Simulator */}
      {subTab === 'simulator' && (
        <div className="rounded-3xl glass-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
            {lang === 'ar' ? 'محاكي الأسعار الذكي ("ماذا لو رفعت السعر 5%؟")' : 'Smart Price Simulator'}
          </h3>
          {products.length === 0 ? (
            <p className="text-xs text-slate-500">
              {lang === 'ar' ? 'أضف منتجات أولاً لاستخدام المحاكي.' : 'Add products first to run price simulations.'}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={simProduct?.id || ''}
                  onChange={(e) => setSimProductId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(p.sellingPrice, store.currency, lang)})
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={-15}
                    max={25}
                    step={1}
                    value={simDeltaPct}
                    onChange={(e) => setSimDeltaPct(Number(e.target.value))}
                    className="flex-1 accent-[#1D63DC]"
                  />
                  <span className="w-16 text-center font-num font-bold text-sm text-[#1D63DC]">
                    {simDeltaPct >= 0 ? '+' : ''}
                    {simDeltaPct}%
                  </span>
                </div>
              </div>

              {simResult && simProduct && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="rounded-2xl border border-[#DBEAFE] dark:border-slate-700 p-4">
                    <span className="text-xs text-slate-500">{lang === 'ar' ? 'السعر المقترح' : 'Simulated Price'}</span>
                    <p className="mt-1 text-lg font-bold font-num text-[#0F2557] dark:text-white">
                      {formatMoney(simResult.newPrice, store.currency, lang)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#DBEAFE] dark:border-slate-700 p-4">
                    <span className="text-xs text-slate-500">{lang === 'ar' ? 'تأثير الربح الشهري' : 'Monthly Profit Impact'}</span>
                    <p className={`mt-1 text-lg font-bold font-num ${simResult.profitDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {simResult.profitDelta >= 0 ? '+' : ''}
                      {formatMoney(simResult.profitDelta, store.currency, lang)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#DBEAFE] dark:border-slate-700 p-4">
                    <span className="text-xs text-slate-500">{lang === 'ar' ? 'هامش الربح الجديد' : 'New Margin'}</span>
                    <p className="mt-1 text-lg font-bold font-num text-[#1D63DC]">{simResult.newMargin}%</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
