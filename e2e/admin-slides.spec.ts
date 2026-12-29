import { expect, test, type Page } from "@playwright/test";
import { field, makeAdmin, register } from "./admin";
import { lit, sql } from "./db";

const unique = () => Math.random().toString(36).slice(2, 8);
const row = (page: Page, title: string) =>
  page.getByTestId("admin-slide").filter({ visible: true }).filter({ hasText: title });

// Slides are created hidden here: an active one would replace the home page's
// automatic offers for every test running at the same time. What visitors see
// of an active slide is covered by the database tests and checked by hand.
test("an admin adds, shows-as-hidden and deletes a home page slide", async ({ page }) => {
  const title = `სლაიდი ${unique()}`;
  const email = await register(page);
  await makeAdmin(page, email);
  await page.goto("/admin/slides");

  // An address outside the site is refused and nothing typed is lost.
  await field(page, "სათაური").fill(title);
  await field(page, "ზედა წარწერა").fill("აქცია");
  await field(page, "სად გადავიდეს").fill("https://evil.example/");
  await page.getByLabel("ჩანს საიტზე").uncheck();
  await page.getByRole("button", { name: "სლაიდის დამატება" }).click();
  await expect(page.getByRole("main")).toContainText("მისამართი საიტის შიგნით უნდა იყოს");
  await expect(field(page, "სათაური")).toHaveValue(title);
  await expect(page.getByLabel("ჩანს საიტზე")).not.toBeChecked();
  expect(sql(`select count(*) from public.slides where title = ${lit(title)}`)).toBe("0");

  await field(page, "სად გადავიდეს").fill("/c/big");
  await page.getByRole("button", { name: "სლაიდის დამატება" }).click();
  await expect(page.getByRole("status").filter({ hasText: title })).toBeVisible();
  await expect(row(page, title)).toHaveAttribute("data-active", "false");
  await expect(row(page, title)).toContainText("დამალულია");
  await expect(row(page, title)).toContainText("/c/big");
  expect(
    sql(
      `select active || '|' || href || '|' || label from public.slides where title = ${lit(title)}`,
    ),
  ).toBe("false|/c/big|აქცია");
  // The form starts clean for the next slide.
  await expect(field(page, "სათაური")).toHaveValue("");

  // Deleting asks first.
  await row(page, title).getByRole("button", { name: "წაშლა" }).click();
  await row(page, title).getByRole("button", { name: "დიახ, წაიშალოს" }).click();
  await expect(row(page, title)).toHaveCount(0);
  expect(sql(`select count(*) from public.slides where title = ${lit(title)}`)).toBe("0");
});

test("slides are out of reach for a customer", async ({ page }) => {
  await register(page);
  const response = await page.goto("/admin/slides");
  expect(response?.status()).toBe(404);
});
