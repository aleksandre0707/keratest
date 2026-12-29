import { expect, test, type Browser, type Page } from "@playwright/test";

// Local mail catcher started by `supabase start` (see supabase/config.jsonc).
const MAIL = "http://127.0.0.1:44324";

const cards = (page: Page) => page.getByTestId("product-card").filter({ visible: true });

type User = { name: string; phone: string; email: string; password: string };

function newUser(): User {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return {
    name: "ტესტ მომხმარებელი",
    phone: `5${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`,
    email: `e2e-${id}@example.com`,
    password: "Test-pass-1234",
  };
}

// Next keeps the previous route mounted but hidden, so only visible fields count.
const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
// Our error messages, not the role=alert element Next uses to announce route changes.
const alert = (page: Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ visible: true });

async function register(page: Page, user: User, path = "/register") {
  await page.goto(path);
  await field(page, "სახელი და გვარი").fill(user.name);
  await field(page, "მობილური").fill(user.phone);
  await field(page, "ელ. ფოსტა").fill(user.email);
  await field(page, "პაროლი").fill(user.password);
  await page.getByRole("button", { name: "ანგარიშის შექმნა" }).click();
}

async function signIn(page: Page, email: string, password: string) {
  await field(page, "ელ. ფოსტა").fill(email);
  await field(page, "პაროლი").fill(password);
  await page.getByRole("button", { name: "შესვლა", exact: true }).click();
}

async function signOut(page: Page) {
  await page.goto("/account");
  await page.getByRole("button", { name: "გასვლა" }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** A second, unrelated visitor with their own cookies. */
async function otherVisitor(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL });
  return { context, page: await context.newPage() };
}

