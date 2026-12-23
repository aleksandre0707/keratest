import { expect, test, type Page } from "@playwright/test";
import { field, makeAdmin, register } from "./admin";
import { lit, sql } from "./db";

const unique = () => Math.random().toString(36).slice(2, 8).toUpperCase();
/** The value an "insert … returning" gives back; psql prints a status line after it. */
const returned = (query: string) => sql(query).split("\n")[0].trim();
const digits = (text: string | null) => Number((text ?? "").replace(/[^\d.]/g, ""));

// Removed afterwards, one by one: desktop and mobile runs share the database.
const codes: string[] = [];
const products: number[] = [];

test.afterAll(() => {
  if (codes.length > 0) {
    sql(`delete from public.promo_codes where code in (${codes.map(lit).join(",")})`);
  }
  if (products.length > 0) sql(`delete from public.products where id in (${products.join(",")})`);
});

async function signInAsAdmin(page: Page): Promise<string> {
  const email = await register(page);
  await makeAdmin(page, email);
  return email;
}

const promoRow = (page: Page, code: string) =>
  page.getByTestId("admin-promo").filter({ visible: true }).filter({ hasText: code });

/** Opens checkout with one expensive product and tries the code there. */
async function tryCodeAtCheckout(page: Page, code: string): Promise<number> {
  await page.goto("/c/big?sort=desc");
  const card = page.getByTestId("product-card").filter({ visible: true }).first();
  const href = (await card.getByRole("link").getAttribute("href"))!;
  const id = Number(href.match(/^\/p\/(\d+)-/)![1]);
  const price = Number(await card.getAttribute("data-price"));
  await page.evaluate(
    (value) => localStorage.setItem("kera-cart", value),
    JSON.stringify({ [id]: 1 }),
  );
  await page.goto("/checkout");
  await expect
    .poll(async () =>
      digits(await page.getByTestId("summary-total").filter({ visible: true }).textContent()),
    )
    .toBe(price);
  await page.getByLabel("პრომო-კოდი").fill(code);
  await page.getByRole("button", { name: "გამოყენება" }).click();
  await expect(page.locator("#promo-message")).not.toBeEmpty();
  return price;
}

test("an admin creates a promo code, customers can use it until it is switched off", async ({
  page,
}) => {
  await signInAsAdmin(page);
  const code = `E2E${unique()}`;
  codes.push(code);

  await page.goto("/admin/promos");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("პრომო-კოდები");

  // Bad input is explained and nothing is created.
  await field(page, "კოდი").fill(code.toLowerCase());
  await field(page, "ფასდაკლება, %").fill("95");
  await page.getByRole("button", { name: "კოდის შექმნა" }).click();
  await expect(page.getByText("პროცენტი 1-დან 90-მდე.")).toBeVisible();
  expect(sql(`select count(*) from public.promo_codes where code = ${lit(code)}`)).toBe("0");

  // Typed in lower case, stored in upper case.
  await field(page, "ფასდაკლება, %").fill("10");
  await field(page, "გამოყენების ლიმიტი").fill("5");
  await page.getByRole("button", { name: "კოდის შექმნა" }).click();
  await expect(page.getByRole("status").filter({ hasText: code })).toBeVisible();
  const row = promoRow(page, code);
  await expect(row).toContainText("−10%");
  await expect(row).toContainText("მოქმედებს");
  await expect(row).toContainText("გამოყენებულია 0 / 5");

  // The same code cannot be created twice.
  await field(page, "კოდი").fill(code);
  await field(page, "ფასდაკლება, %").fill("20");
  await page.getByRole("button", { name: "კოდის შექმნა" }).click();
  await expect(page.getByText("ასეთი კოდი უკვე არსებობს.")).toBeVisible();

  // It works at checkout.
  const price = await tryCodeAtCheckout(page, code.toLowerCase());
  await expect(page.getByTestId("summary-discount").filter({ visible: true })).toBeVisible();
  expect(
    digits(await page.getByTestId("summary-discount").filter({ visible: true }).textContent()),
  ).toBe(Math.round(price * 10) / 100);

  // Switched off, it stops working.
  await page.goto("/admin/promos");
  await promoRow(page, code).getByRole("button", { name: "გამორთვა" }).click();
  await expect(promoRow(page, code)).toContainText("გამორთული");
  await tryCodeAtCheckout(page, code);
  await expect(page.getByTestId("summary-discount")).toHaveCount(0);

  // An unused code can be deleted, after a second click.
  await page.goto("/admin/promos");
  await promoRow(page, code).getByRole("button", { name: "წაშლა" }).click();
  expect(sql(`select count(*) from public.promo_codes where code = ${lit(code)}`)).toBe("1");
  await promoRow(page, code).getByRole("button", { name: "დიახ, წაიშალოს" }).click();
  await expect(promoRow(page, code)).toHaveCount(0);
  expect(sql(`select count(*) from public.promo_codes where code = ${lit(code)}`)).toBe("0");
});

