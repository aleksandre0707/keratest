// Scheduled price check: reads every product's source page (ee.ge,
// megatechnica.ge) and hands the readings to the database, which alone decides
// what changes (see supabase/migrations/20270102100000_price_sync.sql).
//
//   node scripts/price-sync.mjs          read and apply
//   node scripts/price-sync.mjs --dry    read and print, change nothing
//   node scripts/price-sync.mjs --shop=ee.ge   only that shop's pages
//
// ee.ge refuses requests from cloud servers, so GitHub reads megatechnica.ge
// and ee.ge is read from an ordinary connection (README).
//
// Needs SUPABASE_URL, SUPABASE_ANON_KEY (the public key) and PRICE_SYNC_KEY.
import { readSource, sourcePause, sourceShop } from "../src/lib/price-source.ts";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const key = process.env.PRICE_SYNC_KEY;
const dry = process.argv.includes("--dry");
const SHOPS = ["ee.ge", "megatechnica.ge"];
const only = process.argv.find((arg) => arg.startsWith("--shop="))?.slice(7);
if (only && !SHOPS.includes(only)) {
  console.error(`Unknown shop "${only}". Known: ${SHOPS.join(", ")}.`);
  process.exit(1);
}
const shops = only ? [only] : SHOPS;
if (!url || !anon || !key) {
  console.error("Set SUPABASE_URL, SUPABASE_ANON_KEY and PRICE_SYNC_KEY.");
  process.exit(1);
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function rpc(name, body) {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: anon, Authorization: `Bearer ${anon}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok)
    throw new Error(`${name}: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
  return response.json();
}

async function read(source) {
  // One retry: a single dropped connection should not count against the page.
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(source, {
        headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "ka" },
        redirect: "follow",
        signal: AbortSignal.timeout(40000),
      });
      const reading = readSource(source, response.status, await response.text());
      if (reading.ok || attempt === 1) return reading;
    } catch (error) {
      if (attempt === 1)
        return {
          ok: false,
          error: String(error?.cause?.code ?? error?.name ?? "network").slice(0, 80),
        };
    }
    await sleep(8000);
  }
}

const sources = (await rpc("price_sync_sources", { p_key: key })).filter((source) =>
  shops.includes(sourceShop(source.url)),
);
console.log(`${sources.length} source pages (${shops.join(", ")})`);

// The two shops are read side by side, each at its own pace.
const rows = [];
async function walk(shop) {
  for (const source of sources.filter((s) => sourceShop(s.url) === shop)) {
    const reading = await read(source.url);
    rows.push({ id: source.product_id, ...reading });
    if (dry || !reading.ok) console.log(source.product_id, JSON.stringify(reading));
    await sleep(sourcePause(source.url));
  }
}
await Promise.all(shops.map(walk));

if (dry) {
  console.log(
    `dry run: ${rows.filter((r) => r.ok).length} read, ${rows.filter((r) => !r.ok).length} unreadable`,
  );
} else {
  const result = await rpc("price_sync_apply", { p_key: key, p_rows: rows });
  console.log(JSON.stringify(result));
  // A run where most pages were unreadable fails loudly in the scheduler too.
  if (result.checked > 0 && result.failed * 3 >= result.checked) process.exit(2);
}
