import React, {useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, BarChart3, Bot, Lock, Mic, Send, ShieldCheck} from 'lucide-react';
import {normalizeArabic} from '../hooks/useArabicSearch';
import {formatMoney} from '../lib/i18n';
import type {
  ActivityLog,
  AppLang,
  Customer,
  Expense,
  Product,
  Sale,
  StoreConfig,
  UserRole,
} from '../types/retail';

interface IntelligenceViewProps {
  lang: AppLang;
  role: UserRole;
  store: StoreConfig;
  products: Product[];
  sales: Sale[];
  customers: Customer[];
  expenses: Expense[];
  activityLogs: ActivityLog[];
  onBack: () => void;
}

export const IntelligenceView: React.FC<IntelligenceViewProps> = ({
  lang,
  role,
  store,
  products,
  sales,
  customers,
  expenses,
  activityLogs,
  onBack,
}) => {
  const [question, setQuestion] = useState('');
  const [qaHistory, setQaHistory] = useState<{q: string; a: string}[]>([]);
  const [listening, setListening] = useState(false);

  const validSales = useMemo(() => sales.filter((s) => !s.undone), [sales]);

  const analytics = useMemo(() => {
    const itemStats = new Map<string, {name: string; qty: number; revenue: number; profit: number}>();
    const hourBuckets = Array.from({length: 24}, () => 0);

    for (const s of validSales) {
      const hr = new Date(s.createdAt).getHours();
      hourBuckets[hr] += s.total;
      for (const it of s.items) {
        const cur = itemStats.get(it.productId) || {name: it.name, qty: 0, revenue: 0, profit: 0};
        cur.qty += it.quantity;
        cur.revenue += it.total;
        cur.profit += it.total - it.costPrice * it.quantity;
        itemStats.set(it.productId, cur);
      }
    }

    const sortedTop = Array.from(itemStats.values()).sort((a, b) => b.revenue - a.revenue);
    const soldIds = new Set(itemStats.keys());
    const slowMovers = products.filter((p) => !soldIds.has(p.id) || (itemStats.get(p.id)?.qty || 0) <= 1).slice(0, 5);

    const totalRevenue = validSales.reduce((a, b) => a + b.total, 0);
    const totalCost = validSales.reduce((a, b) => a + b.totalCost, 0);
    const totalExpenses = expenses.reduce((a, b) => a + b.amount, 0);
    const netProfit = totalRevenue - totalCost - totalExpenses;

    return {
      topItems: sortedTop.slice(0, 5),
      slowMovers,
      hourBuckets: hourBuckets.slice(7, 23), // 07:00 to 22:00
      totalRevenue,
      netProfit,
    };
  }, [validSales, products, expenses]);

  const answerQuestion = (rawQ: string) => {
    const q = normalizeArabic(rawQ);
    const todayKey = new Date().toISOString().slice(0, 10);
    const todaySales = validSales.filter((s) => s.createdAt.slice(0, 10) === todayKey);
    const todayTotal = todaySales.reduce((a, b) => a + b.total, 0);

    let answer = '';
    if (q.includes('اليوم') || q.includes('بعت') || q.includes('today') || q.includes('sales')) {
      answer =
        lang === 'ar'
          ? `مبيعات اليوم حتى الآن: ${formatMoney(todayTotal, store.currency, lang)} عبر ${todaySales.length} فاتورة.`
          : `Today's sales: ${formatMoney(todayTotal, store.currency, lang)} across ${todaySales.length} receipts.`;
    } else if (q.includes('نفاد') || q.includes('منخفض') || q.includes('مخزون') || q.includes('low') || q.includes('stock')) {
      const lows = products.filter((p) => p.stock <= p.minStock);
      answer =
        lows.length > 0
          ? (lang === 'ar' ? 'السلع التي أوشكت على النفاد: ' : 'Low stock items: ') +
            lows.map((p) => `${p.name} (${p.stock})`).join(' · ')
          : lang === 'ar'
          ? 'جميع السلع حالياً فوق الحد الأدنى للمخزون.'
          : 'All products are above minimum stock levels.';
    } else if (q.includes('دين') || q.includes('ديون') || q.includes('عميل') || q.includes('debt')) {
      const topDebtor = [...customers].sort((a, b) => b.balance - a.balance)[0];
      const sumDebt = customers.reduce((a, c) => a + Math.max(0, c.balance), 0);
      answer = topDebtor && topDebtor.balance > 0
        ? lang === 'ar'
          ? `إجمالي ديون العملاء: ${formatMoney(sumDebt, store.currency, lang)}. أكبر رصيد مستحق على ${topDebtor.name} (${formatMoney(topDebtor.balance, store.currency, lang)}).`
          : `Total customer debt: ${formatMoney(sumDebt, store.currency, lang)}. Highest: ${topDebtor.name}.`
        : lang === 'ar'
        ? 'لا توجد ديون مسجلة حالياً.'
        : 'No customer debts recorded.';
    } else if (q.includes('ربح') || q.includes('profit')) {
      if (role === 'cashier') {
        answer = lang === 'ar' ? 'معلومات الأرباح متاحة في وضع المالك فقط.' : 'Profit insights are restricted to Owner role.';
      } else {
        const best = analytics.topItems[0];
        answer =
          lang === 'ar'
            ? `صافي الربح الإجمالي: ${formatMoney(analytics.netProfit, store.currency, lang)}.${best ? ` أكثر منتج مبيعاً: ${best.name}.` : ''}`
            : `Net Profit: ${formatMoney(analytics.netProfit, store.currency, lang)}.`;
      }
    } else {
      answer =
        lang === 'ar'
          ? `ملخص متجرك: ${products.length} منتج · مبيعات اليوم ${formatMoney(todayTotal, store.currency, lang)} · ${customers.length} عميل.`
          : `Store summary: ${products.length} products · Today ${formatMoney(todayTotal, store.currency, lang)}.`;
    }

    setQaHistory((prev) => [{q: rawQ, a: answer}, ...prev]);
  };

  const handleVoiceAsk = () => {
    const SpeechRec =
      (window as unknown as {SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown})
        .SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: new () => unknown}).webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec() as {
      lang: string;
      onstart: () => void;
      onend: () => void;
      onresult: (ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
      start: () => void;
    };
    rec.lang = lang === 'ar' ? 'ar-DZ' : 'en-US';
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onresult = (ev) => {
      const txt = ev.results?.[0]?.[0]?.transcript;
      if (txt) answerQuestion(txt);
    };
    rec.start();
  };

  const maxHourVal = Math.max(1, ...analytics.hourBuckets);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl glass-card p-3 sm:p-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
        >
          {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
        </button>
        <h2 className="text-sm font-bold text-[#0F2557] dark:text-white">
          {lang === 'ar' ? 'الذكاء والتحليلات وسجل النشاط' : 'Store Intelligence & Analytics'}
        </h2>
        <div className="w-16" />
      </div>

      {/* Ask Your Store Q&A */}
      <div className="rounded-3xl glass-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-[#1D63DC]" />
          <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
            {lang === 'ar' ? 'اسأل متجرك (صوتياً أو نصياً)' : 'Ask Your Store'}
          </h3>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(lang === 'ar'
            ? ['كم بعت اليوم؟', 'ما السلع التي أوشكت على النفاد؟', 'من عليه أكبر دين؟', 'كم صافي الربح؟']
            : ['How much did I sell today?', 'What items are low stock?', 'Who owes the most debt?']
          ).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => answerQuestion(preset)}
              className="min-h-[36px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-sky-50/70 dark:bg-slate-800/70 text-xs font-semibold hover:border-[#1D63DC]"
            >
              {preset}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!question.trim()) return;
            answerQuestion(question.trim());
            setQuestion('');
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={lang === 'ar' ? 'اسأل أي سؤال عن مبيعاتك أو مخزونك...' : 'Ask anything about your store...'}
            className="flex-1 min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs"
          />
          <button
            type="button"
            onClick={handleVoiceAsk}
            className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center ${
              listening ? 'bg-rose-600 text-white border-rose-600' : 'border-[#DBEAFE] dark:border-slate-700'
            }`}
            aria-label="Voice Question"
          >
            <Mic className="w-4 h-4" />
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-[#1D63DC] text-white text-xs font-bold inline-flex items-center gap-1"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'اسأل' : 'Ask'}</span>
          </button>
        </form>

        {qaHistory.length > 0 && (
          <div className="space-y-2 pt-2 max-h-48 overflow-y-auto">
            {qaHistory.map((item, i) => (
              <div key={i} className="rounded-2xl bg-sky-50/70 dark:bg-slate-800/70 p-3 text-xs space-y-1">
                <p className="font-bold text-[#0F2557] dark:text-sky-200">{item.q}</p>
                <p className="text-slate-700 dark:text-slate-200">{item.a}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Owner Profit & Peak Hours Analytics */}
      {role === 'cashier' ? (
        <div className="rounded-3xl glass-card p-6 text-center space-y-2">
          <Lock className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-[#0F2557] dark:text-white">
            {lang === 'ar' ? 'تحليلات الأرباح والأداء محمية بصلاحية المالك' : 'Owner Analytics Locked'}
          </p>
          <p className="text-xs text-slate-500">
            {lang === 'ar' ? 'بدّل إلى وضع المالك من الإعدادات لعرض هوامش الربح وساعات الذروة.' : 'Switch to Owner role in Settings to view.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-3xl glass-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1D63DC]" />
              <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">
                {lang === 'ar' ? 'ساعات الذروة (07:00 - 22:00)' : 'Peak Hours (07:00 - 22:00)'}
              </h4>
            </div>
            <div className="flex items-end gap-1.5 h-32 pt-3">
              {analytics.hourBuckets.map((val, idx) => {
                const pct = Math.max(6, Math.round((val / maxHourVal) * 100));
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-[#1D63DC] to-[#38BDF8]"
                      style={{height: `${pct}%`}}
                      title={`${idx + 7}:00 - ${formatMoney(val, store.currency, lang)}`}
                    />
                    <span className="text-[9px] font-num text-slate-500">{idx + 7}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl glass-card p-5 space-y-3">
            <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'أعلى المنتجات ربحاً والسلع البطيئة' : 'Top Items & Slow Movers'}
            </h4>
            <div className="space-y-1.5 text-xs">
              {analytics.topItems.map((it, idx) => (
                <div key={idx} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-semibold">{it.name} (×{it.qty})</span>
                  <span className="font-num font-bold text-emerald-600">
                    +{formatMoney(it.profit, store.currency, lang)}
                  </span>
                </div>
              ))}
              {analytics.slowMovers.length > 0 && (
                <p className="pt-2 text-[11px] text-amber-700 dark:text-amber-300">
                  {lang === 'ar' ? 'حركة بطيئة:' : 'Slow movers:'}{' '}
                  {analytics.slowMovers.map((p) => p.name).join(' · ')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Activity Log */}
      <div className="rounded-3xl glass-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1D63DC]" />
          <h4 className="text-sm font-bold text-[#0F2557] dark:text-white">
            {lang === 'ar' ? 'سجل نشاط المتجر' : 'Activity Log'}
          </h4>
        </div>
        <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
          {activityLogs.slice(0, 20).map((log) => (
            <div key={log.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <div>
                <span className="font-bold text-[#0F2557] dark:text-white">{log.action}</span>
                <span className="text-slate-500"> · {log.details}</span>
              </div>
              <span className="font-num text-[11px] text-slate-400">
                {log.actorRole === 'owner' ? (lang === 'ar' ? 'مالك' : 'Owner') : (lang === 'ar' ? 'كاشير' : 'Cashier')} ·{' '}
                {new Date(log.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