test("a used promo code can be switched off but not deleted", async ({ page }) => {
  await signInAsAdmin(page);
  const code = `E2E${unique()}`;
  codes.push(code);
  sql(
    `insert into public.promo_codes (code, amount, min_total, used) values (${lit(code)}, 50, 500, 2)`,
  );

  await page.goto("/admin/promos");
  const row = promoRow(page, code);
  await expect(row).toContainText("−50 ₾");
  await expect(row).toContainText("500 ₾-დან · გამოყენებულია 2");
  await expect(row.getByRole("button", { name: "გამორთვა" })).toBeVisible();
  await expect(row.getByRole("button", { name: "წაშლა" })).toHaveCount(0);
});

test("an admin publishes, hides and deletes a review", async ({ page, request }) => {
  const email = await signInAsAdmin(page);
  const tag = unique();
  const body = `ძალიან კმაყოფილი ვარ ${tag}`;
  const productId = Number(
    returned(
      `insert into public.products (category, sub, brand, model, price, slug, sort)
       values ('home', 'ჩაიდანი', 'Zzreview', ${lit(tag)}, 99, ${lit(`zzreview-${tag.toLowerCase()}`)}, 9999)
       returning id`,
    ),
  );
  products.push(productId);
  const reviewId = Number(
    returned(
      `insert into public.reviews (product_id, user_id, author, rating, body)
       values (${productId}, (select id from auth.users where email = ${lit(email)}), ${lit(`შემფასებელი ${tag}`)}, 4, ${lit(body)})
       returning id`,
    ),
  );
  const approved = () => sql(`select approved from public.reviews where id = ${reviewId}`);
  const card = () =>
    page.getByTestId("admin-review").filter({ visible: true }).filter({ hasText: tag });

  // It waits in the queue, counted on the tab.
  await page.goto("/admin/reviews");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შეფასებები");
  await expect(card()).toContainText("მოლოდინში");
  await expect(card()).toContainText(body);
  await expect(card()).toContainText(`Zzreview ${tag}`);
  await expect(
    page
      .getByRole("navigation", { name: "ადმინ-პანელი" })
      .filter({ visible: true })
      .getByRole("link", { name: /შეფასებები/ })
      .getByTestId("admin-badge"),
  ).toBeVisible();

  // Until it is published, shop visitors do not see it.
  const productPath = (await card().getByRole("link").getAttribute("href"))!;
  expect(productPath).toMatch(new RegExp(`^/p/${productId}-`));
  const publicPage = async () => (await request.get(productPath)).text();
  expect(await publicPage()).not.toContain(body);

  // Publishing takes it out of the queue and onto the product page at once.
  await card().getByRole("button", { name: "გამოქვეყნება" }).click();
  await expect(card()).toHaveCount(0);
  expect(approved()).toBe("t");
  await expect.poll(publicPage).toContain(body);

  // Hiding takes it off the product page again.
  await page.goto("/admin/reviews?status=approved");
  await expect(card()).toContainText("გამოქვეყნებული");
  await card().getByRole("button", { name: "დამალვა" }).click();
  await expect(card()).toHaveCount(0);
  expect(approved()).toBe("f");
  await expect.poll(publicPage).not.toContain(body);

  // Deleting asks first.
  await page.goto("/admin/reviews?status=all");
  await card().getByRole("button", { name: "წაშლა" }).click();
  expect(approved()).toBe("f");
  await card().getByRole("button", { name: "დიახ, წაიშალოს" }).click();
  await expect(card()).toHaveCount(0);
  expect(sql(`select count(*) from public.reviews where id = ${reviewId}`)).toBe("0");
});

test("promo codes and reviews are closed to everyone but admins", async ({ page, request }) => {
  for (const path of ["/admin/promos", "/admin/reviews"]) {
    expect((await request.get(path, { maxRedirects: 0 })).status()).not.toBe(200);
  }
  await register(page);
  for (const path of ["/admin/promos", "/admin/reviews"]) {
    expect((await page.goto(path))?.status()).toBe(404);
  }
});
