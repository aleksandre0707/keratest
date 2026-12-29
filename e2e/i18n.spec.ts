import { expect, test } from "@playwright/test";

// Two languages: Georgian on plain addresses, English under /en.

test("the switch opens the same page in English and back", async ({ page }) => {
  await page.goto("/c/big?sort=asc");
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  const languages = page.getByTestId("language-switch");

  await languages.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/c\/big\?sort=asc$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Large appliances");
  await expect(page.getByRole("searchbox")).toHaveAttribute("placeholder", /^Search/);
  // Links keep the visitor in English.
  await expect(page.getByTestId("product-card").first().getByRole("link").first()).toHaveAttribute(
    "href",
    /^\/en\/p\//,
  );

  await languages.getByRole("link", { name: "ქართული" }).click();
  await expect(page).toHaveURL(/\/c\/big\?sort=asc$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("მსხვილი ტექნიკა");
});

test("the chosen language is remembered for plain addresses", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("language-switch").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en$/);

  await page.goto("/c/bi");
  await expect(page).toHaveURL(/\/en\/c\/bi$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Built-in");

  await page.getByTestId("language-switch").getByRole("link", { name: "ქართული" }).click();
  await expect(page).toHaveURL(/\/c\/bi$/);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
});

test("English pages: home, search, product", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { name: "Deals" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Delivery and payment");

  await page.getByRole("searchbox").fill("refrigerator");
  await page.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/\/en\/search\?q=refrigerator$/);
  await expect(page.getByTestId("result-count")).toContainText(/\d+ products?/);

  await page.getByTestId("product-card").first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/en\/p\//);
  await expect(page.getByRole("heading", { name: "Specifications" })).toBeVisible();
  await expect(page.getByTestId("add-to-cart")).toHaveText("Add to cart");
  const canonical = page.locator('link[rel="canonical"]');
  await expect(canonical).toHaveAttribute("href", /\/en\/p\//);
  await expect(page.locator('link[rel="alternate"][hreflang="ka"]')).toHaveAttribute(
    "href",
    /\/p\//,
  );
});

test("one address per page, and real 404s in both languages", async ({ page, request }) => {
  // Georgian has no prefix; the panel has no English copy.
  const ka = await request.get("/ka/c/big", { maxRedirects: 0 });
  expect(ka.status()).toBe(308);
  expect(ka.headers().location).toMatch(/\/c\/big$/);
  const panel = await request.get("/en/admin", { maxRedirects: 0 });
  expect(panel.status()).toBe(308);
  expect(panel.headers().location).toMatch(/\/admin$/);

  for (const path of ["/no-such-page", "/en/no-such-page", "/en/c/nope", "/c/big/extra"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }

  const response = await page.goto("/en/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await expect(page.getByRole("main").getByRole("link", { name: "Home page" })).toHaveAttribute(
    "href",
    "/en",
  );
});
