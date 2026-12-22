// Cart logic. Pure functions only, so everything here is unit-tested.
//
// The cart is display state kept in the browser. Nothing in it is trusted by
// the server: place_order re-reads every price and computes delivery and
// discount itself.

import type { CatalogProduct } from "./catalog";

/** Product id -> quantity. The same shape the legacy shop stored. */
export type Cart = Readonly<Record<string, number>>;

export const CART_STORAGE_KEY = "kera-cart";
export const MAX_QTY = 99;
export const MAX_LINES = 50;

export const EMPTY_CART: Cart = Object.freeze({});

function validId(key: string): boolean {
  return /^[1-9]\d{0,14}$/.test(key);
}

function clampQty(value: unknown): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? Math.min(MAX_QTY, Math.max(0, n)) : 0;
}

/** Reads stored cart JSON defensively: anything malformed is dropped. */
export function parseCart(raw: string | null | undefined): Cart {
  if (!raw) return EMPTY_CART;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_CART;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return EMPTY_CART;

  const cart: Record<string, number> = {};
  for (const [key, value] of Object.entries(data).slice(0, MAX_LINES)) {
    const qty = clampQty(value);
    if (validId(key) && qty > 0) cart[key] = qty;
  }
  return cart;
}

export function serializeCart(cart: Cart): string {
  return JSON.stringify(cart);
}

export function addToCart(cart: Cart, productId: number, qty = 1): Cart {
  const key = String(productId);
  if (!validId(key)) return cart;
  if (!(key in cart) && Object.keys(cart).length >= MAX_LINES) return cart;
  return setQuantity(cart, productId, (cart[key] ?? 0) + Math.max(1, clampQty(qty)));
}

/** Sets a line's quantity; zero or less removes the line. */
export function setQuantity(cart: Cart, productId: number, qty: number): Cart {
  const key = String(productId);
  const next: Record<string, number> = { ...cart };
  const clamped = clampQty(qty);
  if (clamped > 0 && validId(key)) next[key] = clamped;
  else delete next[key];
  return next;
}

export function removeFromCart(cart: Cart, productId: number): Cart {
  return setQuantity(cart, productId, 0);
}

export function cartCount(cart: Cart): number {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

export function cartIds(cart: Cart): number[] {
  return Object.keys(cart).map(Number);
}

export type CartLine<T extends CatalogProduct = CatalogProduct> = {
  product: T;
  qty: number;
  total: number;
  /** Sold out: shown in the cart but cannot be ordered. */
  unavailable: boolean;
};

/**
 * Joins the cart with current product data. Lines come out in product-id
 * order (that is how JavaScript orders numeric keys), which keeps the list
 * stable while quantities change.
 * Products that no longer exist (or were hidden) are returned as `missing`
 * so the caller can drop them from storage.
 */
export function cartLines<T extends CatalogProduct>(
  cart: Cart,
  products: readonly T[],
): { lines: CartLine<T>[]; missing: number[] } {
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines: CartLine<T>[] = [];
  const missing: number[] = [];
  for (const [key, qty] of Object.entries(cart)) {
    const product = byId.get(Number(key));
    if (!product) {
      missing.push(Number(key));
      continue;
    }
    lines.push({
      product,
      qty,
      total: product.price * qty,
      unavailable: product.stock_status === "out",
    });
  }
  return { lines, missing };
}

/** Lines that can actually be ordered. */
export function orderableLines<T extends CatalogProduct>(lines: CartLine<T>[]): CartLine<T>[] {
  return lines.filter((line) => !line.unavailable);
}

export function linesSubtotal(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.total, 0);
}

export function linesCount(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

export type DeliveryRates = {
  freeDeliveryFrom: number;
  feeTbilisi: number;
  feeRegions: number;
};

export function isTbilisi(city: string): boolean {
  return city.trim() === "" || /(თბილის|tbilis)/i.test(city);
}

/**
 * Display-only estimate that mirrors the database's delivery_fee(). The fee
 * that is charged is always the one place_order computes.
 */
export function estimateDelivery(amount: number, city: string, rates: DeliveryRates): number {
  if (amount >= rates.freeDeliveryFrom) return 0;
  return isTbilisi(city) ? rates.feeTbilisi : rates.feeRegions;
}

/** How far the cart is from free delivery, for the progress bar. */
export function freeDeliveryProgress(
  subtotal: number,
  rates: DeliveryRates,
): { remaining: number; percent: number } {
  const remaining = Math.max(0, rates.freeDeliveryFrom - subtotal);
  const percent =
    rates.freeDeliveryFrom > 0
      ? Math.min(100, Math.round((subtotal / rates.freeDeliveryFrom) * 100))
      : 100;
  return { remaining, percent: remaining === 0 ? 100 : percent };
}

export type OrderItemInput = { product_id: number; qty: number };

/** The only thing the server receives about the cart: ids and quantities. */
export function toOrderItems(lines: readonly CartLine[]): OrderItemInput[] {
  return lines.map((line) => ({ product_id: line.product.id, qty: line.qty }));
}

/** Validates items posted with the checkout form. Returns null when unusable. */
export function parseOrderItems(raw: unknown): OrderItemInput[] | null {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(data) || data.length === 0 || data.length > MAX_LINES) return null;

  const items: OrderItemInput[] = [];
  const seen = new Set<number>();
  for (const entry of data) {
    if (!entry || typeof entry !== "object") return null;
    const { product_id, qty } = entry as Record<string, unknown>;
    if (typeof product_id !== "number" || !validId(String(product_id))) return null;
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return null;
    if (seen.has(product_id)) return null;
    seen.add(product_id);
    items.push({ product_id, qty });
  }
  return items;
}
