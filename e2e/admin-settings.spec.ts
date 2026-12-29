import { expect, test, type Page } from "@playwright/test";
import { field, makeAdmin, register } from "./admin";
import { sql } from "./db";

// Delivery prices are shared with every checkout test running at the same
// time, so this test only ever saves the values that are already stored;
// changing them is covered by the database tests.
const stored = () =>
  sql(`select free_delivery_from || '|' || fee_tbilisi || '|' || fee_regions from public.settings`);
const chatId = () => sql(`select telegram_chat_id from public.admin_settings`);
const alert = (page: Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ visible: true });

test("an admin reviews and saves the shop settings", async ({ page }, testInfo) => {
  const email = await register(page);
  await makeAdmin(page, email);
  const before = stored();

  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("პარამეტრები");
  await expect(field(page, "უფასო მიწოდება, ₾-დან")).toHaveValue("500");
  await expect(field(page, "თბილისი, ₾")).toHaveValue("15");
  await expect(field(page, "რეგიონები, ₾")).toHaveValue("30");
  const preview = page.getByTestId("delivery-preview").filter({ visible: true });
  await expect(preview).toContainText("უფასო მიწოდება 500 ₾-დან");

  // The sentence customers will read follows what is typed, before saving.
  await field(page, "თბილისი, ₾").fill("0");
  await field(page, "რეგიონები, ₾").fill("0");
  await expect(preview).toHaveText("მიწოდება ყველა შეკვეთაზე უფასოა.");

  // Bad values are explained and nothing is stored.
  await field(page, "რეგიონები, ₾").fill("-5");
  await field(page, "Chat ID").fill("my chat");
  await page.getByRole("button", { name: "შენახვა" }).click();
  await expect(page.getByText("ჩაწერეთ თანხა (0 ან მეტი).")).toBeVisible();
  await expect(page.getByText("Chat ID რიცხვია")).toBeVisible();
  expect(stored()).toBe(before);

  // The bot token is never shown; without it a test message is not sent.
  await expect(page.getByTestId("telegram-token").filter({ visible: true })).toContainText(
    "ტოკენი ჯერ არ არის ჩაწერილი",
  );
  await page.getByRole("button", { name: "სატესტო შეტყობინება" }).click();
  await expect(alert(page)).toContainText("ბოტის ტოკენი");

  // The launch list says what a real launch still needs; locally that is most of it.
  const launch = page.getByTestId("launch").filter({ visible: true });
  await expect(launch.getByTestId("launch-summary")).toContainText("აუცილებელი");
  await expect(launch.getByTestId("launch-site-url")).toHaveAttribute("data-ok", "false");
  await expect(launch.getByTestId("launch-requisites")).toContainText("IBAN");
  await expect(launch.getByTestId("launch-mail")).toHaveAttribute("data-ok", "true");
  await expect(launch.getByTestId("launch-protection")).toContainText("3-დან 2");
  await expect(launch.getByTestId("launch-products")).toContainText("საიტზე ჩანს");
  // Whether something is set, never what it is.
  await expect(launch).not.toContainText("local-site-gate");

  // One project is enough to write the shared row.
  test.skip(testInfo.project.name !== "desktop", "the settings row is shared between projects");
  await field(page, "თბილისი, ₾").fill("15");
  await field(page, "რეგიონები, ₾").fill("30");
  await field(page, "Chat ID").fill("123456789");
  await page.getByRole("button", { name: "შენახვა" }).click();
  await expect(page.getByRole("status").filter({ visible: true })).toHaveText("შენახულია");
  expect(stored()).toBe(before);
  expect(chatId()).toBe("123456789");

  // Stored, and shown again on the next visit.
  await page.reload();
  await expect(field(page, "Chat ID")).toHaveValue("123456789");

  // Cleared here, not in afterAll: that hook also runs in whichever worker
  // takes the other test of this file, and wiped the value mid-test.
  sql(`update public.admin_settings set telegram_chat_id = ''`);
});

test("the chat id is not readable through the public API", async ({ request }) => {
  const env = Object.fromEntries(
    (await import("node:fs"))
      .readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .filter((line) => line.includes("="))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
  );
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}` };

  const shop = await request.get(`${url}/rest/v1/settings?select=*`, { headers });
  expect(shop.status()).toBe(200);
  expect(Object.keys((await shop.json())[0]).sort()).toEqual(
    ["fee_regions", "fee_tbilisi", "free_delivery_from", "id", "updated_at"].sort(),
  );
  const hidden = await request.get(`${url}/rest/v1/admin_settings?select=*`, { headers });
  expect(hidden.status()).not.toBe(200);
});

test("settings are closed to everyone but admins", async ({ page, request }) => {
  expect((await request.get("/admin/settings", { maxRedirects: 0 })).status()).not.toBe(200);
  await register(page);
  expect((await page.goto("/admin/settings"))?.status()).toBe(404);
});
