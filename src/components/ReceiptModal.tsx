import React, {useState} from 'react';
import {Bluetooth, Download, Printer, Send, X} from 'lucide-react';
import {formatMoney} from '../lib/i18n';
import type {AppLang, CurrencyCode, Sale, StoreConfig} from '../types/retail';

interface ReceiptModalProps {
  sale: Sale | null;
  store: StoreConfig;
  lang: AppLang;
  onClose: () => void;
}

function buildEscPosBytes(sale: Sale, store: StoreConfig): Uint8Array {
  const lines = [
    store.name,
    `Receipt: ${sale.receiptNo}`,
    new Date(sale.createdAt).toLocaleString(),
    '--------------------------------',
    ...sale.items.map((it) => `${it.name} x${it.quantity} = ${it.total} ${store.currency}`),
    '--------------------------------',
    `TOTAL: ${sale.total} ${store.currency}`,
    `Paid: ${sale.cashReceived} | Change: ${sale.changeDue}`,
    '\n\n\n',
  ];
  const text = lines.join('\n');
  const encoder = new TextEncoder();
  const init = new Uint8Array([0x1b, 0x40]);
  const body = encoder.encode(text);
  const cut = new Uint8Array([0x1d, 0x56, 0x00]);
  const out = new Uint8Array(init.length + body.length + cut.length);
  out.set(init, 0);
  out.set(body, init.length);
  out.set(cut, init.length + body.length);
  return out;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({sale, store, lang, onClose}) => {
  const [btStatus, setBtStatus] = useState<string | null>(null);

  if (!sale) return null;

  const currency: CurrencyCode = store.currency;

  const whatsappText = [
    `*${store.name}*`,
    `${lang === 'ar' ? 'فاتورة رقم' : 'Receipt'}: ${sale.receiptNo}`,
    ...sale.items.map((it) => `• ${it.name} (${it.quantity}) = ${formatMoney(it.total, currency, lang)}`),
    `------------------`,
    `*${lang === 'ar' ? 'الإجمالي' : 'Total'}: ${formatMoney(sale.total, currency, lang)}*`,
    lang === 'ar' ? 'شكراً لتسوقكم معنا!' : 'Thank you for shopping with us!',
  ].join('\n');

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 240 + sale.items.length * 36;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0F2557';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(store.name, 24, 42);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#475569';
    ctx.fillText(`${sale.receiptNo} · ${new Date(sale.createdAt).toLocaleString()}`, 24, 68);

    ctx.strokeStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(24, 86);
    ctx.lineTo(456, 86);
    ctx.stroke();

    let y = 118;
    ctx.fillStyle = '#0F172A';
    ctx.font = '15px sans-serif';
    for (const it of sale.items) {
      ctx.fillText(`${it.name} × ${it.quantity}`, 24, y);
      ctx.fillText(formatMoney(it.total, currency, lang), 330, y);
      y += 32;
    }

    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(456, y);
    ctx.stroke();
    y += 34;

    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#1D63DC';
    ctx.fillText(`${lang === 'ar' ? 'الإجمالي' : 'TOTAL'}: ${formatMoney(sale.total, currency, lang)}`, 24, y);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `receipt-${sale.receiptNo}.png`;
    a.click();
  };

  const handleBluetoothPrint = async () => {
    const nav = navigator as unknown as {
      bluetooth?: {
        requestDevice: (opts: {acceptAllDevices: boolean; optionalServices: string[]}) => Promise<{
          gatt?: {
            connect: () => Promise<{
              getPrimaryServices: () => Promise<Array<{getCharacteristics: () => Promise<Array<{properties: {write?: boolean; writeWithoutResponse?: boolean}; writeValue: (v: BufferSource) => Promise<void>}>>}>>;
            }>;
          };
        }>;
      };
    };
    if (!nav.bluetooth) {
      setBtStatus(
        lang === 'ar'
          ? 'المتصفح لا يدعم Web Bluetooth. استخدم الطباعة PDF أو صورة واتساب.'
          : 'Web Bluetooth unavailable in this browser. Use Print PDF or PNG.'
      );
      return;
    }

    try {
      setBtStatus(lang === 'ar' ? 'جاري البحث عن طابعة حرارية...' : 'Searching Bluetooth printer...');
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb'],
      });
      const server = await device.gatt?.connect();
      if (!server) throw new Error('No GATT');
      const services = await server.getPrimaryServices();
      const bytes = buildEscPosBytes(sale, store);
      for (const svc of services) {
        const chars = await svc.getCharacteristics();
        const writable = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
        if (writable) {
          await writable.writeValue(bytes as unknown as BufferSource);
          setBtStatus(lang === 'ar' ? 'تمت الطباعة الحرارية بنجاح!' : 'Printed via ESC/POS!');
          return;
        }
      }
      setBtStatus(lang === 'ar' ? 'لم يتم العثور على منفذ كتابة ESC/POS.' : 'No writable ESC/POS characteristic found.');
    } catch {
      setBtStatus(lang === 'ar' ? 'تم إلغاء الاتصال بالطابعة.' : 'Bluetooth printing cancelled.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl glass-card p-5 sm:p-6 text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-[#0F2557] dark:text-white">{store.name}</h3>
            <p className="text-xs font-num text-slate-500">
              {sale.receiptNo} · {new Date(sale.createdAt).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2 max-h-60 overflow-y-auto text-sm">
          {sale.items.map((it) => (
            <div key={it.productId} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
              <div>
                <p className="font-medium">{it.name}</p>
                <p className="text-xs font-num text-slate-500">
                  {it.quantity} × {formatMoney(it.unitPrice, currency, lang)}
                </p>
              </div>
              <span className="font-num font-bold">{formatMoney(it.total, currency, lang)}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1.5 text-sm">
          {sale.discountTotal > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400 text-xs">
              <span>{lang === 'ar' ? 'الخصومات والعروض' : 'Discounts'}</span>
              <span className="font-num">-{formatMoney(sale.discountTotal, currency, lang)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-[#0F2557] dark:text-white">
            <span>{lang === 'ar' ? 'الإجمالي' : 'Total'}</span>
            <span className="font-num">{formatMoney(sale.total, currency, lang)}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>{lang === 'ar' ? 'المدفوع / الباقي' : 'Paid / Change'}</span>
            <span className="font-num">
              {formatMoney(sale.cashReceived, currency, lang)} / {formatMoney(sale.changeDue, currency, lang)}
            </span>
          </div>
        </div>

        {btStatus && (
          <p className="mt-3 text-xs text-[#1D63DC] dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 rounded-xl px-3 py-2">
            {btStatus}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            <span>{lang === 'ar' ? 'واتساب' : 'WhatsApp'}</span>
          </a>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="min-h-[44px] rounded-xl bg-[#1D63DC] hover:bg-[#1752BA] text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'ar' ? 'حفظ صورة PNG' : 'Save PNG'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Printer className="w-4 h-4" />
            <span>{lang === 'ar' ? 'طباعة PDF' : 'Print PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleBluetoothPrint}
            className="min-h-[44px] rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Bluetooth className="w-4 h-4" />
            <span>{lang === 'ar' ? 'طابعة حرارية' : 'ESC/POS'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
