import { expect, test } from "@playwright/test";

test("home page shows the offers, popular categories and the top discounts", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/კერა/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Offers are real products: each slide names one, prices it and links to it.
  const slides = page.getByTestId("home-slide");
  await expect(slides).toHaveCount(3);
  await expect(slides.first()).toContainText("₾");
  await expect(slides.first().getByRole("link")).toHaveAttribute("href", /^\/p\/\d+-/);

  // Popular sub-categories open the filtered listing.
  const tiles = page.getByTestId("popular-tile");
  await expect(tiles).toHaveCount(6);
  await expect(tiles.first()).toHaveAttribute("href", /^\/c\/[a-z]+\?sub=/);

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

test("the offers can be stepped through and paused", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByTestId("home-slider");
  const dots = slider.getByRole("button", { name: /^შეთავაზება \d$/ });
  await expect(dots).toHaveCount(3);
  await expect(dots.nth(0)).toHaveAttribute("aria-current", "true");

  await slider.getByRole("button", { name: "შემდეგი შეთავაზება" }).click();
  await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
  await dots.nth(2).click();
  await expect(dots.nth(2)).toHaveAttribute("aria-current", "true");
  await slider.getByRole("button", { name: "წინა შეთავაზება" }).click();
  await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");

  const pause = slider.getByTestId("slider-pause");
  await expect(pause).toHaveAttribute("aria-pressed", "false");
  await pause.click();
  await expect(pause).toHaveAttribute("aria-pressed", "true");
});

test("a popular category tile opens that sub-category", async ({ page }) => {
  await page.goto("/");
  const tile = page.getByTestId("popular-tile").first();
  const name = (await tile.innerText()).trim();
  await tile.click();
  await expect(page).toHaveURL(/\/c\/[a-z]+\?sub=/);
  await expect(page.getByTestId("product-card").first()).toContainText(name);
});
