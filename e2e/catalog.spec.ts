import { expect, test, type Page } from "@playwright/test";

// Next keeps the previous route mounted but hidden for instant back navigation,
// so everything here is scoped to what is actually visible.
const cards = (page: Page) => page.getByTestId("product-card").filter({ visible: true });
const count = (page: Page) => page.getByTestId("result-count").filter({ visible: true });

async function prices(page: Page): Promise<number[]> {
  return cards(page).evaluateAll((nodes) =>
    nodes.map((node) => Number(node.getAttribute("data-price"))),
  );
}

async function shownCount(page: Page): Promise<number> {
  return Number.parseInt((await count(page).textContent()) ?? "", 10);
}

test("category page lists its products and the count matches the grid", async ({ page }) => {
  await page.goto("/c/big");

  await expect(page.getByRole("heading", { level: 1, name: "მსხვილი ტექნიკა" })).toBeVisible();
  await expect(page).toHaveTitle("მსხვილი ტექნიკა — კერა");
  const total = await shownCount(page);
  expect(total).toBeGreaterThan(0);
  await expect(cards(page)).toHaveCount(total);
});

test("type and brand filters narrow the list and live in the URL", async ({ page }) => {
  await page.goto("/c/big");
  const total = await shownCount(page);

  await page.getByRole("group", { name: "ტიპი" }).getByRole("link", { name: "მაცივარი" }).click();
  await expect(page).toHaveURL(/sub=/);
  const inType = await shownCount(page);
  expect(inType).toBeLessThan(total);
  await expect(cards(page)).toHaveCount(inType);

  const brand = page.getByRole("group", { name: "ბრენდი" }).getByRole("link", { name: /Beko/ });
  // The chip advertises how many products it will show.
  const advertised = Number.parseInt((await brand.textContent())!.replace(/\D/g, ""), 10);
  await brand.click();
  await expect(page).toHaveURL(/brand=Beko/);
  await expect(cards(page)).toHaveCount(advertised);
  for (const card of await cards(page).all()) await expect(card).toContainText("Beko");

  // Switching type drops the brand, which may not exist there.
  await page.getByRole("group", { name: "ტიპი" }).getByRole("link", { name: "ყველა" }).click();
  await expect(page).not.toHaveURL(/brand=/);
  await expect(cards(page)).toHaveCount(total);
});

test("sorting by price orders the grid", async ({ page }) => {
  await page.goto("/c/big");

  await page.getByLabel("დალაგება").selectOption("asc");
  await expect(page).toHaveURL(/sort=asc/);
  const ascending = await prices(page);
  expect(ascending).toEqual([...ascending].sort((a, b) => a - b));

  await page.getByLabel("დალაგება").selectOption("desc");
  await expect(page).toHaveURL(/sort=desc/);
  const descending = await prices(page);
  expect(descending).toEqual([...descending].sort((a, b) => b - a));
});

test("in-stock switch toggles and keeps other filters", async ({ page }) => {
  await page.goto("/c/clim?sort=asc");

  const toggle = page.getByRole("switch", { name: "მხოლოდ მარაგში" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(page).toHaveURL(/stock=1/);
  await expect(page).toHaveURL(/sort=asc/);
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  for (const card of await cards(page).all()) {
    await expect(card).toHaveAttribute("data-stock", "in_stock");
  }
});

test("unknown filter values are ignored instead of emptying the page", async ({ page }) => {
  await page.goto("/c/big?sub=nope&brand=nobody");
  expect(await shownCount(page)).toBeGreaterThan(0);
});

test("unknown category is a 404", async ({ page }) => {
  const response = await page.goto("/c/nope");
  expect(response?.status()).toBe(404);
});

test("search finds products across categories", async ({ page }) => {
  await page.goto("/");

  const box = page.getByRole("searchbox", { name: "ძებნა" });
  await box.fill("beko");
  await box.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=beko/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("beko");
  const found = await shownCount(page);
  expect(found).toBeGreaterThan(0);
  for (const card of await cards(page).all()) await expect(card).toContainText(/beko/i);
  // The field keeps the query so it can be refined.
  await expect(page.getByRole("searchbox", { name: "ძებნა" })).toHaveValue("beko");
});

test("search with no matches offers to source the product", async ({ page }) => {
  await page.goto("/search?q=zzzz-not-a-product");

  await expect(count(page)).toHaveText("0 პროდუქტი");
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText("საიტზე არ გვაქვს")).toBeVisible();
  await expect(
    page.locator("main").getByRole("link", { name: "მოგვწერეთ WhatsApp-ზე" }),
  ).toHaveAttribute("href", /wa\.me\/995598079696\?text=/);
});
