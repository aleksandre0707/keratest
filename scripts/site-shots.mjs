// Full-page screenshots of the running site, for looking at a design change:
//   node scripts/site-shots.mjs <outDir> [paths…]   (BASE_URL defaults to the dev server)
import { chromium } from "@playwright/test";
import { join } from "node:path";
const [outDir, ...paths] = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch();
for (const path of paths.length ? paths : ["/"]) {
  for (const [name, width, height] of [
    ["desktop", 1280, 800],
    ["mobile", 390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const file = `${path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}-${name}.png`;
    await page.screenshot({ path: join(outDir, file), fullPage: true });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    console.log(file, "overflow", overflow);
    await page.close();
  }
}
await browser.close();
