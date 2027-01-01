import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { enrollSecondFactor, grantAdmin, makeAdmin, register, uniquePhone } from "./admin";
import { lit, sql } from "./db";

// Automated accessibility rules (WCAG 2.1 A and AA, plus axe's best practices)
// on every kind of page, at both sizes. This finds what a machine can find:
// contrast, names, labels, roles, landmarks, heading order.

type Finding = { page: string; rule: string; impact: string; nodes: string[] };

/**
 * Waits for entrance animations (a message fading in) to finish: measured
 * half-way through, their text fails the contrast rule by timing alone.
 */
async function settled(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => null)),
    ),
  );
}

async function audit(page: Page, path: string, findings: Finding[]) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  // Streamed parts and placeholders settle first.
  await expect(page.locator(".animate-shimmer").filter({ visible: true })).toHaveCount(0);
  await settled(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  for (const violation of results.violations) {
    findings.push({
      page: path,
      rule: violation.id,
      impact: violation.impact ?? "",
      nodes: violation.nodes
        .slice(0, 4)
        .map((node) => `${node.target.join(" ")} — ${node.html.slice(0, 140)}`),
    });
  }
}

/** One line per distinct element, with the first page it was seen on. */
function report(findings: Finding[]): string {
  const seen = new Map<string, string>();
  for (const finding of findings) {
    for (const node of finding.nodes) {
      const key = `[${finding.impact}] ${finding.rule}: ${node}`;
      if (!seen.has(key)) seen.set(key, finding.page);
    }
  }
  return [...seen].map(([key, page]) => `${page} ${key}`).join("\n");
}

test("shop pages pass the automated accessibility rules", async ({ page }) => {
  // Ten or more pages, each checked rule by rule; slow when the whole suite runs at once.
  test.setTimeout(300_000);
  const findings: Finding[] = [];
  await page.goto("/c/big");
  const href = (await page
    .getByTestId("product-card")
    .filter({ visible: true })
    .first()
    .getByRole("link")
    .first()
    .getAttribute("href"))!;
  const id = Number(href.match(/^\/p\/(\d+)-/)![1]);
  await page.evaluate(
    ([cart, list]) => {
      localStorage.setItem("kera-cart", cart);
      localStorage.setItem("kera-wish", list);
      localStorage.setItem("kera-cmp", list);
    },
    [JSON.stringify({ [id]: 1 }), JSON.stringify([id])],
  );
  for (const path of [
    "/",
    "/c/big",
    "/c/home?sort=price-asc&stock=1",
    "/search?q=bosch",
    "/search?q=zzzznothing",
    href,
    "/en",
    "/en/c/big",
    "/en/search?q=zzzznothing",
    `/en${href}`,
    "/en/no-such-page",
    "/en/checkout",
    "/en/wishlist",
    "/en/compare",
    "/en/request",
    "/en/track",
    "/en/login",
    "/en/register",
    "/en/forgot",
    "/cart",
    "/checkout",
    "/wishlist",
    "/compare",
    "/request",
    `/request?p=${id}`,
    "/track",
    "/login",
    "/register",
    "/forgot",
    "/page/delivery",
    "/no-such-page",
  ]) {
    await audit(page, path, findings);
  }
  await register(page);
  await audit(page, "/account", findings);
  expect(findings, report(findings)).toEqual([]);
});

test("admin pages pass the automated accessibility rules", async ({ page }) => {
  // Ten or more pages, each checked rule by rule; slow when the whole suite runs at once.
  test.setTimeout(300_000);
  const findings: Finding[] = [];
  const email = await register(page);
  await makeAdmin(page, email);
  for (const path of [
    "/admin/orders?status=all",
    "/admin/requests?status=all",
    "/admin/offers",
    "/admin/products",
    "/admin/products/new",
    "/admin/pricing",
    "/admin/price-sync",
    "/admin/promos",
    "/admin/slides",
    "/admin/reviews?status=all",
    "/admin/stats?m=all",
    "/admin/settings",
  ]) {
    await audit(page, path, findings);
  }
  expect(findings, report(findings)).toEqual([]);
});

test("the shop can be used from the keyboard", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "keyboard use is a desktop matter");
  await page.goto("/c/big");
  await expect(page.getByTestId("product-card").first()).toBeVisible();

  // The first stop is the skip link; it moves past the header into the content.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "მთავარ შინაარსზე გადასვლა" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("main"))).toBe(true);

  // Whatever has focus shows a visible ring.
  const ringed = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement!);
    const after = getComputedStyle(document.activeElement!, "::after");
    return style.outlineStyle !== "none" || after.outlineStyle !== "none";
  });
  expect(ringed).toBe(true);

  // The cart opens as a dialog, keeps focus inside, closes on Escape and hands focus back.
  const cart = page.getByRole("button", { name: /კალათა/ }).first();
  await cart.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press("Tab");
    // Focus may leave for the browser's own toolbar, but never reaches the page behind.
    const kept = await page.evaluate(() => {
      const active = document.activeElement;
      return active === null || active === document.body || active.closest("dialog") !== null;
    });
    expect(kept).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(cart).toBeFocused();

  // A form sent with mistakes says so and puts the cursor on the first wrong field.
  await page.goto("/login");
  await page.getByLabel("ელ. ფოსტა", { exact: true }).fill("not-an-email");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("ელ. ფოსტა", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("ელ. ფოსტა", { exact: true })).toBeFocused();
});

