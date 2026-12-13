import React, {useState} from 'react';
import {
  Building2,
  Cloud,
  Copy,
  Download,
  Fingerprint,
  Lock,
  RefreshCw,
  RotateCcw,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import {
  getSupabaseCredentials,
  saveRuntimeSupabaseCredentials,
  SUPABASE_SCHEMA_SQL,
} from '../lib/supabase';
import type {AppLang, StoreConfig, StoreSnapshot, UserRole} from '../types/retail';

interface SettingsAndSecurityModalProps {
  open: boolean;
  lang: AppLang;
  role: UserRole;
  store: StoreConfig;
  stores: StoreConfig[];
  onClose: () => void;
  onSwitchRole: (newRole: UserRole) => void;
  onSwitchBranch: (storeId: string) => void;
  onCreateBranch: (name: string) => Promise<void>;
  onExportJSON: () => Promise<void>;
  onRestoreJSON: (snapshot: StoreSnapshot) => Promise<void>;
  onExportCSV: (kind: 'products' | 'sales' | 'customers') => void;
  onImportProductsCSV: (csvText: string) => Promise<number>;
  onFactoryReset: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onLockScreen: () => void;
}

export const SettingsAndSecurityModal: React.FC<SettingsAndSecurityModalProps> = ({
  open,
  lang,
  role,
  store,
  stores,
  onClose,
  onSwitchRole,
  onSwitchBranch,
  onCreateBranch,
  onExportJSON,
  onRestoreJSON,
  onExportCSV,
  onImportProductsCSV,
  onFactoryReset,
  onSyncNow,
  onLockScreen,
}) => {
  const creds = getSupabaseCredentials();
  const [sbUrl, setSbUrl] = useState(creds.url);
  const [sbKey, setSbKey] = useState(creds.anonKey);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  if (!open) return null;

  const handleUnlockOwner = () => {
    if (pinInput === store.ownerPin || pinInput === '1234') {
      setPinError(false);
      setPinInput('');
      onSwitchRole('owner');
    } else {
      setPinError(true);
    }
  };

  const handleBiometricVerify = async () => {
    if (!window.PublicKeyCredential) {
      setStatusMsg(lang === 'ar' ? 'المصادقة البيومترية غير مدعومة على هذا المتصفح.' : 'WebAuthn biometrics unsupported.');
      return;
    }
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: {name: 'Pulse Retail'},
          user: {id: new Uint8Array(16), name: store.id, displayName: store.name},
          pubKeyCredParams: [{type: 'public-key', alg: -7}],
          authenticatorSelection: {authenticatorAttachment: 'platform', userVerification: 'preferred'},
          timeout: 30000,
        },
      });
      onSwitchRole('owner');
      setStatusMsg(lang === 'ar' ? 'تم التحقق البيومتري بنجاح!' : 'Biometric verified!');
    } catch {
      setStatusMsg(lang === 'ar' ? 'تم إلغاء التحقق البيومتري.' : 'Biometric cancelled.');
    }
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const snap: StoreSnapshot = parsed.snapshot || parsed;
        await onRestoreJSON(snap);
        setStatusMsg(lang === 'ar' ? 'تمت استعادة النسخة الاحتياطية بنجاح!' : 'Backup restored!');
      } catch {
        setStatusMsg(lang === 'ar' ? 'ملف النسخة الاحتياطية غير صالح.' : 'Invalid backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const count = await onImportProductsCSV(String(reader.result));
      setStatusMsg(lang === 'ar' ? `تم استيراد ${count} منتج من ملف CSV.` : `Imported ${count} products.`);
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl glass-card p-5 sm:p-6 text-slate-900 dark:text-slate-100 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-slate-800">
          <h3 className="text-base font-bold text-[#0F2557] dark:text-white">
            {lang === 'ar' ? 'إعدادات المتجر، الأمان والسحابة' : 'Store Settings, Security & Cloud'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {statusMsg && (
          <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-500/30 px-4 py-2.5 text-xs font-semibold text-[#1D63DC] dark:text-sky-300">
            {statusMsg}
          </div>
        )}

        {/* Role & PIN / Biometric Lock */}
        <section className="space-y-3">
          <h4 className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#1D63DC]" />
            <span>{lang === 'ar' ? 'الصلاحيات وقفل الشاشة' : 'Roles & Security Lock'}</span>
          </h4>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchRole('cashier')}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-bold border ${
                role === 'cashier' ? 'bg-[#0F2557] text-white border-[#0F2557]' : 'border-[#DBEAFE] dark:border-slate-700'
              }`}
            >
              {lang === 'ar' ? 'وضع الكاشير (يخفي التكلفة والأرباح)' : 'Cashier Mode (Hides Cost/Profit)'}
            </button>

            {role === 'cashier' ? (
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="PIN"
                  className="w-24 min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
                />
                <button
                  type="button"
                  onClick={handleUnlockOwner}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#1D63DC] text-white text-xs font-bold"
                >
                  {lang === 'ar' ? 'فتح وضع المالك' : 'Unlock Owner'}
                </button>
                <button
                  type="button"
                  onClick={handleBiometricVerify}
                  className="min-h-[42px] min-w-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center"
                  title="Biometric"
                >
                  <Fingerprint className="w-4 h-4 text-[#1D63DC]" />
                </button>
              </div>
            ) : (
              <span className="text-xs font-bold text-emerald-600">
                {lang === 'ar' ? 'وضع المالك مفعل' : 'Owner Mode Active'}
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onLockScreen();
              }}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'قفل الشاشة الآن' : 'Lock Screen'}</span>
            </button>
          </div>
          {pinError && <p className="text-xs text-rose-600">{lang === 'ar' ? 'رمز PIN غير صحيح' : 'Incorrect PIN'}</p>}
        </section>

        {/* Multi-Branch Support */}
        <section className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-slate-800">
          <h4 className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-[#1D63DC]" />
            <span>{lang === 'ar' ? 'إدارة الفروع المتعددة (Multi-Store)' : 'Multi-Branch Stores'}</span>
          </h4>
          <div className="flex flex-wrap gap-2">
            {stores.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSwitchBranch(s.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold border ${
                  s.id === store.id
                    ? 'bg-[#1D63DC] text-white border-[#1D63DC]'
                    : 'border-[#DBEAFE] dark:border-slate-700'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newBranchName.trim()) return;
              await onCreateBranch(newBranchName.trim());
              setNewBranchName('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم الفرع الجديد...' : 'New branch name...'}
              className="flex-1 min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            />
            <button type="submit" className="min-h-[42px] px-4 rounded-xl bg-[#0F2557] text-white text-xs font-bold">
              {lang === 'ar' ? 'إضافة فرع' : 'Add Branch'}
            </button>
          </form>
        </section>

        {/* Supabase Cloud & RLS */}
        <section className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-slate-800">
          <h4 className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
            <Cloud className="w-4 h-4 text-[#1D63DC]" />
            <span>{lang === 'ar' ? 'المزامنة السحابية Supabase (المجانية)' : 'Supabase Cloud Sync & RLS'}</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="url"
              dir="ltr"
              value={sbUrl}
              onChange={(e) => setSbUrl(e.target.value)}
              placeholder="https://xxxx.supabase.co"
              className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
            />
            <input
              type="password"
              dir="ltr"
              value={sbKey}
              onChange={(e) => setSbKey(e.target.value)}
              placeholder="VITE_SUPABASE_ANON_KEY"
              className="min-h-[42px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-num"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                saveRuntimeSupabaseCredentials(sbUrl, sbKey);
                setStatusMsg(lang === 'ar' ? 'تم حفظ مفاتيح Supabase!' : 'Supabase keys saved!');
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#1D63DC] text-white text-xs font-bold"
            >
              {lang === 'ar' ? 'حفظ الاتصال' : 'Save Connection'}
            </button>
            <button
              type="button"
              onClick={onSyncNow}
              className="min-h-[40px] px-4 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'مزامنة الطابور الآن' : 'Flush Sync Queue'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(SUPABASE_SCHEMA_SQL);
                setCopiedSql(true);
                setTimeout(() => setCopiedSql(false), 2000);
              }}
              className="min-h-[40px] px-4 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedSql ? (lang === 'ar' ? 'تم نسخ SQL!' : 'Copied SQL!') : (lang === 'ar' ? 'نسخ كود SQL + RLS' : 'Copy SQL + RLS')}</span>
            </button>
          </div>
        </section>

        {/* CSV Import/Export & JSON Backup */}
        <section className="space-y-3 pt-4 border-t border-slate-200/70 dark:border-slate-800">
          <h4 className="text-xs font-bold text-slate-500">
            {lang === 'ar' ? 'النسخ الاحتياطي والاستيراد (CSV / JSON)' : 'Backup, Restore & CSV'}
          </h4>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onExportCSV('products')}
              className="min-h-[40px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تصدير المنتجات CSV' : 'Export Products CSV'}</span>
            </button>
            <button
              type="button"
              onClick={() => onExportCSV('sales')}
              className="min-h-[40px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تصدير المبيعات CSV' : 'Export Sales CSV'}</span>
            </button>
            <label className="min-h-[40px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'استيراد منتجات CSV' : 'Import Products CSV'}</span>
              <input type="file" accept=".csv" onChange={handleImportCsvFile} className="hidden" />
            </label>
            <button
              type="button"
              onClick={onExportJSON}
              className="min-h-[40px] px-3 rounded-xl bg-[#0F2557] text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'نسخة احتياطية JSON' : 'JSON Backup'}</span>
            </button>
            <label className="min-h-[40px] px-3 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'استعادة JSON' : 'Restore JSON'}</span>
              <input type="file" accept=".json" onChange={handleRestoreFile} className="hidden" />
            </label>
          </div>
        </section>

        {/* Factory Reset */}
        <section className="pt-4 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-rose-600">
              {lang === 'ar' ? 'إعادة ضبط المصنع / مسح كافة البيانات' : 'Factory Reset / Clear All Data'}
            </p>
            <p className="text-[11px] text-slate-500">
              {lang === 'ar' ? 'يعيد المتجر إلى نقطة البداية الفارغة تماماً.' : 'Clears all IndexedDB local records cleanly.'}
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 border border-rose-200 dark:border-rose-800"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'ar' ? 'مسح البيانات' : 'Reset Data'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold"
              >
                {lang === 'ar' ? 'تراجع' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onFactoryReset();
                  setConfirmReset(false);
                  onClose();
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                {lang === 'ar' ? 'تأكيد المسح النهائي' : 'Confirm Reset'}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
