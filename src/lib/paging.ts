/** Rows per page in long admin lists. */
export const PAGE_SIZE = 20;

type RawParams = Record<string, string | string[] | undefined>;

/** The page asked for in `?page=`; anything that is not a positive whole number is page 1. */
export function parsePage(params: RawParams): number {
  const raw = Array.isArray(params.page) ? params.page[0] : params.page;
  if (!raw || !/^\d{1,6}$/.test(raw)) return 1;
  return Math.max(1, Number(raw));
}

/** How many pages `total` rows take; an empty list still has one page. */
export function pageCount(total: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / size));
}

/** First and last row index (inclusive, zero-based) of a page — the shape `range()` takes. */
export function pageRange(page: number, size = PAGE_SIZE): [number, number] {
  const from = (Math.max(1, page) - 1) * size;
  return [from, from + size - 1];
}

/** `path` with `?page=` set; page 1 keeps the plain address. Other parameters are kept. */
export function pageHref(path: string, params: Record<string, string>, page: number): string {
  const query = new URLSearchParams(params);
  if (page > 1) query.set("page", String(page));
  else query.delete("page");
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}
