import { expect, test, type Page } from "@playwright/test";

// Next keeps the previous route mounted but hidden, so scope to what is visible.
const cards = (page: Page) => page.getByTestId("product-card").filter({ visible: true });
const digits = (text: string | null) => Number((text ?? "").replace(/[^\d.]/g, ""));
const amount = async (page: Page, testId: string) =>
  digits(await page.getByTestId(testId).filter({ visible: true }).textContent());

// Delivery defaults from the settings table (see supabase/migrations).
const FEE_TBILISI = 15;
const FEE_REGIONS = 30;
const FREE_FROM = 500;

type Picked = { id: number; price: number; href: string };

/** First product of a listing, with what its card says about it. */
async function pick(page: Page, listing: string): Promise<Picked> {
  await page.goto(listing);
  const card = cards(page).first();
  const href = (await card.getByRole("link").getAttribute("href"))!;
  return {
    href,
    id: Number(href.match(/^\/p\/(\d+)-/)![1]),
    price: Number(await card.getAttribute("data-price")),
  };
}

const pickExpensive = (page: Page) => pick(page, "/c/big?sort=desc");
const pickCheap = (page: Page) => pick(page, "/c/home?sort=asc");

/** Puts products straight into the stored cart, as an earlier visit would have. */
async function fillCart(page: Page, cart: Record<number, number>) {
  await page.evaluate((value) => localStorage.setItem("kera-cart", value), JSON.stringify(cart));
}

