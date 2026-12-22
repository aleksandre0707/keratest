import { expect, test } from "@playwright/test";

test("home page renders in Georgian with contact links", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/კერა/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
    "href",
    "https://wa.me/995598079696",
  );
  await expect(page.getByRole("listitem")).toHaveCount(4);
});

test("page does not scroll horizontally", async ({ page }) => {
  await page.goto("/");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
