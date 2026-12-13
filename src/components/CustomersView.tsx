import React, {useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  Copy,
  Gift,
  Plus,
  QrCode,
  Search,
  Send,
  ShoppingBag,
  Truck,
  UserPlus,
  Wallet,
} from 'lucide-react';
import QRCode from 'qrcode';
import {useArabicSearch} from '../hooks/useArabicSearch';
import {formatMoney} from '../lib/i18n';
import type {
  AppLang,
  Customer,
  DebtTransaction,
  Product,
  StoreConfig,
  StorefrontOrder,
} from '../types/retail';

interface CustomersViewProps {
  lang: AppLang;
  store: StoreConfig;
  customers: Customer[];
  debts: DebtTransaction[];
  products: Product[];
  orders: StorefrontOrder[];
  onAddCustomer: (data: {name: string; phone: string; segment: Customer['segment']}) => Promise<void>;
  onRecordDebtPayment: (customerId: string, amount: number, note: string) => Promise<void>;
  onAddManualDebt: (customerId: string, amount: number, note: string) => Promise<void>;
  onRemindWhatsApp: (customer: Customer) => void;
  onCreateStorefrontOrder: (order: {
    customerName: string;
    customerPhone: string;
    address: string;
    items: {productId: string; name: string; qty: number; price: number}[];
  }) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: StorefrontOrder['status']) => Promise<void>;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  lang,
  store,
  customers,
  debts,
  products,
  orders,
  onAddCustomer,
  onRecordDebtPayment,
  onAddManualDebt,
  onRemindWhatsApp,
  onCreateStorefrontOrder,
  onUpdateOrderStatus,
}) => {
  const [subTab, setSubTab] = useState<'ledger' | 'storefront'>('ledger');
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newSegment, setNewSegment] = useState<Customer['segment']>('regular');
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Storefront quick order builder state
  const [sfBasket, setSfBasket] = useState<Record<string, number>>({});
  const [sfName, setSfName] = useState('');
  const [sfPhone, setSfPhone] = useState('');
  const [sfAddress, setSfAddress] = useState('');

  const filtered = useArabicSearch(customers, query, (c) => `${c.name} ${c.phone}`);

  const storefrontUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/?store=${encodeURIComponent(store.id)}&view=storefront`;
  }, [store.id]);

  useEffect(() => {
    if (!storefrontUrl) return;
    QRCode.toDataURL(storefrontUrl, {width: 220, margin: 1})
      .then(setQrDataUrl)
      .catch(() => {});
  }, [storefrontUrl]);

  const activeCustomer = customers.find((c) => c.id === activeCustomerId) || null;
  const activeDebts = debts.filter((d) => d.customerId === activeCustomerId);

  const sfItems = useMemo(() => {
    return Object.entries(sfBasket)
      .filter(([, qty]) => qty > 0)
      .map(([pid, qty]) => {
        const p = products.find((x) => x.id === pid);
        return p ? {productId: p.id, name: p.name, qty, price: p.sellingPrice} : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [sfBasket, products]);

  const sfTotal = sfItems.reduce((acc, it) => acc + it.qty * it.price, 0);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl glass-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('ledger')}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              subTab === 'ledger' ? 'bg-[#0F2557] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>{lang === 'ar' ? 'دفتر الديون والولاء' : 'Credit & Loyalty'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('storefront')}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              subTab === 'storefront' ? 'bg-[#0F2557] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{lang === 'ar' ? `متجر الواتساب والطلبات (${orders.length})` : `Storefront & Orders (${orders.length})`}</span>
          </button>
        </div>
      </div>

      {subTab === 'ledger' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-3">
            {/* Add Customer Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newName.trim()) return;
                await onAddCustomer({name: newName.trim(), phone: newPhone.trim(), segment: newSegment});
                setNewName('');
                setNewPhone('');
              }}
              className="rounded-3xl glass-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
            >
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم العميل...' : 'Customer name...'}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
              <input
                type="tel"
                dir="ltr"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="21355..."
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
              />
              <select
                value={newSegment}
                onChange={(e) => setNewSegment(e.target.value as Customer['segment'])}
                className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
              >
                <option value="regular">{lang === 'ar' ? 'عادي' : 'Regular'}</option>
                <option value="loyal">{lang === 'ar' ? 'وفي' : 'Loyal'}</option>
                <option value="overdue">{lang === 'ar' ? 'متأخر' : 'Overdue'}</option>
              </select>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[#1D63DC] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إضافة عميل' : 'Add'}</span>
              </button>
            </form>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-4" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث بالاسم أو رقم الهاتف...' : 'Search name or phone...'}
                className="w-full min-h-[44px] rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 ps-11 pe-4 text-xs"
              />
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-3xl glass-card p-8 text-center text-xs text-slate-500">
                {lang === 'ar' ? 'لا يوجد عملاء مسجلون بعد.' : 'No customers recorded yet.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filtered.map((c) => {
                  const segLabel =
                    c.segment === 'loyal'
                      ? lang === 'ar'
                        ? 'عميل وفي'
                        : 'Loyal'
                      : c.segment === 'overdue'
                      ? lang === 'ar'
                        ? 'متأخر السداد'
                        : 'Overdue'
                      : lang === 'ar'
                      ? 'عادي'
                      : 'Regular';

                  const waMsg =
                    lang === 'ar'
                      ? `السلام عليكم ${c.name}، تذكير لطيف من ${store.name} بخصوص رصيد الحساب: ${formatMoney(c.balance, store.currency, lang)}. شكراً لتعاملكم الدائم.`
                      : `Hello ${c.name}, polite reminder from ${store.name} regarding your balance: ${formatMoney(c.balance, store.currency, lang)}.`;

                  return (
                    <div
                      key={c.id}
                      onClick={() => setActiveCustomerId(c.id)}
                      className={`rounded-3xl glass-card p-4 cursor-pointer transition ${
                        activeCustomerId === c.id ? 'border-[#1D63DC]' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">{c.name}</h4>
                          <p className="text-xs text-slate-500 mt-0.5 font-num">
                            {c.phone || (lang === 'ar' ? 'بدون هاتف' : 'No phone')} · {segLabel} ·{' '}
                            <span className="text-[#1D63DC] dark:text-sky-300">
                              <Gift className="w-3 h-3 inline me-1" />
                              {c.loyaltyPoints} {lang === 'ar' ? 'نقطة' : 'pts'}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="text-end">
                            <span className="block text-[11px] text-slate-500">{lang === 'ar' ? 'الرصيد المستحق' : 'Balance'}</span>
                            <span className={`font-num text-sm font-bold ${c.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              {formatMoney(c.balance, store.currency, lang)}
                            </span>
                          </div>
                          {c.phone && (
                            <a
                              href={`https://wa.me/${c.phone.replace(/\D/g, '')}?text=${encodeURIComponent(waMsg)}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemindWhatsApp(c);
                              }}
                              className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{lang === 'ar' ? 'تذكير' : 'Remind'}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Customer Detail & Debt Payment */}
          <div className="lg:col-span-5 rounded-3xl glass-card p-5 space-y-4">
            {!activeCustomer ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                {lang === 'ar' ? 'اختر عميلاً لعرض سجل الديون وتسجيل الدفعات.' : 'Select a customer to view ledger and record payments.'}
              </p>
            ) : (
              <>
                <div className="pb-3 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-base font-bold text-[#0F2557] dark:text-white">{activeCustomer.name}</h4>
                    <p className="text-xs font-num text-slate-500">
                      {lang === 'ar' ? 'الدين الحالي:' : 'Current debt:'}{' '}
                      <span className="font-bold text-rose-600">
                        {formatMoney(activeCustomer.balance, store.currency, lang)}
                      </span>
                    </p>
                  </div>
                  <span className="text-xs font-num font-bold text-[#1D63DC]">
                    {activeCustomer.loyaltyPoints} {lang === 'ar' ? 'نقطة ولاء' : 'pts'}
                  </span>
                </div>

                <div className="space-y-2">
                  <input
                    type="number"
                    step="0.01"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder={lang === 'ar' ? 'المبلغ...' : 'Amount...'}
                    className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-num"
                  />
                  <input
                    type="text"
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    placeholder={lang === 'ar' ? 'ملاحظة (دفعة جزئية / مشتريات)...' : 'Note...'}
                    className="w-full min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const amt = Number(txAmount);
                        if (!amt || amt <= 0) return;
                        await onRecordDebtPayment(activeCustomer.id, amt, txNote || (lang === 'ar' ? 'دفعة نقدية' : 'Payment'));
                        setTxAmount('');
                        setTxNote('');
                      }}
                      className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      {lang === 'ar' ? 'تسجيل دفعة (تسديد)' : 'Record Payment'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const amt = Number(txAmount);
                        if (!amt || amt <= 0) return;
                        await onAddManualDebt(activeCustomer.id, amt, txNote || (lang === 'ar' ? 'دين جديد' : 'Charge'));
                        setTxAmount('');
                        setTxNote('');
                      }}
                      className="min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                    >
                      {lang === 'ar' ? 'إضافة دين جديد' : 'Add Charge'}
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2 max-h-56 overflow-y-auto">
                  {activeDebts.map((dt) => (
                    <div key={dt.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="font-semibold">{dt.note}</p>
                        <p className="text-[11px] font-num text-slate-500">{new Date(dt.createdAt).toLocaleDateString()}</p>
                      </div>
                      <span className={`font-num font-bold ${dt.type === 'payment' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {dt.type === 'payment' ? '-' : '+'}
                        {formatMoney(dt.amount, store.currency, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {subTab === 'storefront' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Shareable Link & QR + Customer Order Builder */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-3xl glass-card p-5 flex flex-col sm:flex-row items-center gap-4">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Storefront QR" className="w-32 h-32 rounded-2xl border border-[#DBEAFE] p-1 bg-white shrink-0" />
              ) : (
                <div className="w-32 h-32 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <QrCode className="w-8 h-8 text-slate-400" />
                </div>
              )}
              <div className="flex-1 min-w-0 space-y-2">
                <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">
                  {lang === 'ar' ? 'رابط المتجر المصغر عبر واتساب' : 'WhatsApp Mini-Storefront Link'}
                </h4>
                <p className="text-xs text-slate-500 break-all font-num">{storefrontUrl}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(storefrontUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#1D63DC] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedLink ? (lang === 'ar' ? 'تم النسخ!' : 'Copied!') : (lang === 'ar' ? 'نسخ الرابط' : 'Copy Link')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Mini-Storefront Order Builder */}
            <div className="rounded-3xl glass-card p-5 space-y-3">
              <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">
                {lang === 'ar' ? 'معاينة وطلب عبر المتجر المصغر' : 'Mini-Storefront Order Builder'}
              </h4>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {products.filter((p) => p.stock > 0).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSfBasket((prev) => ({...prev, [p.id]: (prev[p.id] || 0) + 1}))}
                    className="text-start rounded-xl border border-[#DBEAFE] dark:border-slate-700 p-2.5 text-xs hover:border-[#1D63DC]"
                  >
                    <p className="font-bold truncate">{p.name}</p>
                    <div className="flex items-center justify-between mt-1 font-num text-[#1D63DC]">
                      <span>{formatMoney(p.sellingPrice, store.currency, lang)}</span>
                      {sfBasket[p.id] ? <span className="font-bold">×{sfBasket[p.id]}</span> : <Plus className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                <input
                  type="text"
                  value={sfName}
                  onChange={(e) => setSfName(e.target.value)}
                  placeholder={lang === 'ar' ? 'اسم الزبون' : 'Customer name'}
                  className="min-h-[40px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
                <input
                  type="tel"
                  value={sfPhone}
                  onChange={(e) => setSfPhone(e.target.value)}
                  placeholder={lang === 'ar' ? 'الهاتف' : 'Phone'}
                  className="min-h-[40px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
                />
                <input
                  type="text"
                  value={sfAddress}
                  onChange={(e) => setSfAddress(e.target.value)}
                  placeholder={lang === 'ar' ? 'العنوان' : 'Address'}
                  className="min-h-[40px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <button
                type="button"
                disabled={sfItems.length === 0 || !sfName.trim()}
                onClick={async () => {
                  await onCreateStorefrontOrder({
                    customerName: sfName.trim(),
                    customerPhone: sfPhone.trim(),
                    address: sfAddress.trim(),
                    items: sfItems,
                  });
                  setSfBasket({});
                  setSfName('');
                  setSfPhone('');
                  setSfAddress('');
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#0F2557] text-white text-xs font-bold disabled:opacity-50"
              >
                {lang === 'ar'
                  ? `إرسال لقائمة التوصيل (${formatMoney(sfTotal, store.currency, lang)})`
                  : `Push to Delivery Queue (${formatMoney(sfTotal, store.currency, lang)})`}
              </button>
            </div>
          </div>

          {/* Delivery Status Queue */}
          <div className="lg:col-span-6 rounded-3xl glass-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#1D63DC]" />
              <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">
                {lang === 'ar' ? 'قائمة طلبات التوصيل' : 'Delivery Status Queue'}
              </h4>
            </div>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                {lang === 'ar' ? 'لا توجد طلبات توصيل حالياً.' : 'No delivery orders yet.'}
              </p>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => {
                  const statusText =
                    ord.status === 'preparing'
                      ? lang === 'ar'
                        ? 'قيد التحضير'
                        : 'Preparing'
                      : ord.status === 'on_the_way'
                      ? lang === 'ar'
                        ? 'في الطريق'
                        : 'On the way'
                      : lang === 'ar'
                      ? 'تم التسليم'
                      : 'Delivered';

                  return (
                    <div key={ord.id} className="rounded-2xl border border-[#DBEAFE] dark:border-slate-700 p-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-sm font-bold">{ord.customerName}</p>
                          <p className="text-xs text-slate-500 font-num">
                            {ord.customerPhone} · {ord.address}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#1D63DC]">{statusText}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {ord.items.map((it) => `${it.name} ×${it.qty}`).join(' · ')}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="font-num font-bold text-sm">{formatMoney(ord.total, store.currency, lang)}</span>
                        <div className="flex items-center gap-1.5">
                          {(['preparing', 'on_the_way', 'delivered'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onUpdateOrderStatus(ord.id, st)}
                              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold transition ${
                                ord.status === st
                                  ? 'bg-[#1D63DC] text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {st === 'preparing'
                                ? lang === 'ar'
                                  ? 'تحضير'
                                  : 'Prep'
                                : st === 'on_the_way'
                                ? lang === 'ar'
                                  ? 'في الطريق'
                                  : 'En route'
                                : lang === 'ar'
                                ? 'تم التسليم'
                                : 'Delivered'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
