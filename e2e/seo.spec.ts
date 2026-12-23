import { expect, test, type Page } from "@playwright/test";

/** All JSON-LD objects on the page, flattened. */
async function structuredData(page: Page): Promise<Record<string, unknown>[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((text) => {
    const data = JSON.parse(text) as unknown;
    return (Array.isArray(data) ? data : [data]) as Record<string, unknown>[];
  });
}

test("the sitemap lists home, categories, products and information pages", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("xml");

  const paths = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => new URL(match[1]).pathname,
  );
  expect(paths).toContain("/");
  expect(paths).toContain("/c/big");
  expect(paths).toContain("/page/delivery");
  expect(paths.filter((path) => path.startsWith("/p/")).length).toBeGreaterThan(10);
  expect(new Set(paths).size).toBe(paths.length);
  // Nothing private or per-visitor.
  expect(
    paths.filter((path) => /^\/(account|checkout|order|offer|search|wishlist|compare)/.test(path)),
  ).toEqual([]);

  // Every listed product page really exists.
  const product = paths.find((path) => path.startsWith("/p/"))!;
  expect((await request.get(product, { maxRedirects: 0 })).status()).toBe(200);
});

test("a copy that is not the production site keeps crawlers out", async ({ request, page }) => {
  // The test server runs with a localhost site address, like previews and staging.
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Disallow: \/\s*$/m);
  expect(robots).not.toContain("Sitemap:");

  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the share image and the manifest are served", async ({ request }) => {
  const image = await request.get("/opengraph-image");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.short_name).toBe("კერა");
});

test("the home page describes the shop and its search", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https?:\/\/[^/]+\/?$/,
  );
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "კერა");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /opengraph-image/,
  );

  const data = await structuredData(page);
  const store = data.find((item) => item["@type"] === "OnlineStore");
  expect(store?.telephone).toBe("+995598079696");
  const site = data.find((item) => item["@type"] === "WebSite");
  expect(JSON.stringify(site)).toContain("/search?q={search_term_string}");
});

test("a category page has its own canonical address, breadcrumbs and product list", async ({
  page,
}) => {
  // Filters and sorting are variations of one page for search engines.
  await page.goto("/c/big?sort=asc&stock=1");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/c\/big$/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /მსხვილი ტექნიკა/,
  );

  const data = await structuredData(page);
  const crumbs = data.find((item) => item["@type"] === "BreadcrumbList");
  expect((crumbs?.itemListElement as unknown[]).length).toBe(2);
  const list = data.find((item) => item["@type"] === "ItemList");
  const items = list?.itemListElement as { url: string }[];
  expect(items.length).toBeGreaterThan(0);
  expect(new URL(items[0].url).pathname).toMatch(/^\/p\/\d+-/);
});
