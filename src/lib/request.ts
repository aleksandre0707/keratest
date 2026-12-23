// Price ("wholesale") and sourcing ("find") requests: what the browser may
// send, and how the server turns it into the row stored in public.requests.
// Pure functions; names and prices always come from the catalogue.

import type { CatalogProduct } from "./catalog";
import { productName } from "./catalog";
import { isValidPhone } from "./checkout";

export const MAX_REQUEST_LINES = 30;
export const MAX_REQUEST_QTY = 9999;
export const MAX_CUSTOM_LENGTH = 200;

export type RequestLineInput =
  { product_id: number; qty: number } | { custom: string; qty: number };

export type RequestItem =
  | { product_id: number; name: string; qty: number; price: number }
  | { custom: string; qty: number };

export type RequestKind = "wholesale" | "find";

function quantity(value: unknown): number | null {
  const qty = Number(value);
  return Number.isInteger(qty) && qty >= 1 && qty <= MAX_REQUEST_QTY ? qty : null;
}

/** Validates what the form sent. Anything malformed rejects the whole list. */
export function parseRequestLines(raw: unknown): RequestLineInput[] | null {
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(data) || data.length === 0 || data.length > MAX_REQUEST_LINES) return null;

  const lines: RequestLineInput[] = [];
  const seen = new Set<number>();
  for (const entry of data) {
    if (!entry || typeof entry !== "object") return null;
    const { product_id, custom, qty: rawQty } = entry as Record<string, unknown>;
    const qty = quantity(rawQty);
    if (qty === null) return null;

    if (typeof custom === "string") {
      const text = custom.trim().replace(/\s+/g, " ");
      if (!text || text.length > MAX_CUSTOM_LENGTH) return null;
      lines.push({ custom: text, qty });
    } else if (Number.isSafeInteger(product_id) && (product_id as number) > 0) {
      if (seen.has(product_id as number)) return null;
      seen.add(product_id as number);
      lines.push({ product_id: product_id as number, qty });
    } else {
      return null;
    }
  }
  return lines;
}

/**
 * The stored items and the kind of request. Product names and retail prices
 * are read from the catalogue; products that are no longer sold are dropped.
 * A request is "find" when it has free-text lines or a sold-out product.
 */
export function buildRequest(
  lines: readonly RequestLineInput[],
  products: readonly CatalogProduct[],
): { items: RequestItem[]; kind: RequestKind } | null {
  const byId = new Map(products.map((product) => [product.id, product]));
  const items: RequestItem[] = [];
  let find = false;

  for (const line of lines) {
    if ("custom" in line) {
      items.push({ custom: line.custom, qty: line.qty });
      find = true;
      continue;
    }
    const product = byId.get(line.product_id);
    if (!product) continue;
    if (product.stock_status === "out") find = true;
    items.push({
      product_id: product.id,
      name: `${productName(product)} (${product.sub})`,
      qty: line.qty,
      price: product.price,
    });
  }
  return items.length > 0 ? { items, kind: find ? "find" : "wholesale" } : null;
}

// ---- who is asking ----

export const REQUESTER_FIELDS = ["name", "phone", "city", "company", "tax_id", "note"] as const;
export type RequesterField = (typeof REQUESTER_FIELDS)[number];
export type Requester = Record<RequesterField, string>;

const REQUESTER_MAX: Record<RequesterField, number> = {
  name: 100,
  phone: 30,
  city: 60,
  company: 120,
  tax_id: 30,
  note: 1000,
};

export function readRequester(get: (field: RequesterField) => unknown): Requester {
  const requester = {} as Requester;
  for (const field of REQUESTER_FIELDS) {
    const value = get(field);
    requester[field] = typeof value === "string" ? value.trim().slice(0, REQUESTER_MAX[field]) : "";
  }
  return requester;
}

export type RequesterErrors = Partial<Record<"name" | "phone", string>>;

export function validateRequester(requester: Requester): RequesterErrors {
  const errors: RequesterErrors = {};
  if (requester.name.length < 2) errors.name = "ჩაწერეთ სახელი და გვარი.";
  if (!isValidPhone(requester.phone)) {
    errors.phone = "ჩაწერეთ მობილურის ნომერი — მაგ.: 598 07 96 96";
  }
  return errors;
}

// ---- showing stored requests ----

export const REQUEST_KIND: Record<string, string> = {
  wholesale: "საბითუმო ფასი",
  find: "მოსაძიებელი",
};

export const REQUEST_STATUS: Record<string, { label: string; tone: "info" | "ok" | "off" }> = {
  new: { label: "ახალი", tone: "info" },
  answered: { label: "პასუხი გაცემულია", tone: "ok" },
  closed: { label: "დახურული", tone: "off" },
};

/** One line describing stored items, tolerant of whatever older rows hold. */
export function requestSummary(items: unknown): string {
  if (!Array.isArray(items)) return "";
  return items
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => {
      const label = typeof item.custom === "string" ? item.custom : String(item.name ?? "");
      const qty = Number(item.qty) || 1;
      return label ? `${label} × ${qty}` : "";
    })
    .filter(Boolean)
    .join(", ");
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

// ---- personal offers ----

export type OfferStatus = "active" | "used" | "cancelled" | "expired";

export type OfferView = {
  customerName: string;
  name: string;
  type: string;
  icon: string;
  note: string;
  price: number;
  oldPrice: number | null;
  qty: number;
  expiresAt: string;
  status: OfferStatus;
};

const OFFER_STATUSES: readonly OfferStatus[] = ["active", "used", "cancelled", "expired"];

/** Shapes what get_offer() returns; anything unexpected reads as "no such offer". */
export function parseOffer(data: unknown): OfferView | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const price = Number(o.price);
  const qty = Number(o.qty);
  const status = text(o.status) as OfferStatus;
  if (!text(o.name) || !(price > 0) || !Number.isInteger(qty) || qty < 1) return null;
  if (!OFFER_STATUSES.includes(status)) return null;

  const oldPrice = Number(o.old_price);
  return {
    customerName: text(o.customer_name),
    name: text(o.name),
    type: text(o.type),
    icon: text(o.icon) || "fridge",
    note: text(o.note),
    price,
    oldPrice: oldPrice > price ? oldPrice : null,
    qty,
    expiresAt: text(o.expires_at),
    status,
  };
}
