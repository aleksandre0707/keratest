// Two languages. Georgian is the default and keeps the plain addresses
// (/c/big); English lives under /en (/en/c/big). Inside the app every page
// sits under a [lang] segment, and src/proxy.ts maps the public address onto
// it, so "/ka/..." never appears in a link.

export const LOCALES = ["ka", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ka";

/** What the switcher shows, and the BCP 47 / Open Graph codes for each language. */
export const LOCALE_INFO: Record<Locale, { short: string; name: string; og: string }> = {
  ka: { short: "ქარ", name: "ქართული", og: "ka_GE" },
  en: { short: "ENG", name: "English", og: "en_US" },
};

/** The visitor's own choice, set by the language switch. Not trusted for anything else. */
export const LANG_COOKIE = "kera-lang";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Splits an address into its language and the address without it.
 * "/en/c/big" → en + "/c/big"; "/c/big" → ka + "/c/big". The internal form
 * "/ka/c/big" is understood too, so a path read during prerendering and the
 * one the browser shows give the same answer.
 */
export function splitLocale(pathname: string): { locale: Locale; path: string; prefixed: boolean } {
  const [, first = "", ...rest] = pathname.split("/");
  if (isLocale(first)) {
    return { locale: first, path: `/${rest.join("/")}`, prefixed: true };
  }
  return { locale: DEFAULT_LOCALE, path: pathname || "/", prefixed: false };
}

/** The address of a store path in a language: ("/c/big", "en") → "/en/c/big". */
export function localePath(locale: Locale, path: string): string {
  if (locale === DEFAULT_LOCALE) return path;
  if (path === "/") return `/${locale}`;
  // Queries and fragments on the home page: "/?x=1" → "/en?x=1".
  if (path.startsWith("/?") || path.startsWith("/#")) return `/${locale}${path.slice(1)}`;
  return `/${locale}${path}`;
}

/** Only addresses inside the site get a language; the rest are left alone. */
export function localizeHref(locale: Locale, href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  // The panel, route handlers and files have one address for both languages.
  if (isUnlocalized(href)) return href;
  return localePath(locale, splitLocale(href).path);
}

/** Route handlers and generated files: they sit outside the [lang] segment and are served as they are. */
export function isPlainRoute(path: string): boolean {
  return /^\/(api|auth)(\/|$)/.test(path) || path === "/opengraph-image";
}

/** Parts of the site that exist once, not per language. */
export function isUnlocalized(path: string): boolean {
  return /^\/(admin|api|auth)(\/|$|\?)/.test(path);
}

/** The same page in another language, keeping the query. */
export function switchLocalePath(pathname: string, search: string, to: Locale): string {
  const { path } = splitLocale(pathname);
  return localePath(to, path) + search;
}

/**
 * Two internal pages render the 404 (src/app/[lang]/[...rest]): the first as
 * ordinary HTML, which the proxy serves with a 404 status; the second is
 * prerendered as "not found" and is the fallback if the first cannot be read.
 */
export const MISSING_SEGMENT = "_missing";
export const GONE_SEGMENT = "_gone";

// How many segments each section's addresses may have: [min, max].
const SHAPES: Record<string, [number, number]> = {
  "": [0, 0],
  c: [2, 2],
  p: [2, 2],
  page: [2, 2],
  offer: [2, 2],
  order: [2, 3],
  search: [1, 1],
  checkout: [1, 1],
  track: [1, 1],
  request: [1, 1],
  account: [1, 1],
  login: [1, 1],
  register: [1, 1],
  forgot: [1, 1],
  reset: [1, 1],
  wishlist: [1, 1],
  compare: [1, 1],
  admin: [1, 4],
  [MISSING_SEGMENT]: [1, 1],
};

/**
 * Whether a store path (without the language) can belong to a page at all.
 * Cheap and done before rendering, so an address that matches nothing gets a
 * real 404 status.
 */
export function isKnownRoute(path: string): boolean {
  const segments = path.split("/").filter(Boolean);
  const shape = SHAPES[segments[0] ?? ""];
  if (!shape) return false;
  if (segments.length < shape[0] || segments.length > shape[1]) return false;
  return segments[0] !== "order" || segments.length === 2 || segments[2] === "invoice";
}