test("the account page asks signed-out visitors to sign in and brings them back", async ({
  page,
}) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შესვლა");

  await page.getByRole("banner").getByRole("link", { name: "ჩემი ანგარიში" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("registration checks its fields before creating anything", async ({ page }) => {
  await page.goto("/register");
  await field(page, "ელ. ფოსტა").fill("not-an-email");
  await field(page, "პაროლი").fill("short");
  await page.getByRole("button", { name: "ანგარიშის შექმნა" }).click();

  for (const label of ["სახელი და გვარი", "მობილური", "ელ. ფოსტა", "პაროლი"]) {
    await expect(field(page, label)).toHaveAttribute("aria-invalid", "true");
  }
  // What was typed is kept, except the password.
  await expect(field(page, "ელ. ფოსტა")).toHaveValue("not-an-email");
  await expect(page).toHaveURL(/\/register$/);
});

test("register, edit the profile, sign out and back in", async ({ page }) => {
  const user = newUser();
  await register(page, user);
  // The new customer is told it worked, once.
  await expect(page.getByTestId("notice")).toContainText("ანგარიში შეიქმნა");
  await page.reload();
  await expect(page.getByTestId("notice")).toHaveCount(0);

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText(user.email)).toBeVisible();
  // Name and phone given at registration are already in the profile.
  await expect(field(page, "სახელი და გვარი")).toHaveValue(user.name);
  await expect(field(page, "მობილური")).toHaveValue(user.phone);
  await expect(page.getByText("ჯერ შეკვეთა არ გაქვთ.")).toBeVisible();

  await field(page, "ქალაქი").fill("ბათუმი");
  await field(page, "მისამართი").fill("ზღვის ქუჩა 5");
  await page.getByRole("button", { name: "შენახვა" }).click();
  await expect(page.getByRole("status").filter({ hasText: "შენახულია" })).toBeVisible();
  await page.reload();
  await expect(field(page, "ქალაქი")).toHaveValue("ბათუმი");
  await expect(field(page, "მისამართი")).toHaveValue("ზღვის ქუჩა 5");

  // Signed-in visitors have no use for the sign-in page.
  await page.goto("/login");
  await expect(page).toHaveURL(/\/account$/);

  await signOut(page);
  await expect(page.getByTestId("notice")).toHaveText(/გასული ხართ/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);

  await signIn(page, user.email, "wrong-password-1");
  await expect(alert(page)).toHaveText("ელ. ფოსტა ან პაროლი არასწორია.");
  await expect(field(page, "ელ. ფოსტა")).toHaveValue(user.email);

  await signIn(page, user.email, user.password);
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByTestId("notice")).toHaveText(/შესული ხართ/);
  // It can be dismissed, and goes away by itself otherwise.
  await page.getByRole("button", { name: "შეტყობინების დახურვა" }).click();
  await expect(page.getByTestId("notice")).toHaveCount(0);

  // The same address cannot be registered twice.
  await signOut(page);
  await register(page, user);
  await expect(alert(page)).toContainText("უკვე არსებობს");
});

test("?next= returns to the page inside the site and never leaves it", async ({ page }) => {
  const user = newUser();
  await register(page, user, "/register?next=%2Fpage%2Fdelivery");
  await expect(page).toHaveURL(/\/page\/delivery$/);

  await signOut(page);
  await page.goto("/login?next=https%3A%2F%2Fevil.example%2F");
  await signIn(page, user.email, user.password);
  await expect(page).toHaveURL(/localhost:\d+\/account$/);
});

test("a signed-in order is prefilled, kept in the history and private", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const user = newUser();
  await register(page, user);
  await expect(page).toHaveURL(/\/account$/);
  await field(page, "მისამართი").fill("ზღვის ქუჩა 5");
  await page.getByRole("button", { name: "შენახვა" }).click();
  await expect(page.getByRole("status").filter({ hasText: "შენახულია" })).toBeVisible();

  await page.goto("/c/big?sort=desc");
  const href = (await cards(page).first().getByRole("link").getAttribute("href"))!;
  const id = Number(href.match(/^\/p\/(\d+)-/)![1]);
  await page.evaluate(
    (cart) => localStorage.setItem("kera-cart", cart),
    JSON.stringify({ [id]: 1 }),
  );

  await page.goto("/checkout");
  await expect(field(page, "სახელი და გვარი")).toHaveValue(user.name);
  await expect(field(page, "მობილური")).toHaveValue(user.phone);
  await expect(field(page, "მისამართი")).toHaveValue("ზღვის ქუჩა 5");
  await expect(page.getByText("გაქვთ ანგარიში?")).toHaveCount(0);
  await expect(page.getByTestId("summary-line")).toHaveCount(1);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "შეკვეთის დადასტურება" }).click();
  await expect(page).toHaveURL(/\/order\/K-\d+\?placed=1$/);
  const number = (await page.getByTestId("order-number").textContent())!;

  // Without the guest cookie the order is still theirs, through the account.
  await context.clearCookies({ name: "kera-order" });
  await page.goto("/account");
  const row = page.getByTestId("account-order");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(number);
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/order/${number}$`));
  await expect(page.getByTestId("order-number")).toHaveText(number);
  await expect(page.getByRole("link", { name: /ჩემი შეკვეთები/ })).toBeVisible();

  // Another customer cannot open it and does not see it in their history.
  const other = await otherVisitor(browser, baseURL);
  await register(other.page, newUser());
  await expect(other.page).toHaveURL(/\/account$/);
  await expect(other.page.getByTestId("account-order")).toHaveCount(0);
  await other.page.goto(`/order/${number}`);
  await expect(other.page.getByTestId("order-number")).toHaveCount(0);
  await expect(other.page.getByLabel("შეკვეთის ნომერი")).toBeVisible();
  await other.context.close();
});

test("a review needs an account and waits for moderation", async ({ page, browser, baseURL }) => {
  await page.goto("/c/home?sort=asc");
  // A different product per run keeps "one review per customer" out of the way.
  const href = (await cards(page).nth(1).getByRole("link").getAttribute("href"))!;

  await page.goto(href);
  const reviews = page.getByRole("region", { name: "შეფასებები" });
  const invite = reviews.getByRole("link", { name: "შედით ანგარიშში" });
  await expect(invite).toHaveAttribute(
    "href",
    `/login?next=${encodeURIComponent(`${href}#reviews`)}`,
  );

  const user = newUser();
  await register(page, user, `/register?next=${encodeURIComponent(href)}`);
  await expect(page).toHaveURL(new RegExp(`${href}$`));

  const comment = `კარგი პროდუქტია ${Date.now()}`;
  await expect(reviews.getByRole("button", { name: "შეფასების გაგზავნა" })).toBeDisabled();
  await reviews.getByRole("radio", { name: /^4/ }).check({ force: true });
  await reviews.getByLabel(/^კომენტარი/).fill(comment);
  await reviews.getByRole("button", { name: "შეფასების გაგზავნა" }).click();
  await expect(reviews.getByRole("status")).toContainText("შემოწმების შემდეგ");

  await page.reload();
  const mine = reviews.getByTestId("my-review");
  await expect(mine).toContainText("ელოდება შემოწმებას");
  await expect(mine).toContainText(comment);
  await expect(reviews.getByRole("button", { name: "შეფასების გაგზავნა" })).toHaveCount(0);

  // Nobody else sees it before it is approved.
  const other = await otherVisitor(browser, baseURL);
  await other.page.goto(href);
  await expect(other.page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(other.page.getByText(comment)).toHaveCount(0);
  await other.context.close();
});

test("password reset by e-mail: one-time link, new password works, old one does not", async ({
  page,
  request,
}) => {
  const user = newUser();
  await register(page, user);
  await expect(page).toHaveURL(/\/account$/);
  await signOut(page);

  await page.goto("/forgot");
  await field(page, "ელ. ფოსტა").fill(user.email);
  await page.getByRole("button", { name: "აღდგენის ბმულის გაგზავნა" }).click();
  await expect(page.getByRole("status")).toContainText("ბმული გაიგზავნა");

  // Read the message the way the customer would, and follow its link.
  let messageId = "";
  await expect
    .poll(
      async () => {
        const found = await request.get(`${MAIL}/api/v1/search`, {
          params: { query: `to:${user.email}` },
        });
        const { messages } = (await found.json()) as {
          messages: { ID: string; Subject: string }[];
        };
        messageId = messages.find((m) => m.Subject.includes("პაროლის აღდგენა"))?.ID ?? "";
        return messageId;
      },
      { timeout: 15_000 },
    )
    .not.toBe("");
  const message = (await (await request.get(`${MAIL}/api/v1/message/${messageId}`)).json()) as {
    HTML: string;
  };
  const link = message.HTML.match(/href="[^"]*(\/auth\/confirm\?[^"]+)"/)![1].replaceAll(
    "&amp;",
    "&",
  );
  expect(link).toContain("type=recovery");

  // The mail points at the dev site URL; the path is what matters here.
  await page.goto(link);
  await expect(page).toHaveURL(/\/reset$/);
  await expect(page.getByText(user.email)).toBeVisible();

  await field(page, "ახალი პაროლი").fill("short");
  await page.getByRole("button", { name: "პაროლის შენახვა" }).click();
  await expect(field(page, "ახალი პაროლი")).toHaveAttribute("aria-invalid", "true");

  const newPassword = "New-pass-98765";
  await field(page, "ახალი პაროლი").fill(newPassword);
  await page.getByRole("button", { name: "პაროლის შენახვა" }).click();
  await expect(page).toHaveURL(/\/account\?password=changed$/);
  await expect(page.getByRole("status").filter({ hasText: "პაროლი შეიცვალა." })).toBeVisible();

  await signOut(page);
  await page.goto(link);
  await expect(page).toHaveURL(/\/forgot\?link=expired$/);
  await expect(alert(page)).toContainText("ვადაგასულია");

  await page.goto("/login");
  await signIn(page, user.email, user.password);
  await expect(alert(page)).toHaveText("ელ. ფოსტა ან პაროლი არასწორია.");
  await signIn(page, user.email, newPassword);
  await expect(page).toHaveURL(/\/account$/);
});

test("asking to reset an unknown address gives the same answer", async ({ page }) => {
  await page.goto("/forgot");
  await field(page, "ელ. ფოსტა").fill(`nobody-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "აღდგენის ბმულის გაგზავნა" }).click();
  await expect(page.getByRole("status")).toContainText("ბმული გაიგზავნა");
});

for (const path of ["/login", "/register", "/forgot", "/reset"]) {
  test(`${path} does not scroll sideways`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
