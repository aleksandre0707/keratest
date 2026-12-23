import { expect, test } from "@playwright/test";

// Error monitoring is wired in but must stay silent until a DSN is set:
// no script, no request and no allowance for another host.
test("without a DSN an error in the page is reported nowhere", async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    // Product photos may come from other hosts; nothing else may.
    if (url.origin !== new URL(baseURL!).origin && request.resourceType() !== "image") {
      elsewhere.push(request.url());
    }
  });

  const response = await page.goto("/");
  const policy = response!.headers()["content-security-policy"];
  expect(policy).toContain("connect-src 'self'");
  expect(policy).not.toContain("sentry");

  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("e2e: unhandled error in the page");
    }, 0);
  });
  await page.waitForTimeout(1500);
  // The page is still usable after the error.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(elsewhere).toEqual([]);
});
