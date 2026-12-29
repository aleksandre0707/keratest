import { expect, test, type Page } from "@playwright/test";
import { makeAdmin, register } from "./admin";
import { lit, sql } from "./db";

// Each project gets a month of its own, long before the shop opened, so its
// numbers are exact whatever else is in the database.
const MONTHS: Record<string, { month: string; label: string; eve: string }> = {
  desktop: { month: "2021-03", label: "მარტი 2021", eve: "2021-02-28" },
  "mobile-390": { month: "2021-04", label: "აპრილი 2021", eve: "2021-03-31" },
};
const tags: string[] = [];

test.afterAll(() => {
  for (const tag of tags) sql(`delete from public.orders where number like ${lit(`ZS-${tag}-%`)}`);
});

type Line = { name: string; qty: number; price: number; cost: number | null };

function addOrder(
  number: string,
  createdAt: string,
  order: { status: string; payment: string; discount?: number; fee?: number; name?: string },
  line: Line,
) {
  const subtotal = line.qty * line.price;
  const total = subtotal - (order.discount ?? 0) + (order.fee ?? 0);
  sql(`
    with o as (
      insert into public.orders (number, status, payment, customer_name, phone, subtotal, discount, delivery_fee, total, created_at, seen)
      values (${lit(number)}, ${lit(order.status)}, ${lit(order.payment)}, ${lit(order.name ?? "სტატისტიკის ტესტი")}, '555000000',
              ${subtotal}, ${order.discount ?? 0}, ${order.fee ?? 0}, ${total}, ${lit(createdAt)}, true)
      returning id
    ), i as (
      insert into public.order_items (order_id, name, qty, price)
      select id, ${lit(line.name)}, ${line.qty}, ${line.price} from o returning id
    )
    insert into public.order_item_costs (order_item_id, cost)
    select id, ${line.cost ?? 0} from i where ${line.cost === null ? "false" : "true"}`);
}

const stat = (page: Page, label: string) =>
  page.getByTestId("stat").filter({ visible: true }).filter({ hasText: label });

test("statistics add up a month's sales, and export them", async ({ page }, testInfo) => {
  const { month, label, eve } = MONTHS[testInfo.project.name];
  const tag = Math.random().toString(36).slice(2, 8).toUpperCase();
  tags.push(tag);
  const alpha = `Zzstat Alpha ${tag}`;

  addOrder(
    `ZS-${tag}-A`,
    `${month}-05T10:00:00Z`,
    { status: "paid", payment: "საბანკო გადარიცხვა", name: "=SUM(1)" },
    { name: alpha, qty: 1, price: 1000, cost: 800 },
  );
  addOrder(
    `ZS-${tag}-B`,
    `${month}-05T12:00:00Z`,
    { status: "awaiting_payment", payment: "განვადება — თიბისი", discount: 40, fee: 15 },
    { name: `Zzstat Beta ${tag}`, qty: 2, price: 200, cost: 150 },
  );
  // Half past midnight in Tbilisi on the 1st, still the day before in UTC.
  addOrder(
    `ZS-${tag}-D`,
    `${eve}T20:30:00Z`,
    { status: "new", payment: "განვადება — კრედო" },
    { name: `Zzstat Gamma ${tag}`, qty: 1, price: 300, cost: null },
  );
  // Cancelled orders are not sales.
  addOrder(
    `ZS-${tag}-C`,
    `${month}-06T10:00:00Z`,
    { status: "cancelled", payment: "საბანკო გადარიცხვა" },
    { name: `Zzstat Cancelled ${tag}`, qty: 1, price: 5000, cost: 1 },
  );

  const email = await register(page);
  await makeAdmin(page, email);

  // Opens on the current month; the period is chosen from the list.
  await page.goto("/admin/stats");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("სტატისტიკა");
  await page.getByLabel("პერიოდი").filter({ visible: true }).selectOption({ label });
  await expect(page).toHaveURL(new RegExp(`/admin/stats\\?m=${month}$`));

  await expect(stat(page, "შემოსავალი")).toContainText("1 675 ₾");
  await expect(stat(page, "შემოსავალი")).toContainText("3 შეკვეთა · მიწოდება 15 ₾");
  await expect(stat(page, "მიღებული")).toContainText("1 000 ₾");
  await expect(stat(page, "მიღებული")).toContainText("675 ₾ მოლოდინში");
  // 200 on the first order, 2 × 50 − 40 discount on the second; the third has no cost.
  await expect(stat(page, "მოგება")).toContainText("260 ₾");
  await expect(stat(page, "მოგება")).toContainText("1 პოზიციას თვითღირებულება აკლია");
  await expect(stat(page, "მარჟა")).toContainText("19%");

  const payments = page.getByTestId("stat-payment").filter({ visible: true });
  await expect(payments).toHaveCount(2);
  await expect(payments.nth(0)).toContainText("საბანკო გადარიცხვა");
  await expect(payments.nth(0)).toContainText("1 შეკვეთა · 1 000 ₾");
  await expect(payments.nth(1)).toContainText("განვადება");
  await expect(payments.nth(1)).toContainText("2 შეკვეთა · 675 ₾");

  const top = page.getByTestId("stat-product").filter({ visible: true });
  await expect(top).toHaveCount(3);
  await expect(top.nth(0)).toContainText(alpha);
  await expect(top.nth(0)).toContainText("1 ც · 1 000 ₾");
  await expect(top.nth(1)).toContainText("2 ც · 360 ₾");
  await expect(page.getByText(`Zzstat Cancelled ${tag}`)).toHaveCount(0);

  // Nothing sticks out sideways on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );

  // The export carries the same orders, line by line.
  const link = page.getByRole("link", { name: "CSV ექსპორტი" }).filter({ visible: true });
  await expect(link).toHaveAttribute("href", `/admin/stats/export?m=${month}`);
  const file = await page.request.get(`/admin/stats/export?m=${month}`);
  expect(file.status()).toBe(200);
  expect(file.headers()["content-disposition"]).toContain(`kera-sales-${month}.csv`);
  const csv = await file.text();
  expect(csv).toContain(
    `ZS-${tag}-A,${month}-05,გადახდილი,'=SUM(1),${alpha},1,1000,1000,800,200,საბანკო გადარიცხვა,0,0,1000`,
  );
  expect(csv).toContain(`ZS-${tag}-B,${month}-05,ელოდება გადახდას,`);
  expect(csv).toContain(`ZS-${tag}-D,${month}-01,ახალი,`);
  expect(csv).not.toContain(`ZS-${tag}-C`);
});

test("statistics and their export are closed to everyone but admins", async ({ page, request }) => {
  for (const path of ["/admin/stats", "/admin/stats/export?m=all"]) {
    expect((await request.get(path, { maxRedirects: 0 })).status()).not.toBe(200);
  }
  await register(page);
  expect((await page.goto("/admin/stats"))?.status()).toBe(404);
  const file = await page.request.get("/admin/stats/export?m=all");
  expect(file.status()).toBe(404);
  // The answer is the 404 page, not the file: the page's own wording may mention orders.
  expect(file.headers()["content-type"]).not.toContain("csv");
  expect(file.headers()["content-disposition"]).toBeUndefined();
});
