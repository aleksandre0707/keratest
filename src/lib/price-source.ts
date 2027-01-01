// Reading a price from the page of the shop it follows (ee.ge, megatechnica.ge).
// Pure functions: the scheduled runner (scripts/price-sync.mjs) loads this file
// directly with Node, so it imports nothing and uses no path alias.

export type Reading =
  | { ok: true; price: number; old_price: number | null; in_stock: boolean }
  | { ok: false; error: string };

export type Shop = "ee.ge" | "megatechnica.ge";

const SHOPS: { shop: Shop; prefix: string; pauseMs: number }[] = [
  // ee.ge asks robots for five seconds between requests.
  { shop: "ee.ge", prefix: "https://ee.ge/", pauseMs: 5000 },
  { shop: "megatechnica.ge", prefix: "https://www.megatechnica.ge/", pauseMs: 2500 },
];

export function sourceShop(url: string): Shop | null {
  return SHOPS.find((s) => url.startsWith(s.prefix))?.shop ?? null;
}

/** The same rule as the database check on product_sources.url. */
export function isSourceUrl(url: string): boolean {
  return url.length <= 500 && sourceShop(url) !== null && !/\s/.test(url);
}

export function sourcePause(url: string): number {
  return SHOPS.find((s) => url.startsWith(s.prefix))?.pauseMs ?? 5000;
}

const money = (value: unknown): number | null => {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

const gone: Reading = { ok: true, price: 0, old_price: null, in_stock: false };

function readEe(html: string): Reading {
  const data = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!data) return { ok: false, error: "გვერდის მონაცემები ვერ მოიძებნა" };
  let product: Record<string, unknown> | undefined;
  try {
    product = JSON.parse(data[1])?.props?.pageProps?.initialProductData?.product;
  } catch {
    return { ok: false, error: "გვერდის მონაცემები ვერ წაიკითხა" };
  }
  if (!product) return { ok: false, error: "პროდუქტი გვერდზე ვერ მოიძებნა" };
  const price = money(product.price);
  if (price === null) return { ok: false, error: "ფასი ვერ წაიკითხა" };
  const before = money(product.previousPrice);
  return {
    ok: true,
    price,
    old_price: before !== null && before > price ? before : null,
    in_stock: product.isInStock === true && product.disableBuyButton !== true,
  };
}

/** On sale and, where the page says how many are left, at least one. */
function megaInStock(product: Record<string, unknown>): boolean {
  if (product.active !== "on") return false;
  if (product.count === undefined || product.count === null) return true;
  return Number(product.count) > 0;
}

function readMega(html: string): Reading {
  const line = html.split("\n").find((l) => l.includes("const product = {"));
  if (!line) return { ok: false, error: "პროდუქტი გვერდზე ვერ მოიძებნა" };
  let product: Record<string, unknown>;
  try {
    product = JSON.parse(line.slice(line.indexOf("{"), line.lastIndexOf("}") + 1));
  } catch {
    return { ok: false, error: "გვერდის მონაცემები ვერ წაიკითხა" };
  }
  const list = money(product.price);
  if (list === null) return { ok: false, error: "ფასი ვერ წაიკითხა" };
  const sale = money(product.sale_price);
  const price = sale !== null && sale < list ? sale : list;
  return {
    ok: true,
    price,
    old_price: price < list ? list : null,
    in_stock: megaInStock(product),
  };
}

/** What a fetched source page says. A page that is gone means the shop dropped the product. */
export function readSource(url: string, status: number, html: string): Reading {
  const shop = sourceShop(url);
  if (!shop) return { ok: false, error: "უცნობი წყარო" };
  if (status === 404 || status === 410) return gone;
  if (status !== 200) return { ok: false, error: `HTTP ${status}` };
  return shop === "ee.ge" ? readEe(html) : readMega(html);
}
