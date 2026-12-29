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

// A 1×1 PNG: enough for the server, which reads the format from the bytes.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("an admin uploads a slide picture, edits the slide, and deleting removes the file", async ({
  page,
}) => {
  const title = `ფოტოიანი ${unique()}`;
  const email = await register(page);
  await makeAdmin(page, email);
  await page.goto("/admin/slides");

  // Something that is not a picture is refused, whatever its name says.
  // Retried: a file chosen before the form's script has loaded is not seen.
  await expect(async () => {
    await page.locator('input[type="file"]').setInputFiles({
      name: "fake.png",
      mimeType: "image/png",
      buffer: Buffer.from("<script>alert(1)</script>"),
    });
    await expect(page.getByRole("alert").filter({ hasText: "ეს სურათი არ არის" })).toBeVisible({
      timeout: 3000,
    });
  }).toPass();
  await expect(field(page, "ან სურათის ბმული")).toHaveValue("");

  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "banner.png", mimeType: "image/png", buffer: PNG });
  await expect(field(page, "ან სურათის ბმული")).toHaveValue(
    /\/storage\/v1\/object\/public\/product-images\/slides\/[0-9a-f-]{36}\.png$/,
  );
  const url = await field(page, "ან სურათის ბმული").inputValue();
  const path = url.slice(url.indexOf("slides/"));
  const stored = () =>
    sql(
      `select count(*) from storage.objects where bucket_id = 'product-images' and name = ${lit(path)}`,
    );
  expect(stored()).toBe("1");

  await field(page, "სათაური").fill(title);
  await field(page, "სად გადავიდეს").fill("/c/home");
  await page.getByLabel("ჩანს საიტზე").uncheck();
  await page.getByRole("button", { name: "სლაიდის დამატება" }).click();
  await expect(row(page, title)).toBeVisible();
  expect(sql(`select image_url from public.slides where title = ${lit(title)}`)).toBe(url);

  // Edit: the form arrives filled in and saves over the same slide.
  await row(page, title)
    .getByRole("link", { name: /შეცვლა/ })
    .click();
  await expect(page).toHaveURL(/\/admin\/slides\?edit=\d+$/);
  await expect(page.getByTestId("slide-editing")).toContainText(title);
  await expect(field(page, "სათაური")).toHaveValue(title);
  await expect(field(page, "სად გადავიდეს")).toHaveValue("/c/home");
  await expect(field(page, "ან სურათის ბმული")).toHaveValue(url);
  await expect(page.getByLabel("ჩანს საიტზე")).not.toBeChecked();

  const renamed = `${title} v2`;
  await field(page, "სათაური").fill(renamed);
  await field(page, "ქვედა ტექსტი").fill("ახალი ტექსტი");
  await page.getByRole("button", { name: "ცვლილების შენახვა" }).click();
  await expect(page.getByRole("status").filter({ hasText: "შენახულია" })).toBeVisible();
  await expect(row(page, renamed)).toContainText("ახალი ტექსტი");
  expect(
    sql(
      `select count(*) || '|' || max(note) || '|' || bool_or(active) from public.slides where title like ${lit(`${title}%`)}`,
    ),
  ).toBe("1|ახალი ტექსტი|false");

  // Deleting the slide takes its uploaded picture with it.
  await row(page, renamed).getByRole("button", { name: "წაშლა" }).click();
  await row(page, renamed).getByRole("button", { name: "დიახ, წაიშალოს" }).click();
  await expect(row(page, renamed)).toHaveCount(0);
  await expect.poll(stored).toBe("0");
});
