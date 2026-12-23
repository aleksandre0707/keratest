import { expect, test, type Page } from "@playwright/test";
import { field, makeAdmin, register } from "./admin";
import { lit, sql } from "./db";

const BRAND = "Zztest";
// Removed afterwards, one by one: desktop and mobile runs share the database.
const created: number[] = [];
const unique = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const rows = (page: Page) => page.getByTestId("admin-product").filter({ visible: true });
const cards = (page: Page) => page.getByTestId("product-card").filter({ visible: true });

test.afterAll(() => {
  // Each was hidden through the panel first, so no storefront cache still lists it.
  if (created.length > 0) sql(`delete from public.products where id in (${created.join(",")})`);
});

async function openNewProduct(page: Page) {
  const email = await register(page);
  await makeAdmin(page, email);
  await page.goto("/admin/products/new");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ახალი პროდუქტი");
}

async function fillBasics(page: Page, model: string) {
  await field(page, "კატეგორია").selectOption("clim");
  await field(page, "ტიპი").fill("გამათბობელი");
  await field(page, "ბრენდი").fill(BRAND);
  await field(page, "მოდელი").fill(model);
}

test("an admin adds a product, sells it, reprices it and hides it", async ({ page }) => {
  const model = `H${unique()}`;
  const name = `${BRAND} ${model}`;
  await openNewProduct(page);

  // Mistakes are named and nothing typed is lost.
  await fillBasics(page, model);
  await field(page, "მახასიათებლები").fill("სიმძლავრე 2000 ვტ");
  await page.getByRole("button", { name: "პროდუქტის დამატება" }).click();
  await expect(page.getByText("ჩაწერეთ ფასი.")).toBeVisible();
  await expect(page.getByText(/ხაზს აკლია/)).toBeVisible();
  await expect(page.getByText("გასასწორებელია 2 ველი")).toBeVisible();
  await expect(field(page, "მოდელი")).toHaveValue(model);

  await field(page, "ფასი, ₾").fill("777");
  await field(page, "თვითღირებულება, ₾").fill("500");
  await field(page, "მომწოდებლის ფასი, ₾").fill("480");
  await field(page, "მოკლე აღწერა").fill("2000 ვტ · თერმოსტატი");
  await field(page, "გარანტია").fill("3 წელი");
  await field(page, "მახასიათებლები").fill("სიმძლავრე: 2000 ვტ\nფერი: თეთრი");
  await field(page, "აღწერა").fill("სატესტო გამათბობლის აღწერა.");
  await page.getByRole("button", { name: "პროდუქტის დამატება" }).click();

  await expect(page).toHaveURL(/\/admin\/products\/\d+\?saved=new$/);
  await expect(page.getByRole("status").filter({ hasText: "პროდუქტი დაემატა." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const id = Number(page.url().match(/products\/(\d+)/)?.[1]);
  created.push(id);
  expect(
    sql(`select p.price || '|' || p.slug || '|' || c.cost || '|' || s.supplier_price
         from public.products p
         join public.product_costs c on c.product_id = p.id
         join public.product_supplier_prices s on s.product_id = p.id where p.id = ${id}`),
  ).toBe(`777.00|${`${BRAND}-${model}`.toLowerCase()}|500.00|480.00`);

  // It is on sale: page, facts and search — without the cost.
  await page.getByRole("link", { name: "საიტზე ნახვა" }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${id}-`));
  const main = page.getByRole("main");
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toContainText(
    model,
  );
  await expect(page.getByTestId("product-price").filter({ visible: true })).toContainText("777");
  await expect(main).toContainText("სიმძლავრე");
  await expect(main).toContainText("სატესტო გამათბობლის აღწერა.");
  await expect(main).toContainText("3 წელი");
  await expect(main).not.toContainText("500");
  await expect(main).not.toContainText("480");
  await page.goto(`/search?q=${model}`);
  await expect(cards(page)).toHaveCount(1);

  // Reprice from the list: the margin follows and the shop shows the new price at once.
  await page.goto(`/admin/products?q=${model}`);
  await expect(rows(page)).toHaveCount(1);
  const row = rows(page).first();
  await expect(row.getByTestId("product-margin")).toContainText("277");
  const save = row.getByRole("button", { name: /შენახვა/ });
  await expect(save).toBeDisabled();
  await row.getByLabel(`ფასი: ${name}`).fill("849");
  await expect(row.getByTestId("product-margin")).toContainText("349");
  await save.click();
  await expect(row.getByRole("button", { name: /შენახულია/ })).toBeVisible();
  await page.goto(`/search?q=${model}`);
  await expect(cards(page).first()).toContainText("849");

  // Hidden: gone from the shop, still in the panel under "hidden".
  await page.goto(`/admin/products?q=${model}`);
  await rows(page).first().getByLabel(`ჩანს საიტზე: ${name}`).uncheck();
  await rows(page)
    .first()
    .getByRole("button", { name: /შენახვა/ })
    .click();
  await expect(
    rows(page)
      .first()
      .getByRole("button", { name: /შენახულია/ }),
  ).toBeVisible();
  await page.goto(`/search?q=${model}`);
  await expect(cards(page)).toHaveCount(0);
  await page.goto(`/admin/products?view=hidden&q=${model}`);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("დამალულია");
});

test("the same brand and model cannot be added twice, and edits are saved", async ({ page }) => {
  const model = `D${unique()}`;
  await openNewProduct(page);
  await fillBasics(page, model);
  await field(page, "ფასი, ₾").fill("300");
  // Hidden from the start, so the shop never lists it.
  await field(page, "ჩანს საიტზე").uncheck();
  await page.getByRole("button", { name: "პროდუქტის დამატება" }).click();
  await expect(page).toHaveURL(/\/admin\/products\/\d+\?saved=new$/);
  await expect(page.getByText("დამალულია, საიტზე არ ჩანს")).toBeVisible();
  const id = Number(page.url().match(/products\/(\d+)/)?.[1]);
  created.push(id);

  // Edit: a sale price below the price is refused, a proper one is saved; the cost can be cleared.
  await field(page, "ძველი ფასი, ₾").fill("200");
  await page.getByRole("button", { name: "შენახვა", exact: true }).click();
  await expect(page.getByText("ძველი ფასი ახალზე მეტი უნდა იყოს.")).toBeVisible();
  await field(page, "ძველი ფასი, ₾").fill("399");
  await field(page, "მარაგი").selectOption("order");
  await field(page, "მიწოდების ვადა, დღე").fill("5");
  await page.getByRole("button", { name: "შენახვა", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "შენახულია" })).toBeVisible();
  expect(
    sql(
      `select old_price || '|' || stock_status || '|' || lead_days || '|' || active from public.products where id = ${id}`,
    ),
  ).toBe("399.00|order|5|false");
  expect(sql(`select count(*) from public.product_costs where product_id = ${id}`)).toBe("0");

  // The twin, in different letter case.
  await page.goto("/admin/products/new");
  await fillBasics(page, model.toLowerCase());
  await field(page, "ფასი, ₾").fill("300");
  await page.getByRole("button", { name: "პროდუქტის დამატება" }).click();
  await expect(page.getByText(`ეს ბრენდი და მოდელი უკვე არის (პროდუქტი №${id}).`)).toBeVisible();
  expect(
    sql(`select count(*) from public.products where lower(model) = ${lit(model.toLowerCase())}`),
  ).toBe("1");
});

test("product pages do not scroll sideways", async ({ page }) => {
  await openNewProduct(page);
  // The storefront's floating buttons stay out of the way of the save bar.
  await expect(page.getByRole("link", { name: "მოგვწერეთ WhatsApp-ზე" })).toBeHidden();
  for (const path of ["/admin/products/new", "/admin/products", "/admin/products/1"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      )
      .toBeLessThanOrEqual(0);
  }
});
