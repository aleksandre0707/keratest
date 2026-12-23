import { expect, test } from "@playwright/test";
import { field, grantAdmin, PASSWORD, register, totp } from "./admin";

const alert = (page: import("@playwright/test").Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ visible: true });

test("the admin panel opens only with a code from an authenticator app", async ({ page }) => {
  test.setTimeout(120_000);
  const email = await register(page);
  grantAdmin(email);

  // The password alone leads to one page only, wherever the admin tries to go.
  await page.goto("/admin/products?view=hidden");
  await expect(page).toHaveURL(/\/admin\/2fa\?next=%2Fadmin%2Fproducts%3Fview%3Dhidden$/);
  await expect(page.getByRole("heading", { level: 1, name: "ორფაქტორიანი შესვლა" })).toBeVisible();
  await expect(page.getByRole("link", { name: "შეკვეთები" })).toHaveCount(0);
  // The exports hand out nothing either: they send the admin to the same page.
  for (const path of ["/admin/pricing/export", "/admin/stats/export?m=all"]) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toContain("/admin/2fa");
  }

  // Setting up: a wrong code is refused, the right one opens the page first asked for.
  await page.getByRole("button", { name: "დაყენების დაწყება" }).click();
  await expect(page.getByRole("img", { name: "QR კოდი ავთენტიფიკატორის აპისთვის" })).toBeVisible();
  const secret = (await page.getByTestId("totp-secret").innerText()).trim();
  const right = totp(secret);
  await field(page, "კოდი აპიდან").fill(right === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "დადასტურება და შესვლა" }).click();
  await expect(alert(page)).toContainText("კოდი არასწორია");
  await expect(page).toHaveURL(/\/admin\/2fa/);
  await field(page, "კოდი აპიდან").fill("12 34");
  await page.getByRole("button", { name: "დადასტურება და შესვლა" }).click();
  await expect(alert(page)).toContainText("6-ნიშნა");

  await field(page, "კოდი აპიდან").fill(totp(secret));
  await page.getByRole("button", { name: "დადასტურება და შესვლა" }).click();
  await expect(page).toHaveURL(/\/admin\/products\?view=hidden$/);
  await expect(
    page.getByRole("link", { name: "შეკვეთები" }).filter({ visible: true }),
  ).toBeVisible();
  // Confirmed: the code page is behind.
  await page.goto("/admin/2fa");
  await expect(page).toHaveURL(/\/admin\/orders/);

  // A new sign-in starts from the password again and asks for a code, without offering a new set-up.
  await page.goto("/account");
  await page.getByRole("button", { name: "გასვლა" }).click();
  await expect(page).not.toHaveURL(/\/account/);
  await page.goto("/login?next=%2Fadmin%2Fsettings");
  await field(page, "ელ. ფოსტა").fill(email);
  await field(page, "პაროლი").fill(PASSWORD);
  await page.getByRole("button", { name: "შესვლა", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/2fa\?next=%2Fadmin%2Fsettings$/);
  await expect(page.getByRole("button", { name: "დაყენების დაწყება" })).toHaveCount(0);
  await expect(page.getByTestId("totp-secret")).toHaveCount(0);

  // A code is accepted once, so wait for the next one if it has not changed yet.
  await expect.poll(() => totp(secret) !== right, { timeout: 40_000 }).toBe(true);
  await field(page, "კოდი აპიდან").fill(totp(secret));
  await page.getByRole("button", { name: "შესვლა", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
});

test("the code page is not there for customers or guests", async ({ page }) => {
  await page.goto("/admin/2fa");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2F2fa$/);
  await register(page);
  const response = await page.goto("/admin/2fa");
  expect(response?.status()).toBe(404);
});
