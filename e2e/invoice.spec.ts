import { expect, test, type Page } from "@playwright/test";
import { makeAdmin, register, uniquePhone } from "./admin";
import { lit, sql } from "./db";

function placeOrder(phone: string, payment = "საბანკო გადარიცხვა"): string {
  const customer = JSON.stringify({
    name: "ნინო ბერიძე",
    phone,
    city: "თბილისი",
    address: "რუსთაველის 10",
    company: "შპს მყიდველი",
    tax_id: "123456789",
  });
  return sql(
    `select public.place_order(
       (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 2)) from public.products where active),
       ${lit(customer)}::jsonb, ${lit(payment)}, null)->>'number'`,
  ).split("\n")[0];
}

async function openAsGuest(page: Page, number: string, phone: string) {
  await page.goto("/track");
  await page.getByLabel("შეკვეთის ნომერი").fill(number);
  await page.getByLabel("ტელეფონი").fill(phone);
  await page.getByRole("button", { name: "სტატუსის ნახვა" }).click();
  await expect(page.getByTestId("order-number")).toHaveText(number);
}

test("a guest opens the invoice of their bank-transfer order and prints only the sheet", async ({
  page,
}) => {
  const phone = uniquePhone();
  const number = placeOrder(phone);
  const total = sql(`select total from public.orders where number = ${lit(number)}`);
  await openAsGuest(page, number, phone);

  await page.getByTestId("invoice-link").click();
  await expect(page).toHaveURL(`/order/${number}/invoice`);
  await expect(page.getByRole("heading", { level: 1, name: "ინვოისი" })).toBeVisible();
  const invoiceNo = sql(`select invoice_no from public.orders where number = ${lit(number)}`);
  await expect(page.getByTestId("invoice-no")).toHaveText(invoiceNo);
  await expect(page.getByTestId("invoice-buyer")).toContainText("შპს მყიდველი");
  await expect(page.getByTestId("invoice-buyer")).toContainText("ს/კ / პ/ნ 123456789");
  await expect(page.getByTestId("invoice-total")).toHaveText(
    `${Number(total).toLocaleString("en-US").replace(/,/g, " ")} ₾`,
  );
  await expect(page.getByTestId("invoice-due")).toBeVisible();
  // No placeholders while the seller's bank details are not filled in.
  await expect(page.getByTestId("invoice-transfer")).toContainText(`ინვოისი № ${invoiceNo}`);
  await expect(page.locator("[data-invoice]")).not.toContainText(/დასამატებელია|undefined|null/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  // The page never grows wider than the screen.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // On paper: the sheet, and nothing of the site around it.
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("[data-invoice]")).toBeVisible();
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(page.getByRole("contentinfo")).toBeHidden();
  await expect(page.getByRole("button", { name: "ბეჭდვა / PDF-ად შენახვა" })).toBeHidden();
  await expect(page.getByRole("link", { name: "მოგვწერეთ WhatsApp-ზე" })).toBeHidden();
  await page.emulateMedia({ media: null });

  // Paid: stamped, with no due date and no request to transfer anything.
  sql(`update public.orders set status = 'paid' where number = ${lit(number)}`);
  await page.reload();
  await expect(page.getByTestId("invoice-state")).toHaveText("გადახდილია");
  await expect(page.getByTestId("invoice-due")).toHaveCount(0);
  await expect(page.getByTestId("invoice-transfer")).toHaveCount(0);
});

test("an invoice opens only for whoever may see the order, and only when there is one", async ({
  page,
  context,
}) => {
  const phone = uniquePhone();
  const number = placeOrder(phone);

  // A stranger lands on the look-up form, not on the invoice.
  await page.goto(`/order/${number}/invoice`);
  await expect(page).toHaveURL(`/order/${number}`);
  await expect(page.locator("[data-invoice]")).toHaveCount(0);
  await expect(page.getByLabel("შეკვეთის ნომერი")).toHaveValue(number);

  // An instalment order has no invoice: its address leads back to the order.
  const instalment = placeOrder(phone, "განვადება — თიბისი");
  expect(
    sql(`select invoice_no is null from public.orders where number = ${lit(instalment)}`),
  ).toBe("t");
  await openAsGuest(page, instalment, phone);
  await expect(page.getByTestId("invoice-link")).toHaveCount(0);
  await page.goto(`/order/${instalment}/invoice`);
  await expect(page).toHaveURL(`/order/${instalment}`);

  // The cookie is for that order only.
  await page.goto(`/order/${number}/invoice`);
  await expect(page).toHaveURL(`/order/${number}`);
  await expect(page.locator("[data-invoice]")).toHaveCount(0);

  // A customer who is not an admin gets a 404 at the admin's copy.
  await context.clearCookies();
  await register(page);
  const response = await page.goto(`/admin/orders/${number}/invoice`);
  expect(response?.status()).toBe(404);
});

test("the admin prints the same invoice, without cost or profit on it", async ({ page }) => {
  const phone = uniquePhone();
  const number = placeOrder(phone);
  const email = await register(page);
  await makeAdmin(page, email);

  await page.goto(`/admin/orders/${number}`);
  await page.getByTestId("admin-invoice-link").click();
  await expect(page).toHaveURL(`/admin/orders/${number}/invoice`);
  await expect(page.getByTestId("invoice-buyer")).toContainText("ნინო ბერიძე");
  await expect(page.locator("[data-invoice]")).not.toContainText(/თვითღირ|მოგება/);

  await page.emulateMedia({ media: "print" });
  await expect(page.locator("[data-invoice]")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "ადმინ-პანელი" })).toBeHidden();
  await expect(page.getByText("ადმინ-პანელი", { exact: true })).toBeHidden();
  await page.emulateMedia({ media: null });

  // An order that does not exist: the not-found page (streamed, so the status stays 200).
  await page.goto("/admin/orders/K-999999/invoice");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("გვერდი ვერ მოიძებნა");
  await expect(page.locator("[data-invoice]")).toHaveCount(0);
});
