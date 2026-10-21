import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { inStock, priceFor } from './format';
import type { Category, Product } from './types';

export interface CartLine {
  key: string;
  productId: string;
  option: string | null;
  optionLabel: string | null;
  quantity: number;
  name: string;
  price: number;
  image: string | null;
  category: Category;
  /** Stock known at last refresh; 0 means no longer purchasable. */
  maxQty: number;
}

interface CartState {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (product: Product, option: string | null, quantity: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Re-sync names, prices and stock from fresh product rows. */
  sync: (products: Product[]) => void;
}

const STORAGE_KEY = 'duo_cart_v1';
const MAX_PER_LINE = 50;

function readStorage(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((l) => l && typeof l.productId === 'string') : [];
  } catch {
    return [];
  }
}

const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(readStorage);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* storage unavailable: cart still works for this visit */
    }
  }, [lines]);

  // Keep several open tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setLines(readStorage());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((product: Product, option: string | null, quantity: number) => {
    const opt = product.options.find((o) => o.value === option) ?? null;
    const key = `${product.id}|${option ?? ''}`;
    const max = Math.min(product.stock, MAX_PER_LINE);
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(l.quantity + quantity, max), maxQty: max } : l));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          option,
          optionLabel: option ? product.option_label : null,
          quantity: Math.min(quantity, max),
          name: product.name,
          price: priceFor(product, opt),
          image: product.images[0] ?? null,
          category: product.category,
          maxQty: max,
        },
      ];
    });
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, Math.min(quantity, l.maxQty || 1)) } : l)),
    );
  }, []);

  const remove = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);

  const sync = useCallback((products: Product[]) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    setLines((prev) =>
      prev.map((l) => {
        const p = byId.get(l.productId);
        if (!p || !p.is_visible) return { ...l, maxQty: 0 };
        const opt = p.options.find((o) => o.value === l.option) ?? null;
        const optionGone = p.options.length > 0 && !opt;
        const max = inStock(p) && !optionGone ? Math.min(p.stock, MAX_PER_LINE) : 0;
        return {
          ...l,
          name: p.name,
          price: priceFor(p, opt),
          image: p.images[0] ?? null,
          optionLabel: l.option ? p.option_label : null,
          maxQty: max,
          quantity: max > 0 ? Math.min(l.quantity, max) : l.quantity,
        };
      }),
    );
  }, []);

  const value = useMemo<CartState>(() => {
    const count = lines.reduce((n, l) => n + l.quantity, 0);
    const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
    return { lines, count, subtotal, add, setQuantity, remove, clear, sync };
  }, [lines, add, setQuantity, remove, clear, sync]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart outside CartProvider');
  return ctx;
}
