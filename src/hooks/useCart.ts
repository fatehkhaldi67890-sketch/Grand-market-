import {useCallback, useMemo, useState} from 'react';
import type {Product, ProductBatch} from '../types/retail';

export interface CartLine {
  product: Product;
  quantity: number;
  unitPrice: number;
  batchId?: string;
  discountAmount: number;
  lineTotal: number;
  belowCost: boolean;
}

function computeLine(product: Product, quantity: number, batch?: ProductBatch): Omit<CartLine, 'product'> {
  const rescuedMultiplier = batch?.rescuedDiscount ? 1 - batch.rescuedDiscount / 100 : 1;
  const effectivePrice = Math.round(product.sellingPrice * rescuedMultiplier * 100) / 100;
  const gross = effectivePrice * quantity;

  let promoDiscount = 0;
  if (product.promoRule && product.promoRule.buyQty >= 1) {
    const groupSize = product.promoRule.buyQty + 1;
    const discountedUnits = Math.floor(quantity / groupSize);
    promoDiscount = discountedUnits * effectivePrice * (product.promoRule.discountPercent / 100);
  }

  const lineTotal = Math.max(0, Math.round((gross - promoDiscount) * 100) / 100);
  const belowCost = effectivePrice < product.costPrice;

  return {
    quantity,
    unitPrice: effectivePrice,
    batchId: batch?.id,
    discountAmount: Math.round(promoDiscount * 100) / 100,
    lineTotal,
    belowCost,
  };
}

export function useCart(batches: ProductBatch[]) {
  const [rawLines, setRawLines] = useState<{product: Product; quantity: number}[]>([]);
  const [manualDiscount, setManualDiscount] = useState(0);
  const [redeemPoints, setRedeemPoints] = useState(0);

  const earliestBatchByProduct = useMemo(() => {
    const map = new Map<string, ProductBatch>();
    const sorted = [...batches]
      .filter((b) => b.quantity > 0)
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    for (const b of sorted) {
      if (!map.has(b.productId)) map.set(b.productId, b);
    }
    return map;
  }, [batches]);

  const addItem = useCallback((product: Product, qty = 1) => {
    setRawLines((prev) => {
      const idx = prev.findIndex((l) => l.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          product,
          quantity: Math.round((next[idx].quantity + qty) * 1000) / 1000,
        };
        return next;
      }
      return [{product, quantity: qty}, ...prev];
    });
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setRawLines((prev) => {
      if (quantity <= 0) return prev.filter((l) => l.product.id !== productId);
      return prev.map((l) => (l.product.id === productId ? {...l, quantity: Math.round(quantity * 1000) / 1000} : l));
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setRawLines((prev) => prev.filter((l) => l.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setRawLines([]);
    setManualDiscount(0);
    setRedeemPoints(0);
  }, []);

  const lines: CartLine[] = useMemo(() => {
    return rawLines.map((l) => {
      const batch = earliestBatchByProduct.get(l.product.id);
      return {
        product: l.product,
        ...computeLine(l.product, l.quantity, batch),
      };
    });
  }, [rawLines, earliestBatchByProduct]);

  const totals = useMemo(() => {
    const subtotal = lines.reduce((acc, l) => acc + l.unitPrice * l.quantity, 0);
    const promoDiscounts = lines.reduce((acc, l) => acc + l.discountAmount, 0);
    const loyaltyDiscount = redeemPoints; // 1 point = 1 currency unit discount
    const discountTotal = Math.round((promoDiscounts + manualDiscount + loyaltyDiscount) * 100) / 100;
    const total = Math.max(0, Math.round((subtotal - discountTotal) * 100) / 100);
    const totalCost = Math.round(lines.reduce((acc, l) => acc + l.product.costPrice * l.quantity, 0) * 100) / 100;
    const hasBelowCost = lines.some((l) => l.belowCost) || (total > 0 && total < totalCost);

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      promoDiscounts: Math.round(promoDiscounts * 100) / 100,
      discountTotal,
      total,
      totalCost,
      hasBelowCost,
      itemCount: lines.reduce((acc, l) => acc + (l.product.unit === 'kg' ? 1 : l.quantity), 0),
    };
  }, [lines, manualDiscount, redeemPoints]);

  return {
    lines,
    totals,
    manualDiscount,
    setManualDiscount,
    redeemPoints,
    setRedeemPoints,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };
}
