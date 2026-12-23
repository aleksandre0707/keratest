import { expect, test, type Page } from "@playwright/test";
import { lit, sql } from "./db";

const cards = (page: Page) => page.getByTestId("product-card").filter({ visible: true });
const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
const lines = (page: Page) => page.getByTestId("request-line").filter({ visible: true });
const digits = (text: string | null) => Number((text ?? "").replace(/[^\d.]/g, ""));
const uniquePhone = () => `5${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
const send = (page: Page) => page.getByRole("button", { name: "მოთხოვნის გაგზავნა" });
const sent = (page: Page) => page.getByRole("status").filter({ hasText: "მოთხოვნა მიღებულია" });

/** The stored request for a phone number, as the shop would see it. */
function storedRequest(phone: string) {
  const row = sql(
    `select json_build_object('kind', kind, 'status', status, 'user_id', user_id, 'items', items)
     from public.requests where phone = ${lit(phone)}`,
  );
  return JSON.parse(row) as {
    kind: string;
    status: string;
    user_id: string | null;
    items: { product_id?: number; name?: string; custom?: string; qty: number; price?: number }[];
  };
}

function createOffer(over: { price?: number; qty?: number; expires?: string } = {}) {
  const id = `T-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const token = sql(
    `insert into public.offers (id, customer_name, name, type, note, price, old_price, qty, expires_at)
     values (${lit(id)}, 'ნინო', 'LG F4WV308S6', 'სარეცხი მანქანა', '8 კგ, თეთრი',
             ${over.price ?? 450}, 600, ${over.qty ?? 1}, ${over.expires ?? "current_date + 3"})
     returning token`,
  ).split("\n")[0];
  return { id, token };
}

test("wholesale price request from a product page", async ({ page }) => {
  await page.goto("/c/big?sort=desc");
  const card = cards(page).first();
  const price = Number(await card.getAttribute("data-price"));
  const href = (await card.getByRole("link").getAttribute("href"))!;
  const id = Number(href.match(/^\/p\/(\d+)-/)![1]);

  await page.goto(href);
  await page.getByTestId("request-price").click();
  await expect(page).toHaveURL(new RegExp(`/request\\?p=${id}$`));

  await expect(lines(page)).toHaveCount(1);
  await expect(lines(page).first()).toContainText("საცალო");
  await lines(page).first().getByRole("spinbutton").fill("20");

  const phone = uniquePhone();
  await field(page, "სახელი და გვარი").fill("ტესტ კომპანია");
  await field(page, "მობილური").fill(phone);
  await field(page, "კომპანია").fill("შპს ტესტი");
  await send(page).click();
  await expect(sent(page)).toContainText("საბითუმო ფასით");

  const stored = storedRequest(phone);
  expect(stored.kind).toBe("wholesale");
  expect(stored.status).toBe("new");
  expect(stored.user_id).toBeNull();
  // Name and price were filled in by the server from the catalogue.
  expect(stored.items).toHaveLength(1);
  expect(stored.items[0]).toMatchObject({ product_id: id, qty: 20, price });
  expect(stored.items[0].name).toBeTruthy();
});

