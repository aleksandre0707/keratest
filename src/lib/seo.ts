// What search engines and link previews read: sitemap entries, crawl rules
// and schema.org data. Pure functions; pages decide where to place them.

import { categoryPath, productName, productPath, type CatalogProduct } from "./catalog";
import { LOCALES, localePath, type Locale } from "./i18n/locale";
import { INFO_PAGES, infoPath } from "./info";
import { CATEGORIES, STORE } from "./store";

export function absoluteUrl(path: string, siteUrl: string): string {
  return new URL(path, siteUrl).toString();
}

/**
 * A page that exists in both languages: each version is its own canonical
 * address and names the other one, so search engines show the right language.
 */
export function languageAlternates(
  path: string,
  locale: Locale,
): { canonical: string; languages: Record<string, string> } {
  return {
    canonical: localePath(locale, path),
    languages: {
      ...Object.fromEntries(LOCALES.map((code) => [code, localePath(code, path)])),
      "x-default": path,
    },
  };
}

// ---- crawling ----

/**
 * Paths that hold personal or per-visitor pages, or endless URL variations.
 * They are also marked noindex; this keeps crawlers from spending time there.
 */
export const PRIVATE_PATHS = [
  "/api/",
  "/admin",
  "/auth/",
  "/account",
  "/checkout",
  "/order/",
  "/offer/",
  "/track",
  "/login",
  "/register",
  "/forgot",
  "/reset",
  "/wishlist",
  "/compare",
  "/search",
] as const;

/**
 * Only the production site may be indexed. Vercel sets VERCEL_ENV; previews
 * and staging would otherwise compete with the real site as duplicates.
 */
export function isIndexable(env: Record<string, string | undefined>): boolean {
  if (env.VERCEL_ENV && env.VERCEL_ENV !== "production") return false;
  // A *.vercel.app address is a test deployment, never the shop itself.
  return !/localhost|127\.0\.0\.1|\.vercel\.app/.test(env.NEXT_PUBLIC_SITE_URL ?? "");
}

export type SitemapEntry = {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly";
};

/** Every page worth finding: home, categories, products, information pages. */
export function sitemapEntries(
  products: readonly Pick<CatalogProduct, "id" | "slug" | "brand" | "model">[],
): SitemapEntry[] {
  return [
    { path: "/", priority: 1, changeFrequency: "daily" },
    ...CATEGORIES.map((category) => ({
      path: categoryPath(category.id),
      priority: 0.9,
      changeFrequency: "daily" as const,
    })),
    ...products.map((product) => ({
      path: productPath(product),
      priority: 0.8,
      changeFrequency: "weekly" as const,
    })),
    { path: "/request", priority: 0.5, changeFrequency: "monthly" },
    ...INFO_PAGES.map((page) => ({
      path: infoPath(page.slug),
      priority: 0.3,
      changeFrequency: "monthly" as const,
    })),
  ];
}

// ---- schema.org ----

const CONTEXT = "https://schema.org";

/** The shop itself: shown on the home page. */
export function storeJsonLd(siteUrl: string) {
  const phone = STORE.phone.replace(/[^\d+]/g, "");
  return {
    "@context": CONTEXT,
    "@type": "OnlineStore",
    "@id": absoluteUrl("/#store", siteUrl),
    name: STORE.name,
    alternateName: "kera.ge",
    description: STORE.tagline,
    url: absoluteUrl("/", siteUrl),
    logo: absoluteUrl("/icon.svg", siteUrl),
    email: STORE.email,
    telephone: phone,
    areaServed: { "@type": "Country", name: "GE" },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: phone,
      email: STORE.email,
      availableLanguage: ["ka"],
    },
  };
}

/** The site and its search box. */
export function websiteJsonLd(siteUrl: string) {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    name: STORE.name,
    url: absoluteUrl("/", siteUrl),
    inLanguage: "ka",
    publisher: { "@id": absoluteUrl("/#store", siteUrl) },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/search", siteUrl)}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(
  items: readonly { name: string; path: string }[],
  siteUrl: string,
) {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, siteUrl),
    })),
  };
}

/** The products of a listing page, in the order shown. */
export function productListJsonLd(
  products: readonly Pick<CatalogProduct, "id" | "slug" | "brand" | "model">[],
  siteUrl: string,
  limit = 30,
) {
  return {
    "@context": CONTEXT,
    "@type": "ItemList",
    numberOfItems: products.length,
    itemListElement: products.slice(0, limit).map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: productName(product),
      url: absoluteUrl(productPath(product), siteUrl),
    })),
  };
}