test("controls are large enough to tap on a phone", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "touch targets are a phone matter");
  const small: string[] = [];
  for (const path of ["/", "/c/big", "/p/1", "/cart", "/login", "/request"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
    small.push(
      ...(await page.evaluate((where) => {
        const found: string[] = [];
        for (const element of document.querySelectorAll<HTMLElement>(
          "a[href], button, input:not([type=hidden]), select, textarea, [role=switch]",
        )) {
          const box = element.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) continue;
          const style = getComputedStyle(element);
          if (style.visibility === "hidden" || element.closest(".sr-only")) continue;
          // Links inside a sentence are exempt (WCAG 2.5.8); everything else needs 24×24.
          const inline = style.display === "inline" && element.tagName === "A";
          if (!inline && (box.width < 24 || box.height < 24)) {
            found.push(
              `${where}: ${element.outerHTML.slice(0, 120)} (${Math.round(box.width)}×${Math.round(box.height)})`,
            );
          }
        }
        return found;
      }, path)),
    );
  }
  expect([...new Set(small)], [...new Set(small)].join("\n")).toEqual([]);
});

test("order, offer and detail pages pass the automated accessibility rules", async ({ page }) => {
  // Ten or more pages, each checked rule by rule; slow when the whole suite runs at once.
  test.setTimeout(300_000);
  const findings: Finding[] = [];
  const phone = uniquePhone();
  const number = sql(
    `select public.place_order(
       (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
       jsonb_build_object('name', 'ტესტ მყიდველი', 'phone', ${lit(phone)}, 'city', 'თბილისი', 'address', 'რუსთაველის 1'),
       'საბანკო გადარიცხვა', null)->>'number'`,
  ).split("\n")[0];
  const offerId = `T-a11y-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const token = sql(
    `insert into public.offers (id, customer_name, name, type, note, price, old_price, qty, expires_at)
     values (${lit(offerId)}, 'ნინო', 'LG F4WV308S6', 'სარეცხი მანქანა', '8 კგ', 450, 600, 1, current_date + 3)
     returning token`,
  ).split("\n")[0];

  try {
    // The order, as the guest who placed it sees it.
    await page.goto("/track");
    await page.getByLabel("შეკვეთის ნომერი").fill(number);
    await page.getByLabel("ტელეფონი").fill(phone);
    await page.getByRole("button", { name: "სტატუსის ნახვა" }).click();
    await expect(page.getByTestId("order-number")).toHaveText(number);
    await audit(page, `/order/${number}`, findings);
    await audit(page, `/order/${number}/invoice`, findings);
    await audit(page, `/offer/${token}`, findings);

    // The code page, then the admin's detail pages.
    const email = await register(page);
    grantAdmin(email);
    await audit(page, "/admin/2fa", findings);
    await enrollSecondFactor(page);
    const productId = sql("select min(id) from public.products where active").split("\n")[0];
    for (const path of [
      `/admin/orders/${number}`,
      `/admin/orders/${number}/invoice`,
      `/admin/products/${productId}`,
    ]) {
      await audit(page, path, findings);
    }
  } finally {
    sql(`delete from public.offers where id = ${lit(offerId)}`);
  }
  expect(findings, report(findings)).toEqual([]);
});

test("pages stay light and do not jump while loading", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "measured once, on the phone layout");
  await page.addInitScript(() => {
    const state = { shift: 0 };
    (window as unknown as { __quality: typeof state }).__quality = state;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[]) {
        if (!entry.hadRecentInput) state.shift += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  for (const path of ["/", "/c/big", "/p/1", "/cart", "/checkout"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const measured = await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const own = resources.filter((entry) => entry.name.startsWith(location.origin));
      const kb = (pattern: RegExp) =>
        own
          .filter((entry) => pattern.test(entry.name))
          .reduce((sum, entry) => sum + entry.encodedBodySize, 0) / 1024;
      return {
        shift: (window as unknown as { __quality: { shift: number } }).__quality.shift,
        script: kb(/\.js(\?|$)/),
        style: kb(/\.css(\?|$)/),
        font: kb(/\.woff2?(\?|$)/),
        eager: [...document.images].filter((image) => image.loading !== "lazy").length,
      };
    });
    // Budgets with headroom over today's numbers (about 155, 11 and 80 kB): a jump past them is a regression.
    expect(measured.shift, `${path}: layout shift`).toBeLessThan(0.1);
    expect(measured.script, `${path}: script kB`).toBeLessThan(220);
    expect(measured.style, `${path}: style kB`).toBeLessThan(25);
    expect(measured.font, `${path}: font kB`).toBeLessThan(110);
    // Only the picture the page is about loads at once; the rest wait until scrolled to.
    expect(measured.eager, `${path}: images loaded at once`).toBeLessThanOrEqual(1);
  }
});