test("a search with no results leads to a sourcing request", async ({ page }) => {
  const phrase = `LG სარეცხი ${Date.now()}`;
  await page.goto(`/search?q=${encodeURIComponent(phrase)}`);
  await page.getByRole("link", { name: "მოგვიძიეთ", exact: true }).click();
  await expect(page).toHaveURL(/\/request\?q=/);

  await expect(lines(page)).toHaveCount(1);
  await expect(lines(page).getByRole("textbox")).toHaveValue(phrase);

  // Nothing is sent without a name and a phone.
  await send(page).click();
  await expect(field(page, "სახელი და გვარი")).toHaveAttribute("aria-invalid", "true");
  await expect(field(page, "მობილური")).toHaveAttribute("aria-invalid", "true");
  await expect(lines(page).getByRole("textbox")).toHaveValue(phrase);

  const phone = uniquePhone();
  await field(page, "სახელი და გვარი").fill("ტესტ მყიდველი");
  await field(page, "მობილური").fill(phone);
  await page.getByRole("button", { name: "სხვა მოდელის დამატება" }).click();
  await lines(page).nth(1).getByRole("textbox").fill("Bosch ღუმელი");
  await lines(page).nth(1).getByRole("spinbutton").fill("2");
  await send(page).click();
  await expect(sent(page)).toContainText("მოვიძიებთ");

  const stored = storedRequest(phone);
  expect(stored.kind).toBe("find");
  expect(stored.items).toEqual([
    { custom: phrase, qty: 1 },
    { custom: "Bosch ღუმელი", qty: 2 },
  ]);
});

test("an empty request is not sent", async ({ page }) => {
  await page.goto("/request");
  await field(page, "სახელი და გვარი").fill("ტესტ მყიდველი");
  await field(page, "მობილური").fill(uniquePhone());
  await send(page).click();
  await expect(page.getByText("დაამატეთ პროდუქტი ან აღწერეთ, რა გჭირდებათ.")).toBeVisible();
  await expect(sent(page)).toHaveCount(0);
});

test("the cart can be turned into a price request", async ({ page }) => {
  await page.goto("/c/big");
  const ids: number[] = [];
  for (const index of [0, 1]) {
    const href = (await cards(page).nth(index).getByRole("link").getAttribute("href"))!;
    ids.push(Number(href.match(/^\/p\/(\d+)-/)![1]));
  }
  await page.evaluate(
    (cart) => localStorage.setItem("kera-cart", cart),
    JSON.stringify({ [ids[0]]: 3, [ids[1]]: 1 }),
  );
  await page.reload();

  await page.getByTestId("cart-button").click();
  await page.getByRole("dialog").getByRole("link", { name: "საბითუმო ფასის მოთხოვნა" }).click();
  await expect(page).toHaveURL(/\/request\?from=cart$/);
  await expect(lines(page)).toHaveCount(2);
  await expect(lines(page).getByRole("spinbutton").first()).toHaveValue(/^[13]$/);
});

