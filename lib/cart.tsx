"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { CartItem } from "@/lib/types";

const STORAGE_KEY = "pixelmart-cart-v1";
const MAX_QUANTITY = 99;

const EMPTY_ITEMS: CartItem[] = [];

let cachedItems: CartItem[] | null = null;
const listeners = new Set<() => void>();

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return EMPTY_ITEMS;
  const items: CartItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Partial<CartItem>;
    if (typeof candidate.productId !== "string" || !candidate.productId) continue;
    if (typeof candidate.name !== "string" || !candidate.name) continue;
    if (typeof candidate.price !== "number" || !Number.isFinite(candidate.price)) continue;
    const quantity =
      typeof candidate.quantity === "number" && Number.isFinite(candidate.quantity)
        ? Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(candidate.quantity)))
        : 1;
    items.push({
      productId: candidate.productId,
      name: candidate.name,
      image: typeof candidate.image === "string" ? candidate.image : null,
      price: candidate.price,
      discountPrice:
        typeof candidate.discountPrice === "number" && Number.isFinite(candidate.discountPrice)
          ? candidate.discountPrice
          : null,
      fileType: typeof candidate.fileType === "string" ? candidate.fileType : "",
      quantity,
    });
  }
  return items.length ? items : EMPTY_ITEMS;
}

function readStoredItems(): CartItem[] {
  if (cachedItems) return cachedItems;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cachedItems = raw ? sanitize(JSON.parse(raw) as unknown) : EMPTY_ITEMS;
  } catch {
    cachedItems = EMPTY_ITEMS;
  }
  return cachedItems;
}

function writeItems(next: CartItem[]): void {
  cachedItems = next.length ? next : EMPTY_ITEMS;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedItems));
  } catch {
    // Storage full/blocked: cart still works in memory for this session.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): CartItem[] {
  return readStoredItems();
}

function getServerSnapshot(): CartItem[] {
  return EMPTY_ITEMS;
}

/** False during SSR/hydration, true once mounted on the client. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

/** Snapshot fields needed to add a product to the cart (quantity is added by the store). */
export type CartAddItem = Omit<CartItem, "quantity">;

/** Effective display unit price: a valid discountPrice (< price) wins, else price. */
export function effectiveCartPrice(item: CartItem): number {
  return item.discountPrice !== null && item.discountPrice >= 0 && item.discountPrice < item.price
    ? item.discountPrice
    : item.price;
}

export interface CartTotals {
  subtotal: number;
  discount: number;
  total: number;
  count: number;
}

/** Client-side display totals in integer cents (server revalidates at checkout, S13). */
export function cartTotals(items: CartItem[]): CartTotals {
  let subtotalCents = 0;
  let totalCents = 0;
  let count = 0;
  for (const item of items) {
    subtotalCents += Math.round(item.price * 100) * item.quantity;
    totalCents += Math.round(effectiveCartPrice(item) * 100) * item.quantity;
    count += item.quantity;
  }
  return {
    subtotal: subtotalCents / 100,
    discount: (subtotalCents - totalCents) / 100,
    total: totalCents / 100,
    count,
  };
}

const moneyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(value: number): string {
  return moneyFormatter.format(value);
}

interface CartContextValue {
  items: CartItem[];
  hydrated: boolean;
  count: number;
  subtotal: number;
  discount: number;
  total: number;
  addItem: (item: CartAddItem, quantity?: number) => void;
  removeItem: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

/**
 * Cart store (C14): module-level external store backed by localStorage,
 * exposed through React context. Guests can use it; adding the same
 * product again dedupes by incrementing quantity (capped at 99).
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useHydrated();

  const addItem = useCallback((item: CartAddItem, quantity = 1) => {
    const current = readStoredItems();
    const existing = current.find((entry) => entry.productId === item.productId);
    const next = existing
      ? current.map((entry) =>
          entry.productId === item.productId
            ? { ...entry, quantity: Math.min(MAX_QUANTITY, entry.quantity + quantity) }
            : entry,
        )
      : [...current, { ...item, quantity: Math.min(MAX_QUANTITY, Math.max(1, quantity)) }];
    writeItems(next);
  }, []);

  const removeItem = useCallback((productId: string) => {
    writeItems(readStoredItems().filter((entry) => entry.productId !== productId));
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      writeItems(readStoredItems().filter((entry) => entry.productId !== productId));
      return;
    }
    writeItems(
      readStoredItems().map((entry) =>
        entry.productId === productId
          ? { ...entry, quantity: Math.min(MAX_QUANTITY, Math.trunc(quantity)) }
          : entry,
      ),
    );
  }, []);

  const clearCart = useCallback(() => {
    writeItems(EMPTY_ITEMS);
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const totals = cartTotals(items);
    return {
      items,
      hydrated,
      count: totals.count,
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.total,
      addItem,
      removeItem,
      setQuantity,
      clearCart,
    };
  }, [items, hydrated, addItem, removeItem, setQuantity, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
