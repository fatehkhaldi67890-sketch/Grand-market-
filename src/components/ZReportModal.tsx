import React, {useMemo, useState} from 'react';
import {CheckCircle2, X} from 'lucide-react';
import {formatMoney} from '../lib/i18n';
import type {AppLang, Expense, Sale, StoreConfig} from '../types/retail';

interface ZReportModalProps {
  open: boolean;
  lang: AppLang;
  store: StoreConfig;
  sales: Sale[];
  expenses: Expense[];
  onClose: () => void;
  onConfirmZReport: (countedCash: number, expectedCash: number) => Promise<void>;
}

export const ZReportModal: React.FC<ZReportModalProps> = ({
  open,
  lang,
  store,
  sales,
  expenses,
  onClose,
  onConfirmZReport,
}) => {
  const [countedStr, setCountedStr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const todayKey = new Date().toISOString().slice(0, 10);

  const summary = useMemo(() => {
    const todaySales = sales.filter((s) => !s.undone && s.createdAt.slice(0, 10) === todayKey);
    const cashSales = todaySales.filter((s) => s.paymentMethod === 'cash').reduce((a, b) => a + b.total, 0);
    const cardSales = todaySales.filter((s) => s.paymentMethod === 'card').reduce((a, b) => a + b.total, 0);
    const creditSales = todaySales.filter((s) => s.paymentMethod === 'credit').reduce((a, b) => a + b.total, 0);
    const todayExp = expenses.filter((e) => e.date.slice(0, 10) === todayKey).reduce((a, b) => a + b.amount, 0);
    const expectedCash = Math.max(0, cashSales - todayExp);
    return {
      count: todaySales.length,
      cashSales,
      cardSales,
      creditSales,
      todayExp,
      expectedCash,
    };
  }, [sales, expenses, todayKey]);

  if (!open) return null;

  const counted = countedStr ? Number(countedStr) : summary.expectedCash;
  const variance = Math.round((counted - summary.expectedCash) * 100) / 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl glass-card p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'إغلاق الصندوق اليومي (Z-Report)' : 'Daily Register Close (Z-Report)'}
            </h3>
            <p className="text-xs font-num text-slate-500">{todayKey}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{lang === 'ar' ? 'عدد الفواتير اليوم' : 'Receipts today'}</span>
            <span className="font-num font-bold">{summary.count}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{lang === 'ar' ? 'المبيعات النقدية' : 'Cash Sales'}</span>
            <span className="font-num font-bold">{formatMoney(summary.cashSales, store.currency, lang)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{lang === 'ar' ? 'مبيعات البطاقة' : 'Card Sales'}</span>
            <span className="font-num font-bold">{formatMoney(summary.cardSales, store.currency, lang)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{lang === 'ar' ? 'مبيعات الدين (كريدي)' : 'Credit Sales'}</span>
            <span className="font-num font-bold text-amber-600">{formatMoney(summary.creditSales, store.currency, lang)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">{lang === 'ar' ? 'مصاريف اليوم' : 'Today Expenses'}</span>
            <span className="font-num font-bold text-rose-600">-{formatMoney(summary.todayExp, store.currency, lang)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 font-bold text-[#0F2557] dark:text-white">
            <span>{lang === 'ar' ? 'النقد المتوقع في الدرج' : 'Expected Cash in Drawer'}</span>
            <span className="font-num">{formatMoney(summary.expectedCash, store.currency, lang)}</span>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <label className="block text-xs font-semibold">
            {lang === 'ar' ? 'النقد المعدود فعلياً' : 'Actual Counted Cash'}
          </label>
          <input
            type="number"
            value={countedStr}
            onChange={(e) => setCountedStr(e.target.value)}
            placeholder={String(summary.expectedCash)}
            className="w-full min-h-[46px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm font-num"
          />
          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-slate-500">{lang === 'ar' ? 'الفرق:' : 'Variance:'}</span>
            <span
              className={`font-num font-bold ${
                Math.abs(variance) < 1 ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {variance >= 0 ? '+' : ''}
              {formatMoney(variance, store.currency, lang)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={async () => {
            setSubmitting(true);
            try {
              await onConfirmZReport(counted, summary.expectedCash);
              onClose();
            } finally {
              setSubmitting(false);
            }
          }}
          className="mt-5 w-full min-h-[48px] rounded-2xl bg-[#1D63DC] hover:bg-[#1752BA] text-white text-sm font-bold flex items-center justify-center gap-2 transition"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {lang === 'ar'
              ? 'اعتماد الإغلاق (+40 نقطة علماء)'
              : 'Confirm Z-Report (+40 Scholar Pts)'}
          </span>
        </button>
      </div>
    </div>
  );
};
