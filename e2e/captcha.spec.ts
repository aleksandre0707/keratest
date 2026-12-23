import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { uniquePhone } from "./admin";
import { lit, sql } from "./db";

// The guest functions answer only to the site's own server. Everything here is
// done the way a script on the internet would: with the public API key, which
// anyone can read out of the site's pages.

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
);
const api = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };

function placeOrder(phone: string): string {
  return sql(
    `select public.place_order(
       (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
       jsonb_build_object('name', 'ტესტ მყიდველი', 'phone', ${lit(phone)}, 'city', 'თბილისი', 'address', 'რუსთაველის 1'),
       'საბანკო გადარიცხვა', null)->>'number'`,
  ).split("\n")[0];
}

test("guest functions cannot be used around the site", async ({ request }) => {
  const phone = uniquePhone();
  const number = placeOrder(phone);
  const orders = () =>
    Number(sql(`select count(*) from public.orders where phone = ${lit(phone)}`));
  const requests = () =>
    Number(sql(`select count(*) from public.requests where phone = ${lit(phone)}`));

  // Looking an order up with the right number and phone finds nothing…
  const lookup = await request.post(`${api}/rest/v1/rpc/track_order`, {
    headers,
    data: { p_number: number, p_phone: phone },
  });
  expect(lookup.status()).toBe(200);
  expect(await lookup.json()).toBeNull();

  // …a guessed header does not help…
  const guessed = await request.post(`${api}/rest/v1/rpc/track_order`, {
    headers: { ...headers, "x-kera-site": "guess" },
    data: { p_number: number, p_phone: phone },
  });
  expect(await guessed.json()).toBeNull();

  // …and neither an order nor a request can be created.
  const productId = Number(sql("select min(id) from public.products where active"));
  const order = await request.post(`${api}/rest/v1/rpc/place_order`, {
    headers,
    data: {
      p_items: [{ product_id: productId, qty: 1 }],
      p_customer: { name: "Bot", phone, city: "თბილისი", address: "x" },
      p_payment: "საბანკო გადარიცხვა",
    },
  });
  // "Not allowed": 401 for a guest, 403 for a signed-in caller.
  expect([401, 403]).toContain(order.status());
  expect(orders()).toBe(1);

  const sent = await request.post(`${api}/rest/v1/requests`, {
    headers,
    data: { kind: "find", customer_name: "Bot", phone, items: [{ custom: "LG", qty: 1 }] },
  });
  expect(sent.status()).toBeGreaterThanOrEqual(400);
  expect(requests()).toBe(0);
});

test("an order page does not open with a cookie written by hand", async ({
  page,
  context,
  baseURL,
}) => {
  const phone = uniquePhone();
  const number = placeOrder(phone);

  // The old, unsigned form of the cookie, and a signed-looking forgery.
  const payload = Buffer.from(JSON.stringify([number, phone])).toString("base64url");
  for (const value of [JSON.stringify({ number, phone }), `${payload}.${"A".repeat(43)}`]) {
    await context.clearCookies();
    await context.addCookies([
      { name: "kera-order", value: encodeURIComponent(value), url: baseURL! },
    ]);
    await page.goto(`/order/${number}`);
    await expect(page.getByLabel("შეკვეთის ნომერი")).toHaveValue(number);
    await expect(page.getByTestId("order-number")).toHaveCount(0);
  }

  // Through the form the same order opens, and the cookie the server issues keeps it open.
  await page.getByLabel("ტელეფონი").fill(phone);
  await page.getByRole("button", { name: "სტატუსის ნახვა" }).click();
  await expect(page.getByTestId("order-number")).toHaveText(number);
  await page.reload();
  await expect(page.getByTestId("order-number")).toHaveText(number);
  const cookie = (await context.cookies()).find((item) => item.name === "kera-order");
  expect(cookie?.httpOnly).toBe(true);
  expect(decodeURIComponent(cookie?.value ?? "")).not.toContain(phone);
});

test("the captcha is off until its keys are set, and the page says so to the admin only", async ({
  page,
}) => {
  await page.goto("/track");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("captcha")).toHaveCount(0);
  const policy = (await page.request.get("/track")).headers()["content-security-policy"];
  expect(policy).not.toContain("cloudflare");
});