test("a signed-in customer sees their requests and the shop's answer", async ({ page }) => {
  const email = `e2e-req-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const phone = uniquePhone();
  await page.goto("/register?next=%2Frequest");
  await field(page, "სახელი და გვარი").fill("ტესტ მომხმარებელი");
  await field(page, "მობილური").fill(phone);
  await field(page, "ელ. ფოსტა").fill(email);
  await field(page, "პაროლი").fill("Test-pass-1234");
  await page.getByRole("button", { name: "ანგარიშის შექმნა" }).click();
  await expect(page).toHaveURL(/\/request$/);

  // Contact details come from the profile.
  await expect(field(page, "სახელი და გვარი")).toHaveValue("ტესტ მომხმარებელი");
  await expect(field(page, "მობილური")).toHaveValue(phone);
  await lines(page).getByRole("textbox").fill("Samsung მაცივარი, ორკარიანი");
  await send(page).click();
  await expect(sent(page)).toBeVisible();
  expect(storedRequest(phone).user_id).not.toBeNull();

  await page.getByRole("link", { name: "ჩემი მოთხოვნები" }).click();
  await expect(page).toHaveURL(/\/account$/);
  const row = page.getByTestId("account-request");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("მოსაძიებელი");
  await expect(row).toContainText("Samsung მაცივარი, ორკარიანი × 1");
  await expect(row).toContainText("ახალი");

  // The shop answers (admin panel comes in stage 3).
  sql(
    `update public.requests set status = 'answered', admin_note = 'მოვიძიეთ: 1 899 ₾, ბმული გამოგეგზავნათ'
     where phone = ${lit(phone)}`,
  );
  await page.reload();
  await expect(row).toContainText("პასუხი გაცემულია");
  await expect(row).toContainText("მოვიძიეთ: 1 899 ₾");
});

test("a personal offer becomes an order exactly once", async ({ page }) => {
  const offer = createOffer({ price: 450 });
  await page.goto(`/offer/${offer.token}`);

  await expect(page.getByRole("heading", { level: 1 })).toContainText("ნინო");
  await expect(page.getByTestId("offer-name")).toHaveText("LG F4WV308S6");
  expect(digits(await page.getByTestId("offer-price").textContent())).toBe(450);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  // Below the free-delivery threshold the fee follows the city.
  await expect(field(page, "სახელი და გვარი")).toHaveValue("ნინო");
  expect(digits(await page.getByTestId("offer-total").textContent())).toBe(465);
  await field(page, "ქალაქი").fill("ქუთაისი");
  await expect
    .poll(async () => digits(await page.getByTestId("offer-total").textContent()))
    .toBe(480);

  await page.getByRole("button", { name: "შეკვეთის დადასტურება" }).click();
  await expect(field(page, "მობილური")).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(new RegExp(`/offer/${offer.token}$`));

  await field(page, "მობილური").fill(uniquePhone());
  await field(page, "მისამართი").fill("რუსთაველის 10");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "შეკვეთის დადასტურება" }).click();

  await expect(page).toHaveURL(/\/order\/K-\d+\?placed=offer$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შეკვეთა მიღებულია");
  expect(digits(await page.getByTestId("order-subtotal").textContent())).toBe(450);
  expect(digits(await page.getByTestId("order-delivery").textContent())).toBe(30);
  expect(digits(await page.getByTestId("order-total").textContent())).toBe(480);
  await expect(page.getByTestId("invoice-number")).toBeVisible();
  expect(sql(`select status from public.offers where id = ${lit(offer.id)}`)).toBe("used");

  // The link is spent.
  await page.goto(`/offer/${offer.token}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "ამ შეთავაზებით შეკვეთა უკვე გაფორმდა",
  );
  await expect(page.getByRole("button", { name: "შეკვეთის დადასტურება" })).toHaveCount(0);
});

test("placing an offer order leaves the cart alone", async ({ page }) => {
  const offer = createOffer({ price: 700, qty: 2 });
  await page.goto("/c/big");
  const href = (await cards(page).first().getByRole("link").getAttribute("href"))!;
  const id = Number(href.match(/^\/p\/(\d+)-/)![1]);
  await page.evaluate(
    (cart) => localStorage.setItem("kera-cart", cart),
    JSON.stringify({ [id]: 1 }),
  );

  await page.goto(`/offer/${offer.token}`);
  await expect(page.getByTestId("offer-delivery")).toHaveText("უფასო");
  expect(digits(await page.getByTestId("offer-total").textContent())).toBe(1400);
  await field(page, "მობილური").fill(uniquePhone());
  await field(page, "მისამართი").fill("რუსთაველის 10");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "შეკვეთის დადასტურება" }).click();

  await expect(page).toHaveURL(/\/order\/K-\d+\?placed=offer$/);
  expect(digits(await page.getByTestId("order-total").textContent())).toBe(1400);
  await expect(page.getByTestId("cart-count")).toHaveText("1");
});

test("expired, unknown and malformed offer links explain themselves", async ({ page }) => {
  const expired = createOffer({ expires: "current_date - 1" });
  await page.goto(`/offer/${expired.token}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შეთავაზების ვადა გავიდა");

  await page.goto("/offer/3f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შეთავაზება ვერ მოიძებნა");

  await page.goto("/offer/not-a-token");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("შეთავაზება ვერ მოიძებნა");
});

test("request and offer pages do not scroll sideways", async ({ page }) => {
  const offer = createOffer();
  for (const path of ["/request?q=LG", `/offer/${offer.token}`]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: /გაგზავნა|დადასტურება/ })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
