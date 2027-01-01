import { expect, test } from "@playwright/test";
import { field, makeAdmin, register } from "./admin";
import { sql } from "./db";

const returned = (query: string) => sql(query).split("\n")[0].trim();
const unique = () => Math.random().toString(36).slice(2, 8).toUpperCase();

// Removed afterwards: desktop and mobile runs share the database.
const products: number[] = [];
const runs: number[] = [];

test.afterAll(() => {
  if (runs.length > 0) sql(`delete from public.price_sync_runs where id in (${runs.join(",")})`);
  if (products.length > 0) sql(`delete from public.products where id in (${products.join(",")})`);
});

test("the admin sees what the price check did and sets a product's source", async ({ page }) => {
  const model = `SYNC-${unique()}`;
  // Hidden, so the storefront of parallel tests never shows it.
  const id = Number(
    returned(
      `insert into public.products (category, sub, brand, model, price, active) values ('big', 'მაცივარი', 'Synctest', '${model}', 1000, false) returning id`,
    ),
  );
  products.push(id);
  const run = Number(
    returned(
      `insert into public.price_sync_runs (checked, changed, held, failed) values (7, 1, 0, 0) returning id`,
    ),
  );
  runs.push(run);
  sql(
    `insert into public.price_sync_log (run_id, product_id, kind, old_price, new_price) values (${run}, ${id}, 'price', 1200, 1000)`,
  );

  const email = await register(page);
  await makeAdmin(page, email);

  await page.goto("/admin/price-sync");
  await expect(page.getByRole("heading", { level: 1, name: "ფასების განახლება" })).toBeVisible();
  const entry = page.getByTestId("sync-entry").filter({ hasText: model });
  await expect(entry).toContainText("ფასი შეიცვალა");
  await expect(entry).toContainText("1 200 ₾ → 1 000 ₾ (−17%)");
  await expect(page.getByTestId("sync-run").first()).toBeVisible();

  // The source link is set in the product editor and only the two shops are accepted.
  await page.goto(`/admin/products/${id}`);
  const source = field(page, "წყაროს ბმული (ფასის ავტომატური განახლება)");
  await source.fill("https://example.com/fridge");
  await page.getByRole("button", { name: "შენახვა" }).first().click();
  await expect(page.getByText("ჩასვით პროდუქტის გვერდის ბმული")).toBeVisible();

  await source.fill(`https://ee.ge/macivari/${model.toLowerCase()}-p1`);
  await page.getByRole("button", { name: "შენახვა" }).first().click();
  await expect
    .poll(() => returned(`select url from public.product_sources where product_id = ${id}`))
    .toBe(`https://ee.ge/macivari/${model.toLowerCase()}-p1`);

  // Clearing the field hands the price back to the admin.
  await page.reload();
  await field(page, "წყაროს ბმული (ფასის ავტომატური განახლება)").fill("");
  await page.getByRole("button", { name: "შენახვა" }).first().click();
  await expect
    .poll(() => returned(`select count(*) from public.product_sources where product_id = ${id}`))
    .toBe("0");
});

test("the price check page is closed to buyers", async ({ page }) => {
  await register(page);
  const response = await page.goto("/admin/price-sync");
  expect(response?.status()).toBe(404);
});
