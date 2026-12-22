import { expect, test } from "@playwright/test";

test("home page shows categories with counts and the top discounts", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/კერა/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const tiles = page.locator("main").getByRole("link", { name: /\d+ პროდუქტი/ });
  await expect(tiles).toHaveCount(4);

  const deals = page.getByTestId("product-card");
  await expect(deals).toHaveCount(8);
  // Every featured product is discounted and can be ordered.
  for (const card of await deals.all()) {
    await expect(card).toContainText("%");
    await expect(card).not.toHaveAttribute("data-stock", "out");
  }
});

test("header shows the live free-delivery threshold and contact links", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByText(/უფასო მიწოდება .+ ₾-დან/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "მოგვწერეთ WhatsApp-ზე" })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/995598079696/,
  );
});

test("page does not scroll horizontally", async ({ page }) => {
  for (const path of ["/", "/c/big", "/search?q=beko"]) {
    await page.goto(path);
    await expect(page.getByTestId("product-card").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});