const uniquePhone = () => `5${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

async function fillCustomer(page: Page, phone: string, city?: string) {
  await page.getByLabel("სახელი და გვარი", { exact: true }).fill("ტესტ მყიდველი");
  await page.getByLabel("მობილური", { exact: true }).fill(phone);
  if (city) await page.getByLabel("ქალაქი", { exact: true }).fill(city);
  await page.getByLabel("მისამართი", { exact: true }).fill("რუსთაველის 1, ბინა 2");
}

const submit = (page: Page) => page.getByRole("button", { name: "შეკვეთის დადასტურება" });

test("adding from the product page opens the cart; quantity and removal work", async ({ page }) => {
  const product = await pickExpensive(page);
  await page.goto(product.href);

  const dialog = page.getByRole("dialog");
  // The first click can land before the page is interactive; a lost click adds nothing.
  await expect(async () => {
    await page.getByTestId("add-to-cart").click();
    await expect(dialog).toBeVisible({ timeout: 1500 });
  }).toPass();

  await expect(dialog.getByTestId("cart-line")).toHaveCount(1);
  await expect(page.getByTestId("cart-count")).toHaveText("1");
  expect(digits(await dialog.getByTestId("cart-subtotal").textContent())).toBe(product.price);

  await dialog.getByRole("button", { name: "მომატება" }).click();
  await expect(page.getByTestId("cart-count")).toHaveText("2");
  await expect
    .poll(async () => digits(await dialog.getByTestId("cart-subtotal").textContent()))
    .toBe(product.price * 2);

  await dialog.getByRole("button", { name: /^წაშლა/ }).click();
  await expect(dialog.getByText("კალათა ცარიელია")).toBeVisible();
  await expect(page.getByTestId("cart-count")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("adding from a card keeps the listing open and survives a reload", async ({ page }) => {
  await page.goto("/c/big");
  const url = page.url();

  await expect(async () => {
    await cards(page).first().getByTestId("quick-add").click();
    await expect(page.getByTestId("cart-count")).toBeVisible({ timeout: 1500 });
  }).toPass();

  expect(page.url()).toBe(url);
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.reload();
  await expect(page.getByTestId("cart-count")).toHaveText("1");

  await page.getByTestId("cart-button").click();
  await page.getByRole("dialog").getByRole("link", { name: "შეკვეთის გაფორმება" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByTestId("summary-line")).toHaveCount(1);
});

test("checkout with an empty cart sends the visitor back to the catalogue", async ({ page }) => {
  await page.goto("/checkout");
  await expect(page.getByRole("main").getByText("კალათა ცარიელია")).toBeVisible();
  await expect(submit(page)).toHaveCount(0);
});

test("checkout does not submit until required fields and consent are given", async ({ page }) => {
  const product = await pickExpensive(page);
  await fillCart(page, { [product.id]: 1 });
  await page.goto("/checkout");

  await expect.poll(() => amount(page, "summary-total")).toBe(product.price);
  await submit(page).click();

  await expect(page.getByLabel("სახელი და გვარი", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("მობილური", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("მისამართი", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByRole("checkbox")).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/checkout$/);
});

test("bank transfer order: free delivery, invoice number, cart emptied", async ({ page }) => {
  const product = await pickExpensive(page);
  expect(product.price).toBeGreaterThanOrEqual(FREE_FROM);
  await fillCart(page, { [product.id]: 1 });
  await page.goto("/checkout");

  await fillCustomer(page, uniquePhone());
  await expect(page.getByTestId("summary-delivery")).toHaveText("უფასო");
  expect(await amount(page, "summary-total")).toBe(product.price);
  await page.getByRole("checkbox").check();
  await submit(page).click();

  await expect(page).toHaveURL(/\/order\/K-\d+\?placed=1$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შეკვეთა მიღებულია");
  await expect(page.getByTestId("order-number")).toHaveText(/^K-\d+$/);
  await expect(page.getByTestId("invoice-number")).toHaveText(/№\s*\S+/);
  await expect(page.getByTestId("order-delivery")).toHaveText("უფასო");
  // The total on the order comes from the database, not from the form.
  expect(await amount(page, "order-total")).toBe(product.price);
  await expect(page.getByTestId("cart-count")).toHaveCount(0);

  // Reloading the confirmation keeps showing the order.
  await page.reload();
  await expect(page.getByTestId("order-number")).toHaveText(/^K-\d+$/);
});

test("small order: delivery fee follows the city; installment leads to the bank", async ({
  page,
}) => {
  const product = await pickCheap(page);
  expect(product.price + FEE_REGIONS).toBeLessThan(FREE_FROM);
  await fillCart(page, { [product.id]: 2 });
  await page.goto("/checkout");

  const subtotal = product.price * 2;
  await fillCustomer(page, uniquePhone());
  await expect.poll(() => amount(page, "summary-delivery")).toBe(FEE_TBILISI);
  await page.getByLabel("ქალაქი", { exact: true }).fill("ქუთაისი");
  await expect.poll(() => amount(page, "summary-delivery")).toBe(FEE_REGIONS);
  expect(await amount(page, "summary-total")).toBe(subtotal + FEE_REGIONS);

  await page.locator('input[name="payment"][value^="განვადება"]').first().check();
  await expect(page.getByLabel(/^კომპანია/)).toHaveCount(0);
  await page.getByRole("checkbox").check();
  await submit(page).click();

  await expect(page).toHaveURL(/\/order\/K-\d+\?placed=1$/);
  expect(await amount(page, "order-subtotal")).toBe(subtotal);
  expect(await amount(page, "order-delivery")).toBe(FEE_REGIONS);
  expect(await amount(page, "order-total")).toBe(subtotal + FEE_REGIONS);
  await expect(page.getByTestId("invoice-number")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /გვერდზე გადასვლა$/ })).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
});

test("an unknown promo code is refused and changes nothing", async ({ page }) => {
  const product = await pickExpensive(page);
  await fillCart(page, { [product.id]: 1 });
  await page.goto("/checkout");

  await expect.poll(() => amount(page, "summary-total")).toBe(product.price);
  await page.getByLabel("პრომო-კოდი").fill("no-such-code");
  await page.getByRole("button", { name: "გამოყენება" }).click();

  await expect(page.locator("#promo-message")).not.toBeEmpty();
  await expect(page.getByTestId("summary-discount")).toHaveCount(0);
  expect(await amount(page, "summary-total")).toBe(product.price);
});

test("an order opens only with its number and the phone it was placed with", async ({
  page,
  context,
}) => {
  const product = await pickExpensive(page);
  await fillCart(page, { [product.id]: 1 });
  await page.goto("/checkout");
  const phone = uniquePhone();
  await fillCustomer(page, phone);
  await page.getByRole("checkbox").check();
  await submit(page).click();
  await expect(page).toHaveURL(/\/order\/K-\d+\?placed=1$/);
  const number = (await page.getByTestId("order-number").textContent())!;

  // Another browser: no cookie, so the order page asks who is looking.
  await context.clearCookies();
  await page.goto(`/order/${number}`);
  await expect(page.getByTestId("order-number")).toHaveCount(0);
  await expect(page.getByLabel("შეკვეთის ნომერი")).toHaveValue(number);

  await page.goto("/track");
  await page.getByLabel("შეკვეთის ნომერი").fill(number);
  await page.getByLabel("ტელეფონი").fill("599000000");
  await page.getByRole("button", { name: "სტატუსის ნახვა" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "ვერ მოიძებნა" })).toBeVisible();

  // Lower case and without the dash still finds it; the phone may carry a prefix.
  await page.getByLabel("შეკვეთის ნომერი").fill(number.toLowerCase().replace("-", ""));
  await page.getByLabel("ტელეფონი").fill(`+995 ${phone}`);
  await page.getByRole("button", { name: "სტატუსის ნახვა" }).click();
  await expect(page).toHaveURL(new RegExp(`/order/${number}$`));
  await expect(page.getByTestId("order-number")).toHaveText(number);
  await expect(page.getByTestId("order-status")).toBeVisible();
});

test("information pages exist and unknown ones are real 404s", async ({ page }) => {
  const response = await page.goto("/page/terms");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("წესები და პირობები");

  const missing = await page.goto("/page/no-such-page");
  expect(missing?.status()).toBe(404);
});

for (const path of ["/checkout", "/track", "/page/delivery"]) {
  test(`${path} does not scroll sideways`, async ({ page }) => {
    await page.goto("/");
    await fillCart(page, { 1: 1, 2: 1 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (path === "/checkout") await expect(page.getByTestId("summary-line").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
