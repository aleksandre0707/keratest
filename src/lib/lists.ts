// Wishlist and comparison: two lists of product ids kept in the browser.
// Pure functions; the storage format (a JSON array of ids) matches the old site.

import { stockInfo } from "./catalog";
import { DEFAULT_LOCALE, type Locale } from "./i18n/locale";
import { noteText, subName, warrantyText } from "./i18n/terms";
import { productSpecs, type ProductDetail } from "./product";

export const WISH_STORAGE_KEY = "kera-wish";
export const COMPARE_STORAGE_KEY = "kera-cmp";
export const MAX_WISH = 50;
export const MAX_COMPARE = 4;

/** Reads a stored list. Anything malformed is dropped; order is kept. */
export function parseIds(raw: string | null | undefined, max: number): number[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const ids = new Set<number>();
  for (const value of data) {
    if (Number.isSafeInteger(value) && value > 0) ids.add(value);
    if (ids.size >= max) break;
  }
  return [...ids];
}

/** Adds the id, or removes it when already present. `full` means nothing was added. */
export function toggleId(
  ids: readonly number[],
  id: number,
  max: number,
): { ids: number[]; full: boolean } {
  if (ids.includes(id)) return { ids: ids.filter((other) => other !== id), full: false };
  if (ids.length >= max) return { ids: [...ids], full: true };
  return { ids: [...ids, id], full: false };
}

/** Parses the `ids` query parameter of the list APIs. */
export function parseIdsParam(param: string | null, max: number): number[] {
  const ids = (param ?? "")
    .split(",")
    .filter((part) => /^[1-9]\d{0,14}$/.test(part))
    .map(Number);
  return [...new Set(ids)].slice(0, max);
}

/** What the comparison page needs of a product; no description or gallery. */
export type CompareProduct = Omit<ProductDetail, "description" | "images">;

export type CompareRow = { label: string; values: string[]; differs: boolean };

const BLANK = "—";

/** Names of the rows every product has; the dictionary's `lists` provides them. */
export type CompareLabels = Record<"rowType" | "rowStock" | "rowWarranty" | "rowNote", string>;
const KA_LABELS: CompareLabels = {
  rowType: "ტიპი",
  rowStock: "მარაგი",
  rowWarranty: "გარანტია",
  rowNote: "მოკლედ",
};

/**
 * Rows of the comparison table: the facts every product has, then every
 * specification any of the products lists. `differs` marks rows worth reading.
 */
export function compareRows(
  products: readonly CompareProduct[],
  words: CompareLabels = KA_LABELS,
  locale: Locale = DEFAULT_LOCALE,
): CompareRow[] {
  const specs = products.map((product) => {
    const { rows, full } = productSpecs(product, locale);
    return new Map(full ? rows.map((row) => [row.label, row.value]) : []);
  });
  const labels = [...new Set(specs.flatMap((map) => [...map.keys()]))];

  const rows: { label: string; values: string[] }[] = [
    { label: words.rowType, values: products.map((p) => subName(p.sub, locale) || BLANK) },
    { label: words.rowStock, values: products.map((p) => stockInfo(p, locale).label) },
    {
      label: words.rowWarranty,
      values: products.map((p) => warrantyText(p.warranty ?? "", locale) || BLANK),
    },
    { label: words.rowNote, values: products.map((p) => noteText(p.note ?? "", locale) || BLANK) },
    ...labels.map((label) => ({ label, values: specs.map((map) => map.get(label) ?? BLANK) })),
  ];
  return rows
    .filter((row) => row.values.some((value) => value !== BLANK))
    .map((row) => ({ ...row, differs: new Set(row.values).size > 1 }));
}
