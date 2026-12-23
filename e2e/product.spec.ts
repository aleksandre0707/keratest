import { expect, test, type Page } from "@playwright/test";

// Next keeps the previous route mounted but hidden for instant back navigation,
// so everything here is scoped to what is actually visible.
const cards = (page: Page) => page.getByTestId("product-card").filter({ visible: true });

const digits = (text: string | null) => Number((text ?? "").replace(/[^\d.]/g, ""));

/** Opens the first product of a category through its card and returns what the card promised. */
async function openFirstProduct(page: Page) {
  await page.goto("/c/big");
  const card = cards(page).first();
  const price = Number(await card.getAttribute("data-price"));
  const link = card.getByRole("link");
  const href = (await link.getAttribute("href"))!;
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  return { href, price };
}

test("a card opens its product page with the same price", async ({ page }) => {
  const { href, price } = await openFirstProduct(page);

  expect(href).toMatch(/^\/p\/\d+-[a-z0-9-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(digits(await page.getByTestId("product-price").textContent())).toBe(price);
  await expect(page.getByTestId("product-stock")).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(href));
});

test("product page has specifications, delivery terms and an order link", async ({ page }) => {
  await openFirstProduct(page);
  const name = (await page.getByRole("heading", { level: 1 }).textContent())!;

  const specs = page.getByRole("region", { name: "მახასიათებლები" });
  await expect(specs.getByRole("row").first()).toBeVisible();
  await expect(specs.getByRole("rowheader", { name: "ბრენდი" })).toBeVisible();

  await expect(page.getByText("მიწოდება:")).toBeVisible();
  await expect(page.getByText("გადახდა:")).toBeVisible();
  await expect(page.getByRole("region", { name: "შეფასებები" })).toBeVisible();

  const order = page.getByRole("main").getByRole("link", { name: /^WhatsApp$|მოვიძიებთ/ });
  const target = decodeURIComponent((await order.getAttribute("href"))!);
  expect(target).toMatch(/^https:\/\/wa\.me\/995598079696\?text=/);
  expect(target).toContain(name);
  expect(target).toContain("/p/");
});

test("structured data matches the page", async ({ page }) => {
  const { href, price } = await openFirstProduct(page);

  // The listing the test came from stays mounted (hidden) with its own structured data.
  const handle = await page.waitForFunction(() =>
    [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map((script) => script.textContent ?? "")
      .find((text) => text.includes('"Product"')),
  );
  const [product, breadcrumbs] = JSON.parse((await handle.jsonValue())!);
  expect(product["@type"]).toBe("Product");
  expect(product.offers.price).toBe(price);
  expect(product.offers.priceCurrency).toBe("GEL");
  expect(product.offers.url).toContain(href);
  expect(product.name).toBe(await page.getByRole("heading", { level: 1 }).textContent());
  expect(breadcrumbs["@type"]).toBe("BreadcrumbList");
});

test("similar products come from the same category and open their own page", async ({ page }) => {
  const { href } = await openFirstProduct(page);

  const related = page.getByRole("region", { name: "მსგავსი პროდუქტები" });
  const links = related.getByTestId("product-card").getByRole("link");
  await expect(links).toHaveCount(4);
  const hrefs = await links.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")));
  expect(hrefs).not.toContain(href);

  await links.first().click();
  await expect(page).toHaveURL(new RegExp(`${hrefs[0]}$`));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("breadcrumb leads back to the product type", async ({ page }) => {
  await openFirstProduct(page);

  const crumbs = page.getByRole("navigation", { name: "ნავიგაციის ბილიკი" });
  await crumbs.getByRole("link").last().click();
  await expect(page).toHaveURL(/\/c\/big\?sub=/);
  await expect(cards(page).first()).toBeVisible();
});

test("an outdated slug lands on the real product URL", async ({ page }) => {
  const { href } = await openFirstProduct(page);
  const id = href.match(/^\/p\/(\d+)/)![1];

  await page.goto(`/p/${id}-old-name`);
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("missing and malformed product URLs are 404", async ({ page }) => {
  for (const path of ["/p/999999-nothing", "/p/not-a-product", "/p/0-zero"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { name: "გვერდი ვერ მოიძებნა" })).toBeVisible();
  }
});

test("product page does not scroll horizontally", async ({ page }) => {
  await openFirstProduct(page);
  // Measured once the page has settled: sections below the fold stream in.
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
});
