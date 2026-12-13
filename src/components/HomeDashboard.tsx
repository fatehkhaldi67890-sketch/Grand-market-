import React, {useMemo} from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Calculator,
  CalendarClock,
  Lock,
  PackageMinus,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import {formatMoney} from '../lib/i18n';
import type {
  AppLang,
  Customer,
  DebtTransaction,
  Expense,
  MasteryPoints,
  Product,
  ProductBatch,
  Sale,
  StoreConfig,
  StorefrontOrder,
  UserRole,
} from '../types/retail';
import {CashflowPulseChart} from './CashflowPulseChart';
import {ScholarMasteryCard} from './ScholarMasteryCard';

interface HomeDashboardProps {
  lang: AppLang;
  role: UserRole;
  store: StoreConfig;
  products: Product[];
  batches: ProductBatch[];
  sales: Sale[];
  customers: Customer[];
  debts: DebtTransaction[];
  expenses: Expense[];
  orders: StorefrontOrder[];
  mastery: MasteryPoints;
  onOpenPOS: () => void;
  onOpenInventory: () => void;
  onOpenCustomers: () => void;
  onOpenSuppliers: () => void;
  onOpenIntelligence: () => void;
  onOpenZReport: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  lang,
  role,
  store,
  products,
  batches,
  sales,
  customers,
  debts,
  expenses,
  orders,
  mastery,
  onOpenPOS,
  onOpenInventory,
  onOpenCustomers,
  onOpenSuppliers,
  onOpenIntelligence,
  onOpenZReport,
}) => {
  const todayKey = new Date().toISOString().slice(0, 10);
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yestKey = yestDate.toISOString().slice(0, 10);

  const metrics = useMemo(() => {
    const validSales = sales.filter((s) => !s.undone);
    const todaySales = validSales.filter((s) => s.createdAt.slice(0, 10) === todayKey);
    const yestSales = validSales.filter((s) => s.createdAt.slice(0, 10) === yestKey);

    const todayRevenue = todaySales.reduce((acc, s) => acc + s.total, 0);
    const yestRevenue = yestSales.reduce((acc, s) => acc + s.total, 0);
    const todayCost = todaySales.reduce((acc, s) => acc + s.totalCost, 0);
    const todayExpenses = expenses
      .filter((e) => e.date.slice(0, 10) === todayKey)
      .reduce((acc, e) => acc + e.amount, 0);
    const todayNetProfit = todayRevenue - todayCost - todayExpenses;

    const revDiffPct =
      yestRevenue > 0
        ? Math.round(((todayRevenue - yestRevenue) / yestRevenue) * 1000) / 10
        : todayRevenue > 0
        ? 100
        : 0;

    const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;
    const totalDebt = customers.reduce((acc, c) => acc + Math.max(0, c.balance), 0);
    const overdueCount = customers.filter((c) => c.segment === 'overdue' && c.balance > 0).length;

    const nowMs = Date.now();
    const expiringSoon = batches.filter((b) => {
      if (b.quantity <= 0) return false;
      const diffDays = (new Date(b.expiryDate).getTime() - nowMs) / 86400000;
      return diffDays <= 14;
    }).length;

    // Dynamic Shop Health Score (0–100) based on real store state
    let healthScore = 100;
    if (products.length > 0) {
      healthScore -= Math.min(30, lowStockCount * 6);
      healthScore -= Math.min(25, expiringSoon * 5);
      healthScore -= Math.min(20, overdueCount * 8);
      if (todayRevenue === 0 && validSales.length === 0) healthScore = Math.max(60, healthScore - 15);
    } else {
      healthScore = 100;
    }
    healthScore = Math.max(15, Math.min(100, healthScore));

    const goalPct = store.dailyGoal > 0 ? Math.min(100, Math.round((todayRevenue / store.dailyGoal) * 100)) : 0;

    return {
      todayRevenue,
      todayNetProfit,
      revDiffPct,
      lowStockCount,
      totalDebt,
      overdueCount,
      expiringSoon,
      healthScore,
      goalPct,
      pendingOrders: orders.filter((o) => o.status !== 'delivered').length,
    };
  }, [sales, products, customers, batches, expenses, orders, store.dailyGoal, todayKey, yestKey]);

  const seasonalHint = useMemo(() => {
    const day = new Date().getDate();
    if (day >= 25 || day <= 5) {
      return lang === 'ar'
        ? 'موجة الرواتب الشهرية: جهّز عروض العبوات العائلية والمواد الأساسية.'
        : 'Payday wave window: stock family packs and core staples.';
    }
    if (new Date().getMonth() === 8) {
      return lang === 'ar'
        ? 'موسم الدخول المدرسي: عزّز مخزون الوجبات الخفيفة والعصائر.'
        : 'Back-to-school season: boost snacks and juice boxes.';
    }
    return lang === 'ar'
      ? 'تنبيه موسمي: راجع السلع الأكثر طلباً في نهاية الأسبوع والعطل.'
      : 'Seasonal reminder: review weekend & holiday high-velocity items.';
  }, [lang]);

  return (
    <div className="space-y-5">
      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={onOpenPOS}
          className="text-start rounded-3xl glass-card p-4 sm:p-5 hover:border-[#1D63DC]/50 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'المبيعات اليومية' : 'Daily Sales'}
            </span>
            <ShoppingBag className="w-4 h-4 text-[#1D63DC] dark:text-sky-400" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold font-num text-[#0F2557] dark:text-white">
            {formatMoney(metrics.todayRevenue, store.currency, lang)}
          </p>
          <p className={`mt-1 text-xs font-num ${metrics.revDiffPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {metrics.revDiffPct >= 0 ? '+' : ''}
            {metrics.revDiffPct}% {lang === 'ar' ? 'مقارنة بأمس' : 'vs yesterday'}
          </p>
        </button>

        {/* Net Profit (Hidden for Cashier Role) */}
        <div className="rounded-3xl glass-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'الأرباح الصافية' : 'Net Profit'}
            </span>
            {role === 'owner' ? (
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Lock className="w-4 h-4 text-slate-400" />
            )}
          </div>
          {role === 'owner' ? (
            <>
              <p className="mt-2 text-lg sm:text-2xl font-bold font-num text-emerald-700 dark:text-emerald-300">
                {formatMoney(metrics.todayNetProfit, store.currency, lang)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'بعد خصم التكلفة والمصاريف' : 'After COGS & expenses'}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-base font-bold text-slate-400">
                {lang === 'ar' ? 'خاص بالمالك' : 'Owner Only'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {lang === 'ar' ? 'مخفي في وضع الكاشير' : 'Hidden in cashier role'}
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenInventory}
          className="text-start rounded-3xl glass-card p-4 sm:p-5 hover:border-amber-400/60 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'سلع منخفضة المخزون' : 'Low Stock Items'}
            </span>
            <PackageMinus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold font-num text-[#0F2557] dark:text-white">
            {metrics.lowStockCount}
          </p>
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
            {metrics.lowStockCount > 0
              ? lang === 'ar'
                ? 'تحتاج إعادة تزويد'
                : 'Needs reorder'
              : lang === 'ar'
              ? 'المخزون متوازن'
              : 'Stock healthy'}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenCustomers}
          className="text-start rounded-3xl glass-card p-4 sm:p-5 hover:border-rose-400/60 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'ديون العملاء' : 'Customer Credit'}
            </span>
            <Users className="w-4 h-4 text-[#1D63DC] dark:text-sky-400" />
          </div>
          <p className="mt-2 text-lg sm:text-2xl font-bold font-num text-[#0F2557] dark:text-white">
            {formatMoney(metrics.totalDebt, store.currency, lang)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.overdueCount > 0
              ? lang === 'ar'
                ? `${metrics.overdueCount} حسابات متأخرة`
                : `${metrics.overdueCount} overdue accounts`
              : lang === 'ar'
              ? 'لا توجد ديون متأخرة'
              : 'No overdue balances'}
          </p>
        </button>
      </div>

      {/* Daily Goal + Shop Health + Scholar Mastery */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-3xl glass-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'هدف المبيعات اليومي' : 'Daily Sales Goal'}
              </span>
              <span className="text-xs font-num font-bold text-[#1D63DC] dark:text-sky-300">
                {metrics.goalPct}%
              </span>
            </div>
            <p className="mt-2 text-sm font-bold text-[#0F2557] dark:text-white font-num">
              {formatMoney(metrics.todayRevenue, store.currency, lang)} / {formatMoney(store.dailyGoal, store.currency, lang)}
            </p>
            <div className="mt-3 h-2.5 w-full rounded-full bg-sky-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1D63DC] to-[#38BDF8] transition-all"
                style={{width: `${metrics.goalPct}%`}}
              />
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar' ? 'مؤشر صحة المتجر' : 'Shop Health Score'}
            </span>
            <span className="text-sm font-num font-bold text-emerald-700 dark:text-emerald-300">
              {metrics.healthScore} / 100
            </span>
          </div>
        </div>

        <ScholarMasteryCard lang={lang} mastery={mastery} />

        {/* Morning Assistant & Seasonal Reminder */}
        <div className="rounded-3xl glass-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
                {lang === 'ar' ? 'مساعد الصباح الذكي' : 'Morning Assistant'}
              </h3>
              <CalendarClock className="w-4 h-4 text-[#1D63DC] dark:text-sky-300" />
            </div>
            <div className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>{lang === 'ar' ? 'دفعات قريبة الانتهاء (14 يوم)' : 'Expiring batches (14d)'}</span>
                <span className="font-num font-bold text-amber-600 dark:text-amber-300">{metrics.expiringSoon}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>{lang === 'ar' ? 'سلع تحتاج إعادة طلب' : 'Items to reorder'}</span>
                <span className="font-num font-bold">{metrics.lowStockCount}</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span>{lang === 'ar' ? 'طلبات التوصيل النشطة' : 'Active delivery orders'}</span>
                <span className="font-num font-bold text-[#1D63DC] dark:text-sky-300">{metrics.pendingOrders}</span>
              </div>
            </div>
          </div>

          <p className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            <span>{seasonalHint}</span>
          </p>
        </div>
      </div>

      {/* Cashflow Pulse Wave Chart + Operational Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          <CashflowPulseChart
            lang={lang}
            currency={store.currency}
            sales={sales}
            expenses={expenses}
            debts={debts}
          />
        </div>

        <div className="lg:col-span-4 rounded-3xl glass-card p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'وصول سريع للإدارة' : 'Quick Operations'}
            </h3>
            <div className="mt-3 space-y-2.5">
              <button
                type="button"
                onClick={onOpenIntelligence}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#0F2557] hover:bg-[#163375] text-white text-xs font-bold flex items-center justify-between transition"
              >
                <span className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-sky-300" />
                  <span>{lang === 'ar' ? 'اسأل متجرك والتحليلات' : 'Ask Your Store & Analytics'}</span>
                </span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenSuppliers}
                className="w-full min-h-[48px] px-4 rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-white/75 dark:bg-slate-800/70 text-xs font-bold flex items-center justify-between hover:border-[#1D63DC] transition"
              >
                <span className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#1D63DC] dark:text-sky-300" />
                  <span>{lang === 'ar' ? 'الموردون وفواتير OCR والمصاريف' : 'Suppliers, Invoice OCR & Expenses'}</span>
                </span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenZReport}
                className="w-full min-h-[48px] px-4 rounded-2xl border border-[#DBEAFE] dark:border-slate-700 bg-white/75 dark:bg-slate-800/70 text-xs font-bold flex items-center justify-between hover:border-[#1D63DC] transition"
              >
                <span className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{lang === 'ar' ? 'إغلاق الصندوق اليومي (Z-Report)' : 'Daily Register Close (Z-Report)'}</span>
                </span>
                <Sparkles className="w-4 h-4 text-amber-500" />
              </button>
            </div>
          </div>

          {products.length === 0 && (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'متجرك جاهز ونظيف. امسح أول باركود أو أضف منتجاتك من تبويب المخزون.'
                : 'Your store is clean. Scan your first barcode or add items in Inventory.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
