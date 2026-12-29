import { expect, test, type Page } from "@playwright/test";
import { field, makeAdmin, register, uniquePhone } from "./admin";
import { lit, sql } from "./db";

const unique = () => Math.random().toString(36).slice(2, 8);
/** The value an "insert … returning" gives back; psql prints a status line after it. */
const returned = (query: string) => sql(query).split("\n")[0].trim();

/** A guest request with one catalogue line and one model to source. */
function sendRequest(name: string, phone: string): number {
  const items = JSON.stringify([
    { product_id: 1, name: "Beko B1754FN (მაცივარი)", qty: 5, price: 899 },
    { custom: "Bosch WAN28", qty: 1 },
  ]);
  return Number(
    returned(
      `insert into public.requests (kind, customer_name, phone, company, note, items)
       values ('find', ${lit(name)}, ${lit(phone)}, 'შპს ტესტი', 'სასწრაფოა', ${lit(items)}::jsonb)
       returning id`,
    ),
  );
}

const card = (page: Page, name: string) =>
  page.getByTestId("admin-request").filter({ visible: true }).filter({ hasText: name });
const offerRow = (page: Page, id: string) =>
  page.getByTestId("admin-offer").filter({ visible: true }).filter({ hasText: id });

test("an admin answers a request and turns it into an offer the customer can use", async ({
  page,
  browser,
  baseURL,
}) => {
  const name = `მომთხოვნი ${unique()}`;
  const phone = uniquePhone();
  const requestId = sendRequest(name, phone);

  const email = await register(page);
  await makeAdmin(page, email);

  // The request is listed as new, with what was asked.
  await page.goto("/admin/requests");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("მოთხოვნები");
  const request = card(page, name);
  await expect(request).toContainText("ახალი");
  await expect(request).toContainText("მოსაძიებელი");
  await expect(request).toContainText("Beko B1754FN (მაცივარი)");
  await expect(request).toContainText("× 5");
  await expect(request).toContainText("Bosch WAN28");
  await expect(request).toContainText("შპს ტესტი");
  await expect(request).toContainText("სასწრაფოა");
  await expect
    .poll(() => sql(`select seen from public.requests where id = ${requestId}`))
    .toBe("t");

  // Answer it.
  await request.getByLabel("პასუხი მყიდველს").fill("მოვიძიეთ, ბმულს გამოგიგზავნით.");
  await request.getByLabel("სტატუსი").selectOption("answered");
  await request.getByRole("button", { name: "შენახვა" }).click();
  await expect(request.getByRole("status")).toHaveText("შენახულია");
  expect(
    sql(`select status || '|' || admin_note from public.requests where id = ${requestId}`),
  ).toBe("answered|მოვიძიეთ, ბმულს გამოგიგზავნით.");
  await expect(card(page, name)).toHaveAttribute("data-status", "answered");

  // Start an offer from the sourced line: the form arrives filled in.
  await card(page, name).getByRole("link", { name: "შეთავაზების შექმნა" }).nth(1).click();
  await expect(page).toHaveURL(new RegExp(`/admin/offers\\?from=${requestId}&item=1$`));
  await expect(field(page, "მყიდველის სახელი")).toHaveValue(name);
  await expect(field(page, "მყიდველის ტელეფონი")).toHaveValue(phone);
  await expect(field(page, "პროდუქტი (ბრენდი და მოდელი)")).toHaveValue("Bosch WAN28");

  // A missing price is refused and nothing typed is lost.
  await field(page, "მახასიათებლები").fill("8 კგ · თეთრი");
  await page.getByRole("button", { name: "ბმულის შექმნა" }).click();
  await expect(page.getByText("ჩაწერეთ ფასი.")).toBeVisible();
  await expect(field(page, "მახასიათებლები")).toHaveValue("8 კგ · თეთრი");

  await field(page, "ფასი, ₾ (1 ცალი)").fill("1 450");
  await field(page, "ძველი ფასი, ₾").fill("1600");
  await field(page, "თვითღირებულება, ₾").fill("1200");
  await page.getByLabel("ტიპი").filter({ visible: true }).selectOption("wash");
  await page.getByRole("button", { name: "ბმულის შექმნა" }).click();

  const created = page.getByTestId("offer-created");
  await expect(created).toContainText("შეიქმნა");
  const url = (await page.getByTestId("offer-url").textContent()) ?? "";
  expect(url).toMatch(new RegExp(`^${baseURL}/offer/[0-9a-f-]{36}$`));
  await expect(created.getByRole("link", { name: "გაგზავნა WhatsApp-ით" })).toHaveAttribute(
    "href",
    new RegExp(`wa\\.me/995${phone}\\?text=`),
  );
  const id = ((await created.textContent()) ?? "").match(/K\d{6}-[A-Z0-9]{4}/)?.[0] ?? "";
  expect(id).not.toBe("");
  expect(
    sql(`select price || '|' || cost || '|' || type from public.offers where id = ${lit(id)}`),
  ).toBe("1450.00|1200.00|სარეცხი მანქანა");

  // It joins the list as active.
  await expect(offerRow(page, id)).toHaveAttribute("data-state", "active");
  await expect(offerRow(page, id)).toContainText("Bosch WAN28");

  // The customer opens the link: the price is there, the cost is not.
  const customer = await browser.newContext({ baseURL });
  const visitor = await customer.newPage();
  const path = new URL(url).pathname;
  await visitor.goto(path);
  await expect(visitor.getByRole("main")).toContainText("Bosch WAN28");
  await expect(visitor.getByRole("main")).toContainText("1 450");
  await expect(visitor.getByRole("main")).not.toContainText("1 200");

  // Cancelled: the link stops working. Reactivated: it works again.
  await offerRow(page, id).getByRole("button", { name: "გაუქმება" }).click();
  await expect(offerRow(page, id)).toHaveAttribute("data-state", "cancelled");
  await visitor.goto(path);
  await expect(visitor.getByRole("main")).toContainText("გაუქმებულია");

  await offerRow(page, id).getByRole("button", { name: "გააქტიურება კიდევ 7 დღით" }).click();
  await expect(offerRow(page, id)).toHaveAttribute("data-state", "active");
  await visitor.goto(path);
  await expect(visitor.getByRole("button", { name: /შეკვეთ/ }).first()).toBeVisible();
  await customer.close();
});

