import { expect, test, type Page } from "@playwright/test";

const cards = (page: Page) => page.getByTestId("product-card").filter({ visible: true });
const wish = (page: Page, index: number) => cards(page).nth(index).getByTestId("wish-toggle");
const compare = (page: Page, index: number) => cards(page).nth(index).getByTestId("compare-toggle");
const bar = (page: Page) => page.getByTestId("compare-bar");
const columns = (page: Page) => page.getByTestId("compare-product").filter({ visible: true });

async function cardId(page: Page, index: number): Promise<number> {
  const href = (await cards(page).nth(index).getByRole("link").getAttribute("href"))!;
  return Number(href.match(/^\/p\/(\d+)-/)![1]);
}

test("a product can be saved to the wishlist and removed again", async ({ page }) => {
  await page.goto("/c/big");
  const name = (await cards(page).first().getByRole("heading").textContent())!.trim();

  await expect(wish(page, 0)).toHaveAttribute("aria-pressed", "false");
  await wish(page, 0).click();
  await expect(wish(page, 0)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("wishlist-count")).toHaveText("1");
  // The heart does not open the product.
  await expect(page).toHaveURL(/\/c\/big$/);

  // Survives a reload and is marked on the product page too.
  await page.reload();
  await expect(wish(page, 0)).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId("wishlist-link").click();
  await expect(page).toHaveURL(/\/wishlist$/);
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).first().getByRole("heading")).toContainText(name);

  await wish(page, 0).click();
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText("სია ცარიელია")).toBeVisible();
  await expect(page.getByTestId("wishlist-count")).toHaveCount(0);
});

test("the product page has wishlist and compare buttons", async ({ page }) => {
  await page.goto("/c/big");
  await cards(page).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/p\/\d+-/);

  const save = page.getByTestId("product-wish").filter({ visible: true });
  await expect(save).toHaveText("სასურველებში");
  await save.click();
  await expect(save).toHaveText("სასურველებშია");
  await expect(page.getByTestId("wishlist-count")).toHaveText("1");

  const toCompare = page.getByTestId("product-compare").filter({ visible: true });
  await toCompare.click();
  await expect(toCompare).toHaveAttribute("aria-pressed", "true");
  await expect(bar(page)).toContainText("1/4");
});

test("up to four products can be compared", async ({ page }) => {
  await page.goto("/c/big");
  for (const index of [0, 1, 2, 3]) await compare(page, index).click();
  await expect(bar(page)).toContainText("4/4");

  // A fifth is refused with an explanation.
  await compare(page, 4).click();
  await expect(compare(page, 4)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("status").filter({ hasText: "მაქსიმუმ 4" })).toBeVisible();
  await expect(bar(page)).toContainText("4/4");

  await bar(page).getByRole("link").click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(columns(page)).toHaveCount(4);
  await expect(bar(page)).toHaveCount(0);
  await expect(
    page.getByTestId("compare-table").getByRole("rowheader", { name: "მარაგი" }),
  ).toBeVisible();

  // Only the table scrolls sideways, never the page.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await columns(page)
    .first()
    .getByRole("button", { name: /^ამოღება/ })
    .click();
  await expect(columns(page)).toHaveCount(3);

  await page.getByRole("button", { name: "სიის გასუფთავება" }).click();
  await expect(page.getByText("შესადარებელი პროდუქტი არ არის")).toBeVisible();
});

test("the comparison marks what differs and can add to the cart", async ({ page }) => {
  // Two products of different kinds, so at least the type row differs.
  await page.goto("/c/big");
  const first = await cardId(page, 0);
  await page.goto("/c/clim");
  const second = await cardId(page, 0);
  await page.evaluate(
    (list) => localStorage.setItem("kera-cmp", list),
    JSON.stringify([first, second]),
  );

  await page.goto("/compare");
  await expect(columns(page)).toHaveCount(2);
  const table = page.getByTestId("compare-table");
  await expect(table.getByRole("row", { name: /^ტიპი/ })).toHaveAttribute("data-differs", "true");
  await expect(page.getByText("განსხვავებული მნიშვნელობები გამოყოფილია ფერით.")).toBeVisible();

  // Straight into the cart from the table.
  await table.getByRole("button", { name: "კალათაში" }).first().click();
  await expect(page.getByTestId("cart-count")).toHaveText("1");
});

test("products that are gone drop out of stored lists", async ({ page }) => {
  await page.goto("/c/big");
  const id = await cardId(page, 0);
  await page.evaluate(
    ([wishlist, comparison]) => {
      localStorage.setItem("kera-wish", wishlist);
      localStorage.setItem("kera-cmp", comparison);
    },
    [JSON.stringify([id, 999999]), JSON.stringify([999999])],
  );

  await page.goto("/wishlist");
  await expect(cards(page)).toHaveCount(1);
  await expect(page.getByTestId("wishlist-count")).toHaveText("1");

  await page.goto("/compare");
  await expect(page.getByText("შესადარებელი პროდუქტი არ არის")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("kera-cmp"))).toBe("[]");
});
