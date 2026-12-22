// ბილდის შემდეგ ქმნის dist/sitemap.xml და dist/robots.txt (Google-ისთვის).
// პროდუქტებს იღებს Supabase-იდან .env-ის მონაცემებით; თუ ვერ მიიღო — მხოლოდ ძირითად გვერდებს ჩაწერს.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const env = { ...process.env };
for (const f of [".env", ".env.local", ".env.production"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const cfg = readFileSync("src/config.js", "utf8");
const SITE = (env.SITE_URL || (cfg.match(/SITE_URL\s*=\s*"([^"]+)"/) || [])[1] || "https://kera.ge").replace(/\/$/, "");
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const urls = ["/", "/c/big", "/c/bi", "/c/home", "/c/clim", "/page/about", "/page/delivery", "/page/returns", "/page/warranty", "/page/privacy", "/page/terms"];
try {
  const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_ANON_KEY;
  if (url && key) {
    const r = await fetch(`${url}/rest/v1/products?select=id,slug,brand,model&active=eq.true&order=id`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error(r.status + " " + (await r.text()));
    for (const p of await r.json()) urls.push(`/p/${p.id}-${p.slug || slugify(p.brand + "-" + p.model)}`);
  } else console.warn("sitemap: .env-ში Supabase არ არის — პროდუქტები არ ჩაიწერა");
} catch (e) { console.warn("sitemap: პროდუქტები ვერ მივიღე:", e.message); }

const today = new Date().toISOString().slice(0, 10);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}\n</urlset>\n`);
writeFileSync("dist/robots.txt", `User-agent: *\nDisallow: /admin\nDisallow: /account\nDisallow: /order/\nDisallow: /offer/\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`sitemap: ${urls.length} მისამართი → dist/sitemap.xml`);
