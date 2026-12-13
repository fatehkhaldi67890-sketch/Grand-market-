import {useEffect} from 'react';

export const SUPPORTED_BARCODE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'qr_code',
] as const;

export function playScanBeep(success = true): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(success ? 1480 : 420, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (success ? 0.09 : 0.16));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.09 : 0.16));
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 250);
  } catch {
    // Ignore audio context restrictions
  }
}

export function triggerScanHaptic(): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(35);
    }
  } catch {
    // Ignore haptic errors
  }
}

export interface BarcodeDetectorInterface {
  detect: (source: HTMLVideoElement | ImageBitmap | HTMLCanvasElement) => Promise<Array<{rawValue: string; format?: string}>>;
}

export function hasNativeBarcodeDetector(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window;
}

export async function lookupOpenFoodFacts(barcode: string): Promise<{name?: string; category?: string} | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const clean = barcode.trim();
  if (!/^\d{8,14}$/.test(clean)) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=product_name,product_name_ar,product_name_fr,categories_tags`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: number;
      product?: {product_name_ar?: string; product_name_fr?: string; product_name?: string; categories_tags?: string[]};
    };
    if (data.status !== 1 || !data.product) return null;
    const name = data.product.product_name_ar || data.product.product_name || data.product.product_name_fr;
    const rawCat = data.product.categories_tags?.[0]?.replace(/^en:|^fr:|^ar:/, '').replace(/-/g, ' ');
    return name ? {name, category: rawCat} : null;
  } catch {
    return null;
  }
}

export function createScanDebouncer(debounceMs = 1500) {
  let lastCode = '';
  let lastAt = 0;

  return {
    shouldAccept(code: string): boolean {
      const now = Date.now();
      if (code === lastCode && now - lastAt < debounceMs) {
        return false;
      }
      lastCode = code;
      lastAt = now;
      return true;
    },
    reset() {
      lastCode = '';
      lastAt = 0;
    },
  };
}

/**
 * Listens for USB/Bluetooth HID keyboard-wedge barcode scanners.
 * Hardware scanners emit rapid characters (< 55ms apart) ending with Enter.
 */
export function useHardwareBarcodeScanner(onScan: (barcode: string) => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    let buffer = '';
    let lastKeyTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      const isInput =
        active &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT') &&
        !active.getAttribute('data-barcode-input');
      if (isInput) return;

      const now = Date.now();
      if (now - lastKeyTime > 80) {
        buffer = '';
      }
      lastKeyTime = now;

      if (e.key === 'Enter') {
        if (buffer.length >= 4) {
          const code = buffer.trim();
          buffer = '';
          playScanBeep(true);
          triggerScanHaptic();
          onScan(code);
        } else {
          buffer = '';
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onScan, enabled]);
}
