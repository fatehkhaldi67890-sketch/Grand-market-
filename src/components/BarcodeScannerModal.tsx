import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Camera, Flashlight, Keyboard, Repeat, X} from 'lucide-react';
import {
  createScanDebouncer,
  hasNativeBarcodeDetector,
  playScanBeep,
  SUPPORTED_BARCODE_FORMATS,
  triggerScanHaptic,
  type BarcodeDetectorInterface,
} from '../lib/barcode';
import type {AppLang} from '../types/retail';

interface BarcodeScannerModalProps {
  open: boolean;
  lang: AppLang;
  continuous?: boolean;
  onToggleContinuous?: () => void;
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  lang,
  continuous = true,
  onToggleContinuous,
  onDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const html5ScannerRef = useRef<{stop: () => Promise<void>; clear: () => void} | null>(null);
  const debouncerRef = useRef(createScanDebouncer(1500));

  const [engine, setEngine] = useState<'native' | 'zxing' | 'manual'>('native');
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  const handleScanSuccess = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code || !debouncerRef.current.shouldAccept(code)) return;
      playScanBeep(true);
      triggerScanHaptic();
      setLastScanned(code);
      onDetected(code);
      if (!continuous) {
        onClose();
      }
    },
    [continuous, onClose, onDetected]
  );

  const stopAll = useCallback(async () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (html5ScannerRef.current) {
      try {
        await html5ScannerRef.current.stop();
        html5ScannerRef.current.clear();
      } catch {
        // Ignore stop errors
      }
      html5ScannerRef.current = null;
    }
    setTorchOn(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopAll();
      return;
    }

    let cancelled = false;
    debouncerRef.current.reset();
    setErrorMsg(null);
    setLastScanned(null);

    async function startScanner() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg(
          lang === 'ar'
            ? 'الكاميرا غير مدعومة في هذا المتصفح. استخدم الإدخال اليدوي أو قارئ USB.'
            : 'Camera not supported in this browser. Use manual entry or USB scanner.'
        );
        setEngine('manual');
        return;
      }

      if (hasNativeBarcodeDetector()) {
        try {
          setEngine('native');
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: {ideal: 'environment'},
              width: {ideal: 1280},
              height: {ideal: 720},
            },
            audio: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          const track = stream.getVideoTracks()[0];
          const caps = track.getCapabilities ? (track.getCapabilities() as {torch?: boolean; focusMode?: string[]}) : {};
          setTorchSupported(Boolean(caps.torch));

          if (caps.focusMode && caps.focusMode.includes('continuous')) {
            track.applyConstraints({advanced: [{focusMode: 'continuous'} as MediaTrackConstraintSet]}).catch(() => {});
          }

          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play();
          }

          const BarcodeDetectorCtor = (
            window as unknown as {
              BarcodeDetector: new (opts?: {formats?: readonly string[]}) => BarcodeDetectorInterface;
            }
          ).BarcodeDetector;
          const detector = new BarcodeDetectorCtor({formats: [...SUPPORTED_BARCODE_FORMATS]});

          const loop = async () => {
            if (cancelled || !videoRef.current) return;
            if (videoRef.current.readyState >= 2) {
              try {
                const barcodes = await detector.detect(videoRef.current);
                if (barcodes.length > 0 && barcodes[0].rawValue) {
                  handleScanSuccess(barcodes[0].rawValue);
                }
              } catch {
                // Frame detect error ignored
              }
            }
            rafRef.current = requestAnimationFrame(loop);
          };
          rafRef.current = requestAnimationFrame(loop);
          return;
        } catch (err) {
          const msg = err instanceof Error ? err.name : '';
          if (msg === 'NotAllowedError' || msg === 'PermissionDeniedError') {
            setErrorMsg(
              lang === 'ar'
                ? 'تم رفض إذن الكاميرا. يرجى السماح بالوصول للكاميرا من إعدادات المتصفح أو إدخال الباركود يدوياً.'
                : 'Camera permission denied. Enable camera access or enter barcode manually.'
            );
            setEngine('manual');
            return;
          }
          // Fall through to html5-qrcode
        }
      }

      // Fallback engine: html5-qrcode
      try {
        setEngine('zxing');
        const {Html5Qrcode} = await import('html5-qrcode');
        if (cancelled) return;
        const scanner = new Html5Qrcode('pulse-html5-qr-region');
        html5ScannerRef.current = scanner;
        await scanner.start(
          {facingMode: 'environment'},
          {fps: 12, qrbox: {width: 260, height: 150}},
          (decodedText) => {
            handleScanSuccess(decodedText);
          },
          () => {}
        );
      } catch {
        setErrorMsg(
          lang === 'ar'
            ? 'تعذر تشغيل الكاميرا الخلفية. يمكنك كتابة الباركود يدوياً أو استخدام ماسح USB/بلوتوث.'
            : 'Unable to access rear camera. Enter barcode manually or use USB/Bluetooth scanner.'
        );
        setEngine('manual');
      }
    }

    startScanner();

    return () => {
      cancelled = true;
      stopAll();
    };
  }, [open, handleScanSuccess, lang, stopAll]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({advanced: [{torch: next} as MediaTrackConstraintSet]});
      setTorchOn(next);
    } catch {
      // Torch unavailable
    }
  };

  const handleTapToFocus = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({advanced: [{focusMode: 'single-shot'} as MediaTrackConstraintSet]});
      setTimeout(() => {
        track.applyConstraints({advanced: [{focusMode: 'continuous'} as MediaTrackConstraintSet]}).catch(() => {});
      }, 600);
    } catch {
      // Ignore unsupported focus constraints
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-6">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 text-white border border-sky-400/25 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-sm font-bold">
                {lang === 'ar' ? 'ماسح الباركود الذكي' : 'Smart Barcode Scanner'}
              </h3>
              <p className="text-[11px] text-slate-400">
                EAN-13 · UPC · Code-128 · QR
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {torchSupported && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition ${
                  torchOn ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
                }`}
                aria-label="Toggle Flashlight"
              >
                <Flashlight className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Camera Viewport */}
        <div
          className="relative bg-black aspect-[4/3] w-full overflow-hidden flex items-center justify-center cursor-pointer"
          onClick={handleTapToFocus}
        >
          {engine === 'native' && (
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          )}
          {engine === 'zxing' && (
            <div id="pulse-html5-qr-region" className="w-full h-full" />
          )}

          {engine !== 'manual' && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="w-64 h-40 rounded-2xl border-2 border-sky-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] relative">
                <div className="absolute inset-x-3 top-1/2 h-0.5 bg-sky-400/80 shadow-[0_0_12px_#38BDF8]" />
              </div>
              <span className="mt-3 text-xs text-sky-200 bg-slate-950/70 px-3 py-1 rounded-lg">
                {lang === 'ar' ? 'اضغط على الشاشة للتركيز التلقائي' : 'Tap frame to autofocus'}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-6 text-center max-w-sm">
              <p className="text-sm text-amber-300 leading-relaxed">{errorMsg}</p>
            </div>
          )}
        </div>

        {/* Controls & Manual Entry */}
        <div className="p-4 sm:p-5 space-y-3 bg-slate-900">
          {lastScanned && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-2 text-xs text-emerald-200 flex items-center justify-between">
              <span>{lang === 'ar' ? 'تم مسح الرمز:' : 'Scanned:'}</span>
              <span className="font-num font-bold">{lastScanned}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {onToggleContinuous && (
              <button
                type="button"
                onClick={onToggleContinuous}
                className={`min-h-[44px] flex-1 rounded-xl px-3 text-xs font-semibold flex items-center justify-center gap-2 border transition ${
                  continuous
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
              >
                <Repeat className="w-4 h-4" />
                <span>
                  {continuous
                    ? lang === 'ar'
                      ? 'المسح المستمر: مفعّل'
                      : 'Continuous Scan: ON'
                    : lang === 'ar'
                    ? 'مسح مفرد'
                    : 'Single Scan'}
                </span>
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualCode.trim()) return;
              handleScanSuccess(manualCode.trim());
              setManualCode('');
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Keyboard className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                data-barcode-input="true"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder={lang === 'ar' ? 'إدخال يدوي أو قارئ USB/بلوتوث...' : 'Manual barcode or USB scanner...'}
                className="w-full min-h-[44px] rounded-xl bg-slate-800 border border-slate-700 ps-9 pe-3 text-sm font-num text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#1D63DC] hover:bg-[#1752BA] text-xs font-bold text-white transition"
            >
              {lang === 'ar' ? 'تأكيد' : 'Add'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
