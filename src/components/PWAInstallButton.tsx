import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {AppLang} from '../types/retail';

export const PWAInstallButton: React.FC<{lang: AppLang}> = ({lang}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          install();
        }}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D63DC] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#1752BA] active:scale-[0.98] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4" />
        <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#DBEAFE] dark:border-sky-500/25 bg-white/75 dark:bg-slate-900/75 px-3 py-2 text-xs font-semibold text-[#0F2557] dark:text-sky-200 hover:bg-white dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{lang === 'ar' ? 'تثبيت iOS' : 'Install iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl glass-card p-6 text-slate-900 dark:text-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {lang === 'ar' ? 'تثبيت Pulse Retail على الآيفون' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#1D63DC] shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? '1. اضغط على زر المشاركة (Share) في متصفح Safari.'
                      : '1. Tap the Share button in Safari toolbar.'}
                  </span>
                </li>
                <li>
                  {lang === 'ar'
                    ? '2. اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                    : '2. Scroll down and tap Add to Home Screen.'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0F2557] text-white text-sm font-semibold hover:bg-[#163375] transition"
              >
                {lang === 'ar' ? 'فهمت' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
