import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // "github" writes each failure as an annotation on the run.
  reporter: process.env.CI ? [["html", { open: "never" }], ["list"], ["github"]] : "list",
  // Both projects run in parallel against one local stack; under that load a
  // sign-up or an order can take longer than the default five seconds.
  expect: { timeout: 10_000 },
  // Admin tests also set up an authenticator first, so the long ones need more than 30 s.
  timeout: 60_000,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      // The mobile layout is always checked at 390px (see CLAUDE.md).
      name: "mobile-390",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    // Runs against the production build: `npm run build` first.
    command: `npm run start -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
