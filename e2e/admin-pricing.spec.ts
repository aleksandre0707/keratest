import { expect, test, type Page } from "@playwright/test";
import { makeAdmin, register } from "./admin";
import { lit, sql } from "./db";

const BRAND = "Zzimport";
// Removed afterwards, one by one: desktop and mobile runs share the database.
const created: number[] = [];
const unique = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const alert = (page: Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ visible: true });
const csv = (text: string) => ({
  name: "products.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(text),
});

test.afterAll(() => {
  if (created.length > 0) sql(`delete from public.products where id in (${created.join(",")})`);
});

async function openPricing(page: Page) {
  const email = await register(page);
  await makeAdmin(page, email);
  await page.goto("/admin/pricing");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ფასები და იმპორტი");
}

test("the markup preview shows new prices and needs a confirmation", async ({ page }) => {
  await openPricing(page);
  // Prices are only previewed here: applying would reprice seed products that
  // other tests are using at the same moment. The database function has its own tests.
  const [name, supplier] = sql(
    `select p.brand || ' ' || p.model || '|' || s.supplier_price
     from public.products p join public.product_supplier_prices s on s.product_id = p.id
     where p.category = 'bi' order by p.id limit 1`,
  ).split("|");
  const expected = Math.ceil((Number(supplier) * 1.1 + 5) / 10) * 10 - 1;

  await page.getByLabel("კატეგორია", { exact: true }).selectOption("bi");
  await page.getByLabel("ნამატი, %").fill("10");
  await page.getByLabel("+ ფიქსირებული, ₾").fill("5");
  const row = page.getByTestId("markup-row").filter({ hasText: name }).first();
  await expect(row.locator("td").last()).toHaveText(
    new RegExp(`^${expected.toLocaleString("en").replace(",", "\\s?")}\\s*₾$`),
  );
  await expect(page.getByTestId("markup-summary")).toContainText("პროდუქტზე");

  const apply = page.getByRole("button", { name: "ფასების განახლება" });
  await expect(apply).toBeDisabled();
  await page.getByLabel(/ვადასტურებ/).check();
  await expect(apply).toBeEnabled();
  // Changing the numbers withdraws the confirmation.
  await page.getByLabel("ნამატი, %").fill("12");
  await expect(apply).toBeDisabled();

  const width = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(width[0]).toBeLessThanOrEqual(width[1]);
});

test("an admin imports products from CSV, then updates them and exports the catalogue", async ({
  page,
}) => {
  const model = `I${unique()}`;
  await openPricing(page);
  const picker = page.getByLabel("CSV ფაილი");
  const preview = page.getByTestId("import-preview").filter({ visible: true });

  // Not a product list at all.
  await picker.setInputFiles(csv("name,amount\nx,1\n"));
  await expect(alert(page)).toContainText("brand");
  await expect(preview).toHaveCount(0);

  // One good new product, one line that cannot be used.
  await picker.setInputFiles(
    csv(
      "\ufeffbrand;model;category;sub;price;old_price;supplier_price;cost;stock_status;warranty;specs\n" +
        `${BRAND};${model};home;მტვერსასრუტი;459,50;520;400;380;order;2 წელი;სიმძლავრე: 2000 ვტ | ფერი: შავი\n` +
        `${BRAND};${model}-BAD;toys;x;10;;;;;;\n`,
    ),
  );
  await expect(preview).toContainText("განახლდება: 0");
  await expect(preview).toContainText("დაემატება: 1");
  await expect(preview).toContainText("გამოტოვდება: 1");
  await expect(page.getByTestId("import-issue").filter({ visible: true })).toContainText("ხაზი 3");
  expect(
    sql(
      `select count(*) from public.products where brand = ${lit(BRAND)} and model like ${lit(`${model}%`)}`,
    ),
  ).toBe("0");

  await page.getByRole("button", { name: "იმპორტი (1)" }).click();
  await expect(page.getByRole("status").filter({ hasText: "იმპორტი დასრულდა" })).toContainText(
    "განახლდა 0, დაემატა 1, გამოტოვდა 1",
  );
  const stored = () =>
    sql(
      `select p.id || '|' || p.category || '|' || p.sub || '|' || p.price || '|' || p.old_price || '|' ||
              p.stock_status || '|' || p.warranty || '|' || jsonb_array_length(p.specs) || '|' || c.cost || '|' || s.supplier_price
       from public.products p
       join public.product_costs c on c.product_id = p.id
       join public.product_supplier_prices s on s.product_id = p.id
       where p.brand = ${lit(BRAND)} and p.model = ${lit(model)}`,
    );
  const first = stored();
  const id = Number(first.split("|")[0]);
  created.push(id);
  // Keep it out of the shop: other tests browse the catalogue meanwhile.
  sql(`update public.products set active = false where id = ${id}`);
  expect(first).toBe(`${id}|home|მტვერსასრუტი|459.50|520.00|order|2 წელი|2|380.00|400.00`);
  // Supplier price and cost never reach the public product row.
  expect(
    sql(
      `select to_jsonb(p) ?| array['cost','supplier_price'] from public.products p where id = ${id}`,
    ),
  ).toBe("f");

  // Same product again, different letter case: only the filled cell changes.
  await picker.setInputFiles(
    csv(`brand,model,price,warranty\n${BRAND.toLowerCase()},${model.toLowerCase()},499,\n`),
  );
  await expect(preview).toContainText("განახლდება: 1");
  await expect(preview).toContainText("დაემატება: 0");
  await page.getByRole("button", { name: "იმპორტი (1)" }).click();
  await expect(page.getByRole("status").filter({ hasText: "იმპორტი დასრულდა" })).toContainText(
    "განახლდა 1, დაემატა 0",
  );
  expect(stored()).toBe(`${id}|home|მტვერსასრუტი|499.00|520.00|order|2 წელი|2|380.00|400.00`);
  expect(
    sql(
      `select count(*) from public.products where brand ilike ${lit(BRAND)} and model ilike ${lit(model)}`,
    ),
  ).toBe("1");

  // The export has the product, with its cost, in the columns the import reads.
  const file = await page.request.get("/admin/pricing/export");
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"]).toContain("text/csv");
  const body = await file.text();
  expect(body.split("\r\n")[0]).toBe(
    "\ufeffcategory,sub,brand,model,note,price,old_price,supplier_price,cost,stock_status,lead_days,warranty,image_url,description,specs",
  );
  expect(body).toContain(
    `home,მტვერსასრუტი,${BRAND},${model},,499,520,400,380,order,,2 წელი,,,სიმძლავრე: 2000 ვტ | ფერი: შავი`,
  );

  const width = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(width[0]).toBeLessThanOrEqual(width[1]);
});

test("the pricing page and the export are closed to everyone but admins", async ({
  page,
  request,
}) => {
  expect((await request.get("/admin/pricing/export", { maxRedirects: 0 })).status()).not.toBe(200);
  await register(page);
  const response = await page.goto("/admin/pricing");
  expect(response?.status()).toBe(404);
  const file = await page.request.get("/admin/pricing/export");
  expect(file.status()).toBe(404);
  expect(await file.text()).not.toContain("category,");
});
