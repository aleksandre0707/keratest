import { expect, test, type APIRequestContext } from "@playwright/test";
import { field, makeAdmin, PASSWORD, register, uniquePhone } from "./admin";
import { lit, sql } from "./db";

// The local mail catcher started by `supabase start`; the site sends to it
// over SMTP exactly as it will to the real provider (see .env.example).
const MAIL = "http://127.0.0.1:44324";

type Message = { Subject: string; HTML: string; Text: string; From: { Address: string } };

/** Waits for a message to that address whose subject contains the text. */
async function mailTo(request: APIRequestContext, to: string, subject: string): Promise<Message> {
  let id = "";
  await expect
    .poll(
      async () => {
        const found = await request.get(`${MAIL}/api/v1/search`, { params: { query: `to:${to}` } });
        const { messages } = (await found.json()) as {
          messages: { ID: string; Subject: string }[];
        };
        id = messages.find((message) => message.Subject.includes(subject))?.ID ?? "";
        return id;
      },
      { timeout: 15_000 },
    )
    .not.toBe("");
  return (await (await request.get(`${MAIL}/api/v1/message/${id}`)).json()) as Message;
}

async function mailCount(request: APIRequestContext, to: string): Promise<number> {
  const found = await request.get(`${MAIL}/api/v1/search`, { params: { query: `to:${to}` } });
  return ((await found.json()) as { messages: unknown[] }).messages.length;
}

const uniqueEmail = (tag: string) =>
  `e2e-${tag}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}@example.com`;

function placeOrder(phone: string, email: string): string {
  const customer = JSON.stringify({
    name: "ნინო <b>ბერიძე</b>",
    phone,
    email,
    city: "თბილისი",
    address: "რუსთაველის 10",
  });
  return sql(
    `select public.place_order(
       (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
       ${lit(customer)}::jsonb, 'საბანკო გადარიცხვა', null)->>'number'`,
  ).split("\n")[0];
}

test("the customer gets an e-mail when the order is placed", async ({ page, request }) => {
  const email = uniqueEmail("order");
  const phone = uniquePhone();

  await page.goto("/c/home?sort=asc");
  const href = (await page
    .getByTestId("product-card")
    .filter({ visible: true })
    .first()
    .getByRole("link")
    .getAttribute("href"))!;
  const id = Number(href.match(/^\/p\/(\d+)-/)![1]);
  await page.evaluate(
    (cart) => localStorage.setItem("kera-cart", cart),
    JSON.stringify({ [id]: 2 }),
  );
  await page.goto("/checkout");
  await page.getByLabel("სახელი და გვარი", { exact: true }).fill("ტესტ მყიდველი");
  await page.getByLabel("მობილური", { exact: true }).fill(phone);
  await page.locator('input[name="email"]').fill(email);
  await page.getByLabel("მისამართი", { exact: true }).fill("რუსთაველის 1");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "შეკვეთის დადასტურება" }).click();
  await expect(page).toHaveURL(/\/order\/K-\d+\?placed=1$/);
  const number = (await page.getByTestId("order-number").textContent())!;
  const total = (await page.getByTestId("order-total").textContent())!;

  const mail = await mailTo(request, email, `შეკვეთა ${number} მიღებულია`);
  expect(mail.From.Address).toBe("orders@kera.test");
  expect(mail.Text).toContain(`სულ: ${total}`);
  expect(mail.Text).toContain("2 × ");
  expect(mail.Text).toContain("ინვოისი: № INV-");
  expect(mail.HTML).toContain("/track");
  // Only the one message: nothing else is listening for new orders.
  expect(await mailCount(request, email)).toBe(1);
});

test("changing the status e-mails the customer, and the admin is told what happened", async ({
  page,
  request,
}) => {
  const email = uniqueEmail("status");
  const number = placeOrder(uniquePhone(), email);
  const silent = placeOrder(uniquePhone(), "");
  await makeAdmin(page, await register(page));

  await page.goto(`/admin/orders/${number}`);
  await page.getByLabel("სტატუსი", { exact: true }).selectOption("shipped");
  await page.getByRole("button", { name: "შენახვა" }).click();
  await expect(page.getByTestId("status-mail")).toHaveText("მყიდველს წერილი გაეგზავნა.");

  const mail = await mailTo(request, email, `შეკვეთა ${number}: გზაშია`);
  expect(mail.Text).toContain("კურიერი დაგიკავშირდებათ");
  // What the customer typed as a name arrives as text, not as markup.
  expect(mail.HTML).toContain("ნინო &lt;b&gt;ბერიძე&lt;/b&gt;");
  expect(mail.HTML).not.toContain("<b>ბერიძე</b>");
  // Placed straight in the database, so the status change is the only message.
  expect(await mailCount(request, email)).toBe(1);

  // An order without an address: the status still changes and the admin is told to call.
  await page.goto(`/admin/orders/${silent}`);
  await page.getByLabel("სტატუსი", { exact: true }).selectOption("paid");
  await page.getByRole("button", { name: "შენახვა" }).click();
  await expect(page.getByTestId("status-mail")).toContainText("შეკვეთაში ელ. ფოსტა არ არის");
  expect(sql(`select status from public.orders where number = ${lit(silent)}`)).toBe("paid");
});

test("the link in the sign-up e-mail confirms the address and signs the customer in", async ({
  page,
  context,
}) => {
  const email = await register(page);
  await context.clearCookies();

  // Locally new accounts are confirmed at once (supabase/config.jsonc), so the
  // state a real sign-up leaves behind is written here: an unconfirmed address
  // and the one-time token the e-mail would carry.
  const hash = sql(`select encode(sha224((${lit(email)} || '482913')::bytea), 'hex')`);
  sql(`update auth.users set email_confirmed_at = null, confirmation_token = ${lit(hash)},
         confirmation_sent_at = now() where email = ${lit(email)}`);
  sql(`insert into auth.one_time_tokens (id, user_id, token_type, token_hash, relates_to)
       select gen_random_uuid(), id, 'confirmation_token', ${lit(hash)}, ''
       from auth.users where email = ${lit(email)}
       on conflict do nothing`);

  // The address in supabase/templates/confirmation.html.
  await page.goto(`/auth/confirm?token_hash=${hash}&type=email`);
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText(email)).toBeVisible();
  expect(
    sql(`select email_confirmed_at is not null from auth.users where email = ${lit(email)}`),
  ).toBe("t");

  // The link works once.
  await context.clearCookies();
  await page.goto(`/auth/confirm?token_hash=${hash}&type=email`);
  await expect(page).toHaveURL(/\/login/);
  await field(page, "ელ. ფოსტა").fill(email);
  await field(page, "პაროლი").fill(PASSWORD);
  await page.getByRole("button", { name: "შესვლა" }).click();
  await expect(page).toHaveURL(/\/account$/);
});
