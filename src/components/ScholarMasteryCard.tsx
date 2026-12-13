import React from 'react';
import {Award} from 'lucide-react';
import {computeScholarRank} from '../lib/i18n';
import type {AppLang, MasteryPoints} from '../types/retail';

interface ScholarMasteryCardProps {
  lang: AppLang;
  mastery: MasteryPoints;
}

export const ScholarMasteryCard: React.FC<ScholarMasteryCardProps> = ({lang, mastery}) => {
  const rankInfo = computeScholarRank(mastery.points);
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (rankInfo.progressPercent / 100) * circumference;

  return (
    <div className="rounded-3xl glass-card p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'نقاط العلماء · وسام الإتقان' : 'Scholar Mastery Points'}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-num text-[#0F2557] dark:text-white">
              {mastery.points}
            </span>
            <span className="text-xs font-semibold text-[#1D63DC] dark:text-sky-300">
              {rankInfo.rank}
            </span>
          </div>
          {rankInfo.nextRank && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? `المستوى التالي: ${rankInfo.nextRank} (${rankInfo.nextThreshold} نقطة)`
                : `Next: ${rankInfo.nextRank} (${rankInfo.nextThreshold} pts)`}
            </p>
          )}
        </div>

        {/* SVG Progress Ring */}
        <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
          <svg className="w-16 h-16 -rotate-90" viewBox="0 0 72 72">
            <circle
              cx="36"
              cy="36"
              r={radius}
              stroke="currentColor"
              strokeWidth="6"
              fill="none"
              className="text-sky-100 dark:text-slate-800"
            />
            <circle
              cx="36"
              cy="36"
              r={radius}
              stroke="url(#scholarGrad)"
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
            <defs>
              <linearGradient id="scholarGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#1D63DC" />
              </linearGradient>
            </defs>
          </svg>
          <Award className="w-5 h-5 text-[#1D63DC] dark:text-sky-300 absolute" />
        </div>
      </div>

      {/* Earned Badges & Disciplined Habits Counters */}
      <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2 flex-wrap">
          {mastery.badges.length > 0 ? (
            <span>{mastery.badges.join(' · ')}</span>
          ) : (
            <span className="text-slate-400">
              {lang === 'ar' ? 'أغلق الصندوق أو أنقذ صلاحية لكسب أول وسام' : 'Close Z-Report or rescue expiry to earn first badge'}
            </span>
          )}
        </div>
        <span className="font-num text-[11px] text-slate-500 dark:text-slate-400">
          Z:{mastery.zReportsCount} · {lang === 'ar' ? 'إنقاذ' : 'Rescue'}:{mastery.rescuedItemsCount}
        </span>
      </div>
    </div>
  );
};
