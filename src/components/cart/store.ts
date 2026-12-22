"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  CART_STORAGE_KEY,
  cartIds,
  cartLines,
  parseCart,
  serializeCart,
  type Cart,
  type CartLine,
  type DeliveryRates,
} from "@/lib/cart";
import type { CatalogProduct } from "@/lib/catalog";

// The cart lives in localStorage so it survives reloads and is shared between
// tabs. It is display state only; the server never trusts it.

const listeners = new Set<() => void>();

function readStorage(): string {
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY) ?? "";
  } catch {
    // Storage can be blocked (private mode, strict settings); act as empty.
    return "";
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CART_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The cart, live. Empty during server rendering and until hydration. */
export function useCart(): Cart {
  const raw = useSyncExternalStore(subscribe, readStorage, () => "");
  return useMemo(() => parseCart(raw), [raw]);
}

export function updateCart(change: (cart: Cart) => Cart): void {
  const next = change(parseCart(readStorage()));
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, serializeCart(next));
  } catch {
    return;
  }
  for (const listener of listeners) listener();
}

// ---- cart panel open state ----

let panelOpen = false;
const panelListeners = new Set<() => void>();

export function setCartOpen(open: boolean): void {
  if (panelOpen === open) return;
  panelOpen = open;
  for (const listener of panelListeners) listener();
}

export function useCartOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      panelListeners.add(listener);
      return () => panelListeners.delete(listener);
    },
    () => panelOpen,
    () => false,
  );
}

// ---- fresh product data for what is in the cart ----

type CartData = { products: CatalogProduct[]; delivery: DeliveryRates };

export type CartView = {
  lines: CartLine[];
  delivery: DeliveryRates | null;
  /** True until product data for the current set of products has arrived. */
  loading: boolean;
  failed: boolean;
};

/**
 * Joins the cart with current names, prices and stock from the server.
 * Refetches only when the set of products changes, not on quantity changes.
 * Products that are no longer sold are removed from the stored cart.
 */
export function useCartView(cart: Cart, enabled = true): CartView {
  const key = cartIds(cart).join(",");
  const [loaded, setLoaded] = useState<(CartData & { key: string }) | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch(`/api/cart?ids=${key}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`cart data: ${response.status}`);
        return response.json() as Promise<CartData>;
      })
      .then((data) => {
        setLoaded({ ...data, key });
        setFailedKey(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedKey(key);
      });
    return () => controller.abort();
  }, [key, enabled]);

  const current = loaded?.key === key;
  const { lines, missing } = useMemo(() => cartLines(cart, loaded?.products ?? []), [cart, loaded]);

  useEffect(() => {
    if (!current || missing.length === 0) return;
    updateCart((stored) => {
      const next = { ...stored };
      for (const id of missing) delete next[String(id)];
      return next;
    });
  }, [current, missing]);

  return {
    lines,
    delivery: loaded?.delivery ?? null,
    loading: !current && failedKey !== key,
    failed: failedKey === key,
  };
}

const noop = () => () => {};

/** False on the server and during hydration, true afterwards — when the stored cart is known. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
