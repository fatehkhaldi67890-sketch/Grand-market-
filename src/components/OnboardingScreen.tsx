import React, {useState} from 'react';
import {ArrowLeft, ArrowRight, CheckCircle2, Sparkles, Store, Upload} from 'lucide-react';
import type {AppLang, CurrencyCode, StoreConfig} from '../types/retail';

interface OnboardingScreenProps {
  lang: AppLang;
  onToggleLang: () => void;
  onCreateStore: (config: Omit<StoreConfig, 'id' | 'createdAt'>) => Promise<void>;
  onStartDemo: () => Promise<void>;
}

const CURRENCIES: {code: CurrencyCode; labelAr: string; labelEn: string}[] = [
  {code: 'DZD', labelAr: 'دينار جزائري (دج)', labelEn: 'Algerian Dinar (DZD)'},
  {code: 'MAD', labelAr: 'درهم مغربي (د.م)', labelEn: 'Moroccan Dirham (MAD)'},
  {code: 'SAR', labelAr: 'ريال سعودي (ر.س)', labelEn: 'Saudi Riyal (SAR)'},
  {code: 'EGP', labelAr: 'جنيه مصري (ج.م)', labelEn: 'Egyptian Pound (EGP)'},
  {code: 'USD', labelAr: 'دولار أمريكي ($)', labelEn: 'US Dollar ($)'},
  {code: 'EUR', labelAr: 'يورو (€)', labelEn: 'Euro (€)'},
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  lang,
  onToggleLang,
  onCreateStore,
  onStartDemo,
}) => {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('DZD');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [dailyGoal, setDailyGoal] = useState('45000');
  const [ownerPin, setOwnerPin] = useState('1234');
  const [logoUrl, setLogoUrl] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreateStore({
        name: name.trim(),
        logoUrl,
        currency,
        whatsappNumber: whatsappNumber.replace(/\s+/g, ''),
        dailyGoal: Math.max(100, Number(dailyGoal) || 45000),
        ownerPin: ownerPin.trim() || '1234',
        isDemo: false,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Brand & Demo Card */}
        <div className="lg:col-span-5 rounded-3xl bg-[#0F2557] text-white p-7 flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-sky-200/90">
                {lang === 'ar' ? 'نظام إدارة التجزئة · يعمل بدون إنترنت' : 'Offline-First Retail OS'}
              </span>
              <button
                type="button"
                onClick={onToggleLang}
                className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
              >
                {lang === 'ar' ? 'EN' : 'عربي'}
              </button>
            </div>

            <div className="mt-7 flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-900/60 border border-sky-400/30 shrink-0 flex items-center justify-center">
                {!imgError ? (
                  <img
                    src="/src/assets/images/pulse_retail_emblem_1797168558117.jpg"
                    alt="Pulse Retail"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Store className="w-9 h-9 text-sky-300" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Pulse Retail</h1>
                <p className="text-sky-200 text-sm mt-0.5">
                  {lang === 'ar' ? 'البقالة الذكية' : 'Smart Grocery & Shop OS'}
                </p>
              </div>
            </div>

            <p className="mt-6 text-sm leading-relaxed text-slate-200">
              {lang === 'ar'
                ? 'ابدأ بمتجر نظيف تماماً بدون بيانات وهمية، أو استكشف جميع الميزات فوراً عبر الوضع التجريبي.'
                : 'Start with a clean zero-data store ready for your barcode inventory, or launch Demo Mode to test every module.'}
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-sky-100/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                <span>{lang === 'ar' ? 'ماسح باركود فائق السرعة + تتبع تواريخ الصلاحية' : 'High-speed barcode scanner & batch expiry'}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                <span>{lang === 'ar' ? 'تخزين محلي فوري IndexedDB + مزامنة سحابية Supabase' : 'Instant IndexedDB offline sync + Supabase RLS'}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                <span>{lang === 'ar' ? 'دفتر ديون العملاء + متجر واتساب المصغر' : 'Customer credit ledger + WhatsApp mini-storefront'}</span>
              </li>
            </ul>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onStartDemo();
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full min-h-[48px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-[#0F2557] font-bold text-sm px-4 py-3 flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {lang === 'ar' ? 'تجربة الوضع التجريبي (Demo Mode)' : 'Try Demo Mode'}
              </span>
            </button>
          </div>
        </div>

        {/* Clean Onboarding Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-3xl glass-card p-6 sm:p-8 flex flex-col justify-between"
        >
          <div>
            <h2 className="text-xl font-bold text-[#0F2557] dark:text-white">
              {lang === 'ar' ? 'إعداد متجرك الجديد' : 'Configure Your Store'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'ar'
                ? 'بياناتك محفوظة محلياً على جهازك وتعمل حتى بدون اتصال.'
                : 'Your store starts completely empty and runs offline-first.'}
            </p>

            <div className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {lang === 'ar' ? 'اسم المتجر أو البقالة *' : 'Store Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: بقالة الأمل الذكية' : 'e.g. Al-Amal Smart Market'}
                  className="w-full min-h-[46px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/90 dark:bg-slate-900 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63DC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {lang === 'ar' ? 'العملة' : 'Currency'}
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full min-h-[46px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/90 dark:bg-slate-900 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D63DC]"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {lang === 'ar' ? c.labelAr : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {lang === 'ar' ? 'رقم الواتساب (مع رمز الدولة)' : 'WhatsApp Number'}
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="213550123456"
                    className="w-full min-h-[46px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/90 dark:bg-slate-900 px-3.5 text-sm font-num focus:outline-none focus:ring-2 focus:ring-[#1D63DC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {lang === 'ar' ? 'هدف المبيعات اليومي' : 'Daily Sales Target'}
                  </label>
                  <input
                    type="number"
                    min="100"
                    value={dailyGoal}
                    onChange={(e) => setDailyGoal(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/90 dark:bg-slate-900 px-3.5 text-sm font-num focus:outline-none focus:ring-2 focus:ring-[#1D63DC]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {lang === 'ar' ? 'رمز قفل المالك (PIN)' : 'Owner Lock PIN'}
                  </label>
                  <input
                    type="password"
                    maxLength={6}
                    value={ownerPin}
                    onChange={(e) => setOwnerPin(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white/90 dark:bg-slate-900 px-3.5 text-sm font-num focus:outline-none focus:ring-2 focus:ring-[#1D63DC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {lang === 'ar' ? 'شعار المتجر (اختياري)' : 'Store Logo (Optional)'}
                </label>
                <div className="flex items-center gap-3">
                  <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-[#1D63DC]/40 bg-sky-50/70 dark:bg-slate-800/70 text-xs font-semibold text-[#1D63DC] dark:text-sky-300 cursor-pointer hover:bg-sky-50 transition">
                    <Upload className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'رفع صورة الشعار' : 'Upload Logo'}</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  {logoUrl && (
                    <img
                      src={logoUrl}
                      alt="Store logo preview"
                      className="w-11 h-11 rounded-xl object-cover border border-[#DBEAFE]"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end">
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1D63DC] hover:bg-[#1752BA] text-white font-bold text-sm px-6 py-3 shadow-md transition active:scale-[0.98] disabled:opacity-50"
            >
              <span>{lang === 'ar' ? 'إنشاء المتجر والبدء الآن' : 'Create Clean Store'}</span>
              {lang === 'ar' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
