import { expect, test, type Page } from "@playwright/test";
import { makeAdmin, register } from "./admin";
import { lit, sql } from "./db";

const created: number[] = [];
test.afterAll(() => {
  if (created.length > 0) sql(`delete from public.products where id in (${created.join(",")})`);
});

test("every response carries the security headers", async ({ request }) => {
  for (const path of ["/", "/c/big", "/no-such-page", "/api/cart?ids=1", "/robots.txt"]) {
    const headers = (await request.get(path)).headers();
    const policy = headers["content-security-policy"] ?? "";
    expect(policy, path).toContain("default-src 'self'");
    expect(policy, path).toContain("frame-ancestors 'none'");
    expect(policy, path).toContain("object-src 'none'");
    expect(policy, path).toContain("form-action 'self'");
    expect(policy, path).not.toContain("unsafe-eval");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"], path).toContain("camera=()");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});

test("the policy does not get in the shop's own way", async ({ page }) => {
  // Anything the policy blocks is reported in the console.
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (/content security policy|refused to/i.test(message.text())) blocked.push(message.text());
  });
  page.on("pageerror", (error) => blocked.push(error.message));

  await page.goto("/");
  await page.goto("/c/big");
  const card = page.getByTestId("product-card").filter({ visible: true }).first();
  const href = (await card.getByRole("link").getAttribute("href"))!;
  const id = Number(href.match(/^\/p\/(\d+)-/)![1]);
  await page.goto(href);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  await page.evaluate(
    (value) => localStorage.setItem("kera-cart", value),
    JSON.stringify({ [id]: 1 }),
  );
  for (const path of [
    "/cart",
    "/checkout",
    "/compare",
    "/wishlist",
    "/request",
    "/login",
    "/track",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  }
  // The admin panel too, with its uploads and previews.
  const email = await register(page);
  await makeAdmin(page, email);
  for (const path of [
    "/admin/orders",
    "/admin/products",
    "/admin/pricing",
    "/admin/stats?m=all",
    "/admin/settings",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  }
  expect(blocked).toEqual([]);
});

// A valid 1×1 PNG.
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const photos = (page: Page) => page.getByTestId("product-photo").filter({ visible: true });
const objectName = (url: string) => url.slice(url.indexOf("/product-images/") + 16);

test("unused photos are removed from storage, used and fresh ones are kept", async ({
  page,
  request,
}, testInfo) => {
  // The clean-up covers the whole bucket, which both projects share.
  test.skip(testInfo.project.name !== "desktop", "the photo bucket is shared between projects");

  const email = await register(page);
  await makeAdmin(page, email);
  await page.goto("/admin/products/new");
  const picker = page.getByLabel("ფოტოების ატვირთვა").filter({ visible: true });
  for (const name of ["a.png", "b.png", "c.png"]) {
    await picker.setInputFiles({ name, mimeType: "image/png", buffer: PIXEL });
    await expect(photos(page)).toHaveCount(["a.png", "b.png", "c.png"].indexOf(name) + 1);
  }
  const [orphan, used, fresh] = await photos(page)
    .getByRole("img")
    .evaluateAll((images) => images.map((image) => (image as HTMLImageElement).src));

  // One photo belongs to a (hidden) product; two are left over, one of them from just now.
  const tag = Math.random().toString(36).slice(2, 8);
  created.push(
    Number(
      sql(
        `insert into public.products (category, sub, brand, model, price, slug, active, image_url)
         values ('home', 'ჩაიდანი', 'Zzclean', ${lit(tag)}, 99, ${lit(`zzclean-${tag}`)}, false, ${lit(used)})
         returning id`,
      ).split("\n")[0],
    ),
  );
  sql(`update storage.objects set created_at = now() - interval '2 days'
       where bucket_id = 'product-images' and name in (${lit(objectName(orphan))}, ${lit(objectName(used))})`);

  await page.goto("/admin/settings");
  const summary = page.getByTestId("unused-images").filter({ visible: true });
  await expect(summary).toContainText("ფოტო ·");
  await page.getByRole("button", { name: "წაშლა", exact: true }).click();
  // Nothing happens until it is confirmed.
  expect((await request.get(orphan)).status()).toBe(200);
  await page.getByRole("button", { name: /^დიახ, წაიშალოს \d+ ფოტო$/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "წაიშალა" })).toBeVisible();
  await expect(summary).toHaveText("გამოუყენებელი ფოტო არ არის.");

  expect((await request.get(orphan)).status()).not.toBe(200);
  expect((await request.get(used)).status()).toBe(200);
  expect((await request.get(fresh)).status()).toBe(200);
});