test("a used offer cannot be reactivated and links to its order", async ({ page }) => {
  const id = `T${unique().toUpperCase()}`;
  const token = returned(
    `insert into public.offers (id, name, type, price, qty, expires_at)
     values (${lit(id)}, 'LG F4WV308S6', 'სარეცხი მანქანა', 1300, 1, current_date + 7) returning token`,
  );
  const customer = JSON.stringify({
    name: "ნინო",
    phone: uniquePhone(),
    city: "თბილისი",
    address: "ვაკე 1",
  });
  const number = sql(
    `select public.redeem_offer(${lit(token)}::uuid, ${lit(customer)}::jsonb, 'საბანკო გადარიცხვა')->>'number'`,
  );

  const email = await register(page);
  await makeAdmin(page, email);
  await page.goto("/admin/offers");
  const row = offerRow(page, id);
  await expect(row).toHaveAttribute("data-state", "used");
  await expect(row.getByRole("button")).toHaveCount(0);
  await row.getByRole("link", { name: `შეკვეთა ${number}` }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${number}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(number);
});

test("request and offer pages do not scroll sideways", async ({ page }) => {
  sendRequest(`ფართო ${unique()}`, uniquePhone());
  const email = await register(page);
  await makeAdmin(page, email);

  for (const path of ["/admin/requests?status=all", "/admin/offers"]) {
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

test("a long list of requests is split into pages", async ({ page }) => {
  // 21 closed requests: one more than a page holds, whatever else is in the list.
  const name = `გვერდი ${unique()}`;
  sql(
    `insert into public.requests (kind, status, customer_name, phone, items, seen)
     select 'find', 'closed', ${lit(name)}, '599000000', '[{"custom":"x","qty":1}]'::jsonb, true
     from generate_series(1, 21)`,
  );
  const email = await register(page);
  await makeAdmin(page, email);

  await page.goto("/admin/requests?status=closed");
  const cards = page.getByTestId("admin-request").filter({ visible: true });
  await expect(cards).toHaveCount(20);
  const pager = page.getByTestId("pager");
  await expect(pager).toContainText("გვერდი 1 /");
  await expect(pager.getByRole("link", { name: /წინა/ })).toHaveCount(0);

  await pager.getByRole("link", { name: /შემდეგი/ }).click();
  await expect(page).toHaveURL(/\/admin\/requests\?status=closed&page=2$/);
  await expect(page.getByTestId("pager")).toContainText("გვერდი 2 /");
  await expect(cards.first()).toBeVisible();

  await page.getByTestId("pager").getByRole("link", { name: /წინა/ }).click();
  await expect(page).toHaveURL(/\/admin\/requests\?status=closed$/);
  await expect(cards).toHaveCount(20);

  // Far past the end: an empty page with a way back, not an error.
  await page.goto("/admin/requests?status=closed&page=99999");
  await expect(page.getByRole("main")).toContainText("ამ გვერდზე მოთხოვნა აღარ არის.");
  await expect(page.getByTestId("pager").getByRole("link", { name: /წინა/ })).toBeVisible();
});
