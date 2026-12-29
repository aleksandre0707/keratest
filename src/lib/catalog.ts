// Catalogue logic shared by the home, category and search pages.
// Pure functions only — no data fetching — so everything here is unit-tested.

import { catalogWords } from "./i18n/dict-catalog";
import { fmt, plural } from "./i18n/format";
import { DEFAULT_LOCALE, type Locale } from "./i18n/locale";
import { noteText, subName } from "./i18n/terms";
import { CATEGORY_IDS, type CategoryId } from "./store";

/** The columns a product card needs. Never includes supplier price or cost. */
export type CatalogProduct = {
  id: number;
  category: string;
  sub: string;
  brand: string;
  model: string;
  note: string;
  price: number;
  old_price: number | null;
  image_url: string;
  icon: string;
  slug: string;
  stock_status: string;
  lead_days: number | null;
};

export const SORT_IDS = ["pop", "asc", "desc", "disc"] as const;
export type SortId = (typeof SORT_IDS)[number];

/** The sort choices with their labels in the given language. */
export function sortOptions(locale: Locale = DEFAULT_LOCALE): { id: SortId; label: string }[] {
  const t = catalogWords(locale).catalog;
  return [
    { id: "pop", label: t.sortPop },
    { id: "asc", label: t.sortAsc },
    { id: "desc", label: t.sortDesc },
    { id: "disc", label: t.sortDisc },
  ];
}
/** Georgian labels; kept for code that has no language to pass. */
export const SORT_OPTIONS = sortOptions();

export type CatalogQuery = {
  sub: string;
  brand: string;
  q: string;
  sort: SortId;
  inStock: boolean;
};

export const DEFAULT_QUERY: CatalogQuery = {
  sub: "",
  brand: "",
  q: "",
  sort: "pop",
  inStock: false,
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** Reads the catalogue state out of URL search params, ignoring anything unknown. */
export function parseCatalogQuery(params: RawSearchParams): CatalogQuery {
  const sort = first(params.sort);
  return {
    sub: first(params.sub),
    brand: first(params.brand),
    q: first(params.q).slice(0, 80),
    sort: SORT_OPTIONS.some((o) => o.id === sort) ? (sort as SortId) : "pop",
    inStock: first(params.stock) === "1",
  };
}

/** Builds a catalogue URL; default values are left out to keep links short. */
export function catalogHref(
  basePath: string,
  query: CatalogQuery,
  patch: Partial<CatalogQuery> = {},
): string {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.sub) params.set("sub", next.sub);
  if (next.brand) params.set("brand", next.brand);
  if (next.sort !== "pop") params.set("sort", next.sort);
  if (next.inStock) params.set("stock", "1");
  const text = params.toString();
  return text ? `${basePath}?${text}` : basePath;
}

export function isCategoryId(value: string): value is CategoryId {
  return (CATEGORY_IDS as readonly string[]).includes(value);
}

export function categoryPath(id: CategoryId): string {
  return `/c/${id}`;
}

/** Whole-percent saving against the old price; 0 when there is no real discount. */
export function discountPercent(p: Pick<CatalogProduct, "price" | "old_price">): number {
  if (!p.old_price || p.old_price <= p.price) return 0;
  return Math.round((1 - p.price / p.old_price) * 100);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function productPath(p: Pick<CatalogProduct, "id" | "slug" | "brand" | "model">): string {
  return `/p/${p.id}-${p.slug || slugify(`${p.brand}-${p.model}`)}`;
}

export function productName(p: Pick<CatalogProduct, "brand" | "model">): string {
  return `${p.brand} ${p.model}`;
}

export type StockTone = "ok" | "wait" | "out";

export function stockInfo(
  p: Pick<CatalogProduct, "stock_status" | "lead_days">,
  locale: Locale = DEFAULT_LOCALE,
): {
  label: string;
  tone: StockTone;
} {
  const t = catalogWords(locale).catalog;
  if (p.stock_status === "out") return { label: t.stockOut, tone: "out" };
  if (p.stock_status === "order") {
    return {
      label: p.lead_days ? fmt(t.stockOrderDays, { n: p.lead_days }) : t.stockOrder,
      tone: "wait",
    };
  }
  return { label: t.stockOk, tone: "ok" };
}

/** Case-insensitive match over brand, model, subcategory and note. */
export function searchProducts<T extends CatalogProduct>(products: readonly T[], q: string): T[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  // The English names of the type and note are searched too, so "refrigerator"
  // finds the same products as the Georgian word in either language.
  return products.filter((p) =>
    `${p.brand} ${p.model} ${p.sub} ${p.note} ${subName(p.sub, "en")} ${noteText(p.note, "en")}`
      .toLowerCase()
      .includes(needle),
  );
}

export function filterProducts<T extends CatalogProduct>(
  products: readonly T[],
  filter: { category?: string; sub?: string; brand?: string; inStock?: boolean },
): T[] {
  return products.filter(
    (p) =>
      (!filter.category || p.category === filter.category) &&
      (!filter.sub || p.sub === filter.sub) &&
      (!filter.brand || p.brand === filter.brand) &&
      (!filter.inStock || p.stock_status === "in_stock"),
  );
}

/** "pop" keeps the incoming (admin-defined) order. Sorting is stable. */
export function sortProducts<T extends CatalogProduct>(products: readonly T[], sort: SortId): T[] {
  const list = [...products];
  if (sort === "asc") list.sort((a, b) => a.price - b.price);
  if (sort === "desc") list.sort((a, b) => b.price - a.price);
  if (sort === "disc") list.sort((a, b) => discountPercent(b) - discountPercent(a));
  return list;
}

/** Subcategories in first-seen order, as the admin arranged the products. */
export function listSubs(products: readonly CatalogProduct[]): string[] {
  return [...new Set(products.map((p) => p.sub))];
}

/** Brands with product counts, alphabetically. */
export function listBrands(products: readonly CatalogProduct[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of products) counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export type CategoryView<T extends CatalogProduct> = {
  /** Query with unknown sub/brand values dropped. */
  query: CatalogQuery;
  subs: string[];
  brands: { name: string; count: number }[];
  products: T[];
};

/**
 * Everything a category page shows for a given URL state. A subcategory or
 * brand that does not exist (stale or hand-edited link) is ignored rather than
 * producing an empty page.
 */
export function buildCategoryView<T extends CatalogProduct>(
  allProducts: readonly T[],
  category: CategoryId,
  rawQuery: CatalogQuery,
): CategoryView<T> {
  const inCategory = filterProducts(allProducts, { category });
  const subs = listSubs(inCategory);
  const sub = subs.includes(rawQuery.sub) ? rawQuery.sub : "";
  const inSub = filterProducts(inCategory, { sub });
  const brands = listBrands(inSub);
  const brand = brands.some((b) => b.name === rawQuery.brand) ? rawQuery.brand : "";
  const query = { ...rawQuery, q: "", sub, brand };
  const products = sortProducts(
    filterProducts(inSub, { brand, inStock: query.inStock }),
    query.sort,
  );
  return { query, subs, brands, products };
}

/** Largest discounts first; products without a discount are left out. */
export function topDiscounts<T extends CatalogProduct>(products: readonly T[], limit: number): T[] {
  return sortProducts(
    products.filter((p) => discountPercent(p) > 0 && p.stock_status !== "out"),
    "disc",
  ).slice(0, limit);
}

export function productCountLabel(count: number, locale: Locale = DEFAULT_LOCALE): string {
  const t = catalogWords(locale).catalog;
  return plural(count, t.countOne, t.countMany);
}
