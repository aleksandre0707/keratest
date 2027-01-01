import { expect, test } from "@playwright/test";

// Two languages: Georgian on plain addresses, English under /en.

test("the switch opens the same page in English and back", async ({ page }) => {
  await page.goto("/c/big?sort=asc");
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  const languages = page.getByTestId("language-switch");

  await languages.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/c\/big\?sort=asc$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Large appliances");
  await expect(page.getByRole("searchbox")).toHaveAttribute("placeholder", /^Search/);
  // Links keep the visitor in English.
  await expect(page.getByTestId("product-card").first().getByRole("link").first()).toHaveAttribute(
    "href",
    /^\/en\/p\//,
  );

  await languages.getByRole("link", { name: "ქართული" }).click();
  await expect(page).toHaveURL(/\/c\/big\?sort=asc$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("მსხვილი ტექნიკა");
});

test("the chosen language is remembered for plain addresses", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("language-switch").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en$/);

  await page.goto("/c/bi");
  await expect(page).toHaveURL(/\/en\/c\/bi$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Built-in");

  await page.getByTestId("language-switch").getByRole("link", { name: "ქართული" }).click();
  await expect(page).toHaveURL(/\/c\/bi$/);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
});

test("English pages: home, search, product", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { name: "Deals" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Delivery and payment");

  await page.getByRole("searchbox").fill("refrigerator");
  await page.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/\/en\/search\?q=refrigerator$/);
  await expect(page.getByTestId("result-count")).toContainText(/\d+ products?/);

  await page.getByTestId("product-card").first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/en\/p\//);
  await expect(page.getByRole("heading", { name: "Specifications" })).toBeVisible();
  await expect(page.getByTestId("add-to-cart")).toHaveText("Add to cart");
  const canonical = page.locator('link[rel="canonical"]');
  await expect(canonical).toHaveAttribute("href", /\/en\/p\//);
  await expect(page.locator('link[rel="alternate"][hreflang="ka"]')).toHaveAttribute(
    "href",
    /\/p\//,
  );
});

test("one address per page, and real 404s in both languages", async ({ page, request }) => {
  // Georgian has no prefix; the panel has no English copy.
  const ka = await request.get("/ka/c/big", { maxRedirects: 0 });
  expect(ka.status()).toBe(308);
  expect(ka.headers().location).toMatch(/\/c\/big$/);
  const panel = await request.get("/en/admin", { maxRedirects: 0 });
  expect(panel.status()).toBe(308);
  expect(panel.headers().location).toMatch(/\/admin$/);

  for (const path of ["/no-such-page", "/en/no-such-page", "/en/c/nope", "/c/big/extra"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }

  const response = await page.goto("/en/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await expect(page.getByRole("main").getByRole("link", { name: "Home page" })).toHaveAttribute(
    "href",
    "/en",
  );
});

test("an order placed in English stays in English, with the same stored payment", async ({
  page,
}) => {
  await page.goto("/en/c/home?sort=asc");
  const card = page.getByTestId("product-card").filter({ visible: true }).first();
  const href = (await card.getByRole("link").first().getAttribute("href"))!;
  expect(href).toMatch(/^\/en\/p\//);
  await page.goto(href);

  const dialog = page.getByRole("dialog");
  await expect(async () => {
    await page.getByTestId("add-to-cart").click();
    await expect(dialog).toBeVisible({ timeout: 1500 });
  }).toPass();
  await expect(dialog.getByRole("heading", { name: /^Cart/ })).toBeVisible();
  await dialog.getByRole("link", { name: "Checkout" }).click();
  await expect(page).toHaveURL(/\/en\/checkout$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checkout");

  // Mistakes are explained in English, by the browser and by the server alike.
  const submit = page.getByRole("button", { name: "Place order" });
  await submit.click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();

  await expect(page.getByLabel("City", { exact: true })).toHaveValue("Tbilisi");
  await page.getByLabel("Full name", { exact: true }).fill("Test Buyer");
  const phone = `5${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  await page.getByLabel("Mobile phone", { exact: true }).fill(phone);
  await page.getByLabel("Address", { exact: true }).fill("Rustaveli 1, flat 2");
  await expect(page.getByRole("radio", { name: /Bank transfer/ })).toBeChecked();
  await expect(page.getByTestId("summary-delivery")).toContainText("15");
  await page.getByRole("checkbox").check();
  await submit.click();

  await expect(page).toHaveURL(/\/en\/order\/K-\d+\?placed=1$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order received");
  await expect(page.getByTestId("order-status")).toHaveText("Awaiting payment");
  await expect(page.getByText("Next step: bank transfer")).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Bank transfer");

  await page.getByTestId("invoice-link").click();
  await expect(page).toHaveURL(/\/en\/order\/K-\d+\/invoice$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Invoice");
  await expect(page.getByTestId("invoice-transfer")).toContainText("Invoice No.");
  await expect(page.getByRole("button", { name: "Print / save as PDF" })).toBeVisible();

  // The same order read in Georgian: the stored payment value did not change.
  const number = page.url().match(/K-\d+/)![0];
  await page.goto(`/order/${number}`);
  await expect(page.getByRole("main")).toContainText("საბანკო გადარიცხვა");
});

test("order lookup, request and lists speak English", async ({ page }) => {
  await page.goto("/en/track");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order status");
  await page.getByLabel("Order number").fill("K-999999999");
  await page.getByLabel("Phone", { exact: true }).fill("555000000");
  await page.getByRole("button", { name: "Show status" }).click();
  await expect(page.getByText("No order was found with this number and phone.")).toBeVisible();

  await page.goto("/en/request?q=LG%20dryer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Request a price or a model");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await page.getByLabel("Full name").fill("Test Buyer");
  await page.getByLabel("Mobile phone").fill("555123456");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Request received")).toBeVisible();

  await page.goto("/en/wishlist");
  await expect(page.getByText("Your wishlist is empty")).toBeVisible();
  await page.goto("/en/compare");
  await expect(page.getByText("Nothing to compare yet")).toBeVisible();
});

test("an account is created, used and left in English", async ({ page }) => {
  await page.goto("/en/register");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create an account");

  const create = page.getByRole("button", { name: "Create account" });
  await create.click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();

  const email = `en-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await page.getByLabel("Full name").fill("Test Buyer");
  await page.getByLabel("Mobile phone").fill("555123456");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password").fill("Test-pass-1234");
  await create.click();

  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByTestId("notice")).toContainText("Account created");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My account");
  await expect(page.getByText("You have no orders yet.")).toBeVisible();

  await page.getByLabel("City").fill("Batumi");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByTestId("notice")).toContainText("You are signed out");

  await page.goto("/en/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password").fill("wrong-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("The e-mail or password is incorrect.")).toBeVisible();
  await page.getByLabel("Password").fill("Test-pass-1234");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByTestId("notice")).toContainText("You are signed in");
});

test("a guest heading for the English account is sent to the English sign-in", async ({ page }) => {
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/login/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
  await page.goto("/en/forgot");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reset your password");
});
