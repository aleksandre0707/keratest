import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { field, makeAdmin, register } from "./admin";
import { sql } from "./db";

const BRAND = "Zzphoto";
const created: number[] = [];
const unique = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const photos = (page: Page) => page.getByTestId("product-photo").filter({ visible: true });
const alert = (page: Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ visible: true });

test.afterAll(() => {
  // Each was hidden through the panel first, so no storefront cache still lists it.
  if (created.length > 0) sql(`delete from public.products where id in (${created.join(",")})`);
});

/** A real, plain-coloured PNG of the given size. */
function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const row = Buffer.alloc(1 + width * 3, 0x66);
  row[0] = 0; // filter: none
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

test("an admin uploads product photos and the shop shows them", async ({ page, request }) => {
  const model = `P${unique()}`;
  const email = await register(page);
  await makeAdmin(page, email);
  await page.goto("/admin/products/new");
  await expect(page.getByText("ფოტო ჯერ არ არის")).toBeVisible();

  // A large photo is scaled down in the browser and stored in the shop's bucket.
  const picker = page.getByLabel("ფოტოების ატვირთვა").filter({ visible: true });
  await picker.setInputFiles({
    name: "IMG_0001.png",
    mimeType: "image/png",
    buffer: png(2400, 1200),
  });
  await expect(photos(page)).toHaveCount(1);
  const image = photos(page).first().getByRole("img");
  const uploaded = (await image.getAttribute("src")) ?? "";
  expect(uploaded).toMatch(
    /\/storage\/v1\/object\/public\/product-images\/products\/[0-9a-f-]{36}\.webp$/,
  );
  expect(uploaded).not.toContain("IMG_0001");
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1600);
  const stored = await request.get(uploaded);
  expect(stored.status()).toBe(200);
  expect(stored.headers()["content-type"]).toBe("image/webp");

  // Something that only calls itself a picture is refused.
  await picker.setInputFiles({
    name: "fake.png",
    mimeType: "image/png",
    buffer: Buffer.from("<script>alert(1)</script> definitely not a picture"),
  });
  await expect(alert(page)).toContainText("ეს სურათი არ არის");
  await expect(photos(page)).toHaveCount(1);

  // A second photo by link; then it becomes the main one, and back.
  const byLink = "https://example.com/photo-by-link.jpg";
  await field(page, "ან დაამატეთ ბმულით").fill("http://example.com/plain-http.jpg");
  await page.getByRole("button", { name: "დამატება", exact: true }).click();
  await expect(alert(page)).toContainText("https://");
  await field(page, "ან დაამატეთ ბმულით").fill(byLink);
  await field(page, "ან დაამატეთ ბმულით").press("Enter");
  await expect(photos(page)).toHaveCount(2);
  await expect(page).toHaveURL(/\/admin\/products\/new$/);
  await page.getByRole("button", { name: "ფოტო 2: მთავარად" }).click();
  await expect(photos(page).first().getByRole("img")).toHaveAttribute("src", byLink);
  await page.getByRole("button", { name: "ფოტო 2: მთავარად" }).click();
  await expect(photos(page).first()).toContainText("მთავარი");
  await expect(photos(page).first().getByRole("img")).toHaveAttribute("src", uploaded);

  // Save: the uploaded photo is the main one, the linked one is in the gallery.
  await field(page, "კატეგორია").selectOption("clim");
  await field(page, "ტიპი").fill("გამათბობელი");
  await field(page, "ბრენდი").fill(BRAND);
  await field(page, "მოდელი").fill(model);
  await field(page, "ფასი, ₾").fill("555");
  await page.getByRole("button", { name: "პროდუქტის დამატება" }).click();
  await expect(page).toHaveURL(/\/admin\/products\/\d+\?saved=new$/);
  const id = Number(page.url().match(/products\/(\d+)/)?.[1]);
  created.push(id);
  expect(sql(`select image_url || '|' || images::text from public.products where id = ${id}`)).toBe(
    `${uploaded}|["${byLink}"]`,
  );
  await expect(photos(page)).toHaveCount(2);

  // The shop shows the uploaded photo.
  await page.getByRole("link", { name: "საიტზე ნახვა" }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${id}-`));
  await expect(
    page.locator(`main img[src="${uploaded}"]`).filter({ visible: true }).first(),
  ).toBeVisible();

  // Remove the linked photo and take the product off sale again.
  await page.goto(`/admin/products/${id}`);
  await page.getByRole("button", { name: "ფოტო 2: მოშორება" }).click();
  await field(page, "ჩანს საიტზე").uncheck();
  await page.getByRole("button", { name: "შენახვა", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "შენახულია" })).toBeVisible();
  expect(sql(`select images::text || '|' || active from public.products where id = ${id}`)).toBe(
    "[]|false",
  );
});

test("a signed-out visitor cannot write to the photo bucket", async ({ request }) => {
  // The same public settings the site itself runs with.
  const env = readFileSync(".env.local", "utf8");
  const setting = (name: string) => env.match(new RegExp(`^${name}=(.+)$`, "m"))?.[1].trim() ?? "";
  const base = setting("NEXT_PUBLIC_SUPABASE_URL");
  const key = setting("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  expect(key).not.toBe("");
  const response = await request.post(
    `${base}/storage/v1/object/product-images/products/intruder.png`,
    {
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "image/png" },
      data: png(4, 4),
    },
  );
  expect(response.ok()).toBe(false);
  expect(
    (
      await request.get(`${base}/storage/v1/object/public/product-images/products/intruder.png`)
    ).ok(),
  ).toBe(false);
});
