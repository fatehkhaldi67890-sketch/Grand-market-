import React, {useMemo, useState} from 'react';
import {formatMoney} from '../lib/i18n';
import type {AppLang, CurrencyCode, DebtTransaction, Expense, Sale} from '../types/retail';

interface CashflowPulseChartProps {
  lang: AppLang;
  currency: CurrencyCode;
  sales: Sale[];
  expenses: Expense[];
  debts: DebtTransaction[];
}

function buildSmoothPath(points: {x: number; y: number}[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export const CashflowPulseChart: React.FC<CashflowPulseChartProps> = ({
  lang,
  currency,
  sales,
  expenses,
  debts,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const days: {dateKey: string; label: string; cashIn: number; expense: number; credit: number}[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'en-US', {weekday: 'short'});

      const daySales = sales.filter((s) => !s.undone && s.createdAt.slice(0, 10) === key);
      const cashIn = daySales
        .filter((s) => s.paymentMethod !== 'credit')
        .reduce((acc, s) => acc + s.total, 0);
      const creditFromSales = daySales
        .filter((s) => s.paymentMethod === 'credit')
        .reduce((acc, s) => acc + s.total, 0);
      const debtCharges = debts
        .filter((dt) => dt.type === 'charge' && dt.createdAt.slice(0, 10) === key && !dt.saleId)
        .reduce((acc, dt) => acc + dt.amount, 0);
      const dayExpenses = expenses
        .filter((ex) => ex.date.slice(0, 10) === key)
        .reduce((acc, ex) => acc + ex.amount, 0);

      days.push({
        dateKey: key,
        label,
        cashIn: Math.round(cashIn),
        expense: Math.round(dayExpenses),
        credit: Math.round(creditFromSales + debtCharges),
      });
    }
    return days;
  }, [sales, expenses, debts, lang]);

  const weeklyForecast = useMemo(() => {
    const netLast7 = series.reduce((acc, d) => acc + d.cashIn - d.expense, 0);
    return Math.round(netLast7 * 1.06);
  }, [series]);

  const maxVal = Math.max(
    100,
    ...series.flatMap((d) => [d.cashIn, d.expense, d.credit])
  );

  const width = 560;
  const height = 180;
  const padX = 24;
  const padY = 18;

  const mapPoints = (vals: number[]) =>
    vals.map((v, idx) => ({
      x: padX + (idx / Math.max(1, vals.length - 1)) * (width - padX * 2),
      y: height - padY - (v / maxVal) * (height - padY * 2),
    }));

  const cashPts = mapPoints(series.map((d) => d.cashIn));
  const expPts = mapPoints(series.map((d) => d.expense));
  const credPts = mapPoints(series.map((d) => d.credit));

  const cashPath = buildSmoothPath(cashPts);
  const expPath = buildSmoothPath(expPts);
  const credPath = buildSmoothPath(credPts);
  const cashArea = `${cashPath} L ${cashPts[cashPts.length - 1].x} ${height - padY} L ${cashPts[0].x} ${height - padY} Z`;

  const activeDay = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];

  return (
    <div className="rounded-3xl glass-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0F2557] dark:text-white">
            {lang === 'ar' ? 'نبض التدفق النقدي (7 أيام)' : 'Cashflow Pulse (7 Days)'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'ar' ? 'توقع الرصيد الأسبوعي:' : 'Weekly balance forecast:'}{' '}
            <span className="font-num font-bold text-[#1D63DC] dark:text-sky-300">
              {formatMoney(weeklyForecast, currency, lang)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#1D63DC]" />
            {lang === 'ar' ? 'وارد نقدي' : 'Cash In'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
            {lang === 'ar' ? 'دين' : 'Credit'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            {lang === 'ar' ? 'مصاريف' : 'Expenses'}
          </span>
        </div>
      </div>

      {/* Selected Day Snapshot */}
      {activeDay && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-[#0F2557] dark:text-white">{activeDay.label}</span>
          <span>·</span>
          <span className="font-num">{lang === 'ar' ? 'وارد:' : 'In:'} {formatMoney(activeDay.cashIn, currency, lang)}</span>
          <span>·</span>
          <span className="font-num">{lang === 'ar' ? 'دين:' : 'Credit:'} {formatMoney(activeDay.credit, currency, lang)}</span>
          <span>·</span>
          <span className="font-num">{lang === 'ar' ? 'مصاريف:' : 'Exp:'} {formatMoney(activeDay.expense, currency, lang)}</span>
        </div>
      )}

      <div className="mt-2 w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44">
          <defs>
            <linearGradient id="cashWaveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#1D63DC" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
          <path d={cashArea} fill="url(#cashWaveFill)" />
          <path d={cashPath} fill="none" stroke="#1D63DC" strokeWidth="3" strokeLinecap="round" />
          <path d={credPath} fill="none" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
          <path d={expPath} fill="none" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" />

          {cashPts.map((pt, i) => (
            <g key={series[i].dateKey}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoverIdx === i ? 5 : 3}
                fill="#1D63DC"
                className="transition-all"
              />
              <rect
                x={pt.x - 24}
                y={0}
                width={48}
                height={height}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => setHoverIdx(i)}
              />
            </g>
          ))}
        </svg>

        <div className="flex justify-between px-3 text-[11px] text-slate-500 dark:text-slate-400">
          {series.map((d, i) => (
            <button
              key={d.dateKey}
              type="button"
              onClick={() => setHoverIdx(i)}
              className={`px-1.5 py-0.5 rounded transition ${
                hoverIdx === i ? 'font-bold text-[#1D63DC] dark:text-sky-300' : ''
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
