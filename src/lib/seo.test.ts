import { describe, expect, it } from "vitest";
import {
  breadcrumbJsonLd,
  isIndexable,
  PRIVATE_PATHS,
  productListJsonLd,
  sitemapEntries,
  storeJsonLd,
  websiteJsonLd,
} from "./seo";

const SITE = "https://kera.ge";
const products = [
  { id: 4, slug: "beko-b1754fn", brand: "Beko", model: "B1754FN" },
  { id: 9, slug: "lg-f4", brand: "LG", model: "F4" },
];

describe("isIndexable", () => {
  it("allows only the production site", () => {
    expect(isIndexable({ VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: SITE })).toBe(true);
    expect(isIndexable({ NEXT_PUBLIC_SITE_URL: SITE })).toBe(true);
    expect(isIndexable({ VERCEL_ENV: "preview", NEXT_PUBLIC_SITE_URL: SITE })).toBe(false);
    expect(isIndexable({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBe(false);
    expect(
      isIndexable({
        VERCEL_ENV: "production",
        NEXT_PUBLIC_SITE_URL: "https://keratest.vercel.app",
      }),
    ).toBe(false);
  });
});

describe("sitemapEntries", () => {
  const paths = sitemapEntries(products).map((entry) => entry.path);

  it("lists home, categories, products and information pages once each", () => {
    expect(paths[0]).toBe("/");
    expect(paths).toContain("/c/big");
    expect(paths).toContain("/p/4-beko-b1754fn");
    expect(paths).toContain("/page/delivery");
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("never lists a private page", () => {
    for (const path of paths) {
      expect(PRIVATE_PATHS.some((prefix) => path.startsWith(prefix))).toBe(false);
    }
  });
});

describe("structured data", () => {
  it("describes the store with absolute URLs", () => {
    const store = storeJsonLd(SITE);
    expect(store.url).toBe("https://kera.ge/");
    expect(store.logo).toBe("https://kera.ge/icon.svg");
    expect(store.telephone).toBe("+995598079696");
  });

  it("points the search action at the search page", () => {
    expect(websiteJsonLd(SITE).potentialAction.target.urlTemplate).toBe(
      "https://kera.ge/search?q={search_term_string}",
    );
  });

  it("numbers breadcrumbs from one", () => {
    const list = breadcrumbJsonLd(
      [
        { name: "მთავარი", path: "/" },
        { name: "მსხვილი ტექნიკა", path: "/c/big" },
      ],
      SITE,
    ).itemListElement;
    expect(list.map((item) => item.position)).toEqual([1, 2]);
    expect(list[1].item).toBe("https://kera.ge/c/big");
  });

  it("lists products in order, up to the limit", () => {
    const list = productListJsonLd(products, SITE, 1);
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Beko B1754FN",
        url: "https://kera.ge/p/4-beko-b1754fn",
      },
    ]);
  });
});
