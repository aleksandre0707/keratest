import { expect, test, type Page } from "@playwright/test";
import { lit, sql } from "./db";

const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
const rows = (page: Page) => page.getByTestId("admin-order").filter({ visible: true });
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const uniquePhone = () => `5${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

/** Registers a fresh account through the site and leaves it signed in. */
async function register(page: Page): Promise<string> {
  const email = `e2e-admin-${unique()}@example.com`;
  await page.goto("/register");
  await field(page, "სახელი და გვარი").fill("ტესტ ოპერატორი");
  await field(page, "მობილური").fill(uniquePhone());
  await field(page, "ელ. ფოსტა").fill(email);
  await field(page, "პაროლი").fill("Test-pass-1234");
  await page.getByRole("button", { name: "ანგარიშის შექმნა" }).click();
  await expect(page).toHaveURL(/\/account$/);
  return email;
}

/** Admin rights are only ever granted in the database, never through the site. */
function makeAdmin(email: string) {
  sql(`update public.profiles set is_admin = true
       where id = (select id from auth.users where email = ${lit(email)})`);
}

/** A guest order placed the way the checkout does it. */
function placeOrder(phone: string, name = "ტესტ მყიდველი"): string {
  const customer = JSON.stringify({ name, phone, city: "თბილისი", address: "რუსთაველის 10" });
  return sql(
    `select public.place_order(
       (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 2)) from public.products where active),
       ${lit(customer)}::jsonb, 'საბანკო გადარიცხვა', null)->>'number'`,
  );
}

test("a guest is sent to sign in", async ({ page }) => {
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Forders$/);
});

test("a customer gets a plain 404 and sees no admin link", async ({ page }) => {
  await register(page);
  await expect(page.getByRole("link", { name: "ადმინ-პანელი" })).toHaveCount(0);

  for (const path of ["/admin", "/admin/orders", "/admin/orders/K-1001"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("გვერდი ვერ მოიძებნა");
  }
});

test("an admin finds an order, opens it and changes its status", async ({ page }) => {
  const phone = uniquePhone();
  const number = placeOrder(phone, "ნინო სატესტო");

  const email = await register(page);
  makeAdmin(email);
  await page.reload();
  await page.getByRole("link", { name: "ადმინ-პანელი" }).click();
  await expect(page).toHaveURL(/\/admin\/orders$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შეკვეთები");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  // Search by the customer's phone, typed the way people type it.
  const search = page.getByRole("searchbox", { name: "შეკვეთის ძებნა" });
  await search.fill(`${phone.slice(0, 3)} ${phone.slice(3, 5)} ${phone.slice(5)}`);
  await search.press("Enter");
  await expect(rows(page)).toHaveCount(1);
  const row = rows(page).first();
  await expect(row).toContainText(number);
  await expect(row).toContainText("ნინო სატესტო");
  await expect(row).toContainText("ახალი");
  await expect(row).toHaveAttribute("data-status", "awaiting_payment");

  await row.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${number}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(number);
  await expect(page.getByText("სტუმარი")).toBeVisible();
  await expect(page.getByTestId("admin-order-total")).toContainText("₾");
  await expect(page.getByTestId("customer-whatsapp")).toHaveAttribute(
    "href",
    new RegExp(`wa\\.me/995${phone}`),
  );
  expect(sql(`select seen from public.orders where number = ${lit(number)}`)).toBe("t");

  // Nothing to save until the status actually changes.
  const save = page.getByRole("button", { name: "შენახვა" });
  await expect(save).toBeDisabled();
  await page.getByLabel("სტატუსი", { exact: true }).selectOption("paid");
  await save.click();
  await expect(
    page.getByRole("status").filter({ hasText: "სტატუსი შეიცვალა: გადახდილი" }),
  ).toBeVisible();
  expect(sql(`select status from public.orders where number = ${lit(number)}`)).toBe("paid");

  // Back in the list it is no longer new and sits under its status.
  await page.goto(`/admin/orders?status=paid&q=${phone}`);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).not.toContainText("ახალი");
  await page.goto(`/admin/orders?status=awaiting_payment&q=${phone}`);
  await expect(page.getByText("ამ ფილტრით შეკვეთა არ არის.")).toBeVisible();

  // The customer sees the new status.
  await page.goto("/track");
  await field(page, "შეკვეთის ნომერი").fill(number);
  await field(page, "ტელეფონი").fill(phone);
  await page.getByRole("button", { name: "სტატუსის ნახვა" }).click();
  await expect(page).toHaveURL(new RegExp(`/order/${number}`));
  await expect(page.getByTestId("order-status")).toHaveText("გადახდილი");
});

test("admin pages do not scroll sideways", async ({ page }) => {
  const number = placeOrder(uniquePhone());
  const email = await register(page);
  makeAdmin(email);

  for (const path of ["/admin/orders?status=all", `/admin/orders/${number}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      )
      .toBeLessThanOrEqual(0);
  }
});
