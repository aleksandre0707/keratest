// Product page logic. Pure functions only, so everything here is unit-tested.

import { catalogWords } from "./i18n/dict-catalog";
import { fmt, plural } from "./i18n/format";
import { DEFAULT_LOCALE, type Locale } from "./i18n/locale";
import { noteText, subName, warrantyText } from "./i18n/terms";
import {
  productName,
  productPath,
  type CatalogProduct,
  type StockTone,
  stockInfo,
} from "./catalog";
import { formatGel } from "./format";

/** A product as shown on its own page. Never includes supplier price or cost. */
export type ProductDetail = CatalogProduct & {
  description: string;
  warranty: string;
  /** Admin-entered JSON: [["მოცულობა", "350 ლ"], ...]. Untrusted shape. */
  specs: unknown;
  /** Admin-entered JSON: ["https://...", ...]. Untrusted shape. */
  images: unknown;
};

export type Review = {
  id: number;
  author: string;
  rating: number;
  body: string;
  created_at: string;
};

export type DeliveryInfo = {
  freeDeliveryFrom: number;
  feeTbilisi: number;
  feeRegions: number;
};

/** Product URLs are `/p/<id>-<slug>`; only the leading id identifies the product. */
export function parseProductParam(param: string): number | null {
  const match = /^([1-9]\d{0,14})(?:-|$)/.exec(param);
  return match ? Number(match[1]) : null;
}

function isHttpUrl(value: unknown): value is string {
  return typeof value === "string" && /^https?:\/\/\S+$/i.test(value);
}

/** Main photo first, then extra photos; duplicates and non-URLs are dropped. */
export function productGallery(p: Pick<ProductDetail, "image_url" | "images">): string[] {
  const extra = Array.isArray(p.images) ? p.images : [];
  return [...new Set([p.image_url, ...extra].filter(isHttpUrl))];
}

export type SpecRow = { label: string; value: string };

function cell(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

/**
 * Rows for the specification table. Uses the admin-entered specs when there
 * are any; otherwise falls back to the facts every product has, so the table
 * is never empty. `full` tells the page whether to invite a request for more.
 */
export function productSpecs(
  p: Pick<ProductDetail, "specs" | "brand" | "model" | "sub" | "note" | "warranty">,
  locale: Locale = DEFAULT_LOCALE,
): { rows: SpecRow[]; full: boolean } {
  const t = catalogWords(locale).product;
  const entered = (Array.isArray(p.specs) ? p.specs : [])
    .map((row) => (Array.isArray(row) ? { label: cell(row[0]), value: cell(row[1]) } : null))
    .filter((row): row is SpecRow => !!row && !!row.label && !!row.value);
  if (entered.length > 0) return { rows: entered, full: true };

  const basic: SpecRow[] = [
    { label: t.specBrand, value: p.brand },
    { label: t.specModel, value: p.model },
    { label: t.specType, value: subName(p.sub, locale) },
    { label: t.specNote, value: noteText(p.note, locale) },
    { label: t.specWarranty, value: warrantyText(p.warranty, locale) },
  ];
  return { rows: basic.filter((row) => row.value), full: false };
}

/** Up to `limit` other products: same type first, then the rest of the category. */
export function relatedProducts<T extends CatalogProduct>(
  products: readonly T[],
  current: Pick<CatalogProduct, "id" | "category" | "sub">,
  limit = 4,
): T[] {
  const others = products.filter((p) => p.id !== current.id && p.category === current.category);
  const sameType = others.filter((p) => p.sub === current.sub);
  const rest = others.filter((p) => p.sub !== current.sub);
  return [...sameType, ...rest].slice(0, limit);
}

export function reviewSummary(reviews: readonly Pick<Review, "rating">[]): {
  count: number;
  average: number;
} {
  if (reviews.length === 0) return { count: 0, average: 0 };
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return { count: reviews.length, average: Math.round((total / reviews.length) * 10) / 10 };
}

export function reviewCountLabel(count: number, locale: Locale = DEFAULT_LOCALE): string {
  const t = catalogWords(locale).product;
  return plural(count, t.reviewsOne, t.reviewsMany);
}

/** What the buyer is told about getting the product, next to the stock badge. */
export function availability(
  p: Pick<CatalogProduct, "stock_status" | "lead_days">,
  locale: Locale = DEFAULT_LOCALE,
): {
  label: string;
  tone: StockTone;
  detail: string;
} {
  const t = catalogWords(locale);
  const stock = stockInfo(p, locale);
  if (stock.tone === "out") return { ...stock, detail: t.product.availOut };
  if (stock.tone === "wait") {
    return {
      label: t.catalog.stockOrder,
      tone: "wait",
      detail: p.lead_days
        ? fmt(t.product.availOrderDays, { n: p.lead_days })
        : t.product.availOrder,
    };
  }
  return { ...stock, detail: t.product.availOk };
}

/** Display-only estimate; the charged fee is always computed by the database. */
export function deliveryLine(
  price: number,
  d: DeliveryInfo,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const t = catalogWords(locale).product;
  if (price >= d.freeDeliveryFrom) return t.deliveryFree;
  return fmt(t.deliveryPaid, {
    tbilisi: formatGel(d.feeTbilisi),
    regions: formatGel(d.feeRegions),
    free: formatGel(d.freeDeliveryFrom),
  });
}

export function savings(p: Pick<CatalogProduct, "price" | "old_price">): number {
  return p.old_price && p.old_price > p.price ? p.old_price - p.price : 0;
}

export function productMetaDescription(
  p: ProductDetail,
  d: DeliveryInfo,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const t = catalogWords(locale).product;
  const name = productName(p);
  const note = noteText(p.note, locale);
  return [
    `${subName(p.sub, locale)} ${name}${note ? `: ${note}` : ""}.`,
    fmt(t.metaPrice, { price: formatGel(p.price) }),
    p.warranty ? fmt(t.metaWarranty, { warranty: warrantyText(p.warranty, locale) }) : "",
    fmt(t.metaDelivery, { free: formatGel(d.freeDeliveryFrom) }),
  ]
    .filter(Boolean)
    .join(" ");
}

const SCHEMA_AVAILABILITY: Record<StockTone, string> = {
  ok: "https://schema.org/InStock",
  wait: "https://schema.org/BackOrder",
  out: "https://schema.org/OutOfStock",
};

/** schema.org Product for search engines. Rating is included only when reviews exist. */
export function productJsonLd(
  p: ProductDetail,
  siteUrl: string,
  reviews: readonly Review[] = [],
): Record<string, unknown> {
  const summary = reviewSummary(reviews);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productName(p),
    brand: { "@type": "Brand", name: p.brand },
    sku: p.model,
    category: p.sub,
    image: productGallery(p),
    description: p.description || p.note || `${p.sub} ${productName(p)}`,
    offers: {
      "@type": "Offer",
      priceCurrency: "GEL",
      price: p.price,
      url: new URL(productPath(p), siteUrl).toString(),
      itemCondition: "https://schema.org/NewCondition",
      availability: SCHEMA_AVAILABILITY[stockInfo(p).tone],
    },
    ...(summary.count > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: summary.average,
        reviewCount: summary.count,
      },
    }),
  };
}

/** Serialises JSON-LD for a <script> tag; "<" is escaped so content cannot close the tag. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
