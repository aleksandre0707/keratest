import { sb, configured, errText, DEMO } from "./supabase.js";
import { STORE, CATS, TRANSFER, STOCK, SOCIAL, ANALYTICS } from "./config.js";
import { $, esc, gel, svg, LOGO, toast, copyText, payField, payVal, bankLink, waLink, validPhone } from "./ui.js";
import { invoiceText, downloadInvoice } from "./invoice.js";
import { currentPath, go, initLinks, setMeta, href } from "./nav.js";
import { renderAuth } from "./views/auth.js";
import { renderAccount, renderOrder, renderTrack } from "./views/account.js";
import { renderOffer } from "./views/offer.js";
import { renderAdmin } from "./views/admin.js";
import { renderProduct } from "./views/product.js";
import { renderPage, renderWishlist, renderCompare, PAGES } from "./views/pages.js";

/* ================= state ================= */
export const app = { products: [], session: null, profile: null, loaded: false,
  settings: { free_delivery_from: 500, fee_tbilisi: 15, fee_regions: 30 } };
const S = { cat: "big", sub: "", brand: "", q: "", sort: "pop", stock: false };
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
let cart = ls.get("kera-cart", {}), wish = ls.get("kera-wish", []), cmp = ls.get("kera-cmp", []);
const saveCart = () => { ls.set("kera-cart", cart); updateCounts(); };
export const pById = (id) => app.products.find((p) => p.id === Number(id));
export const disc = (p) => (p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0);
export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const productPath = (p) => `/p/${p.id}-${p.slug || slugify(p.brand + "-" + p.model)}`;

/* ---- cart / wishlist / compare API (used by views) ---- */
export function addToCart(id, qty = 1) {
  const p = pById(id); if (!p) return;
  if (p.stock_status === "out") { toast("ამოიწურა — შეგიძლია მოითხოვო"); return; }
  cart[id] = (cart[id] || 0) + qty; saveCart(); toast("დაემატა კალათაში");
}
export const inCart = (id) => !!cart[id];
export const isWish = (id) => wish.includes(Number(id));
export const isCmp = (id) => cmp.includes(Number(id));
export const wishList = () => wish.map(pById).filter(Boolean);
export const cmpList = () => cmp.map(pById).filter(Boolean);
export function toggleWish(id) { id = Number(id); wish = isWish(id) ? wish.filter((x) => x !== id) : [...wish, id]; ls.set("kera-wish", wish); updateCounts(); toast(isWish(id) ? "დაემატა სასურველებში" : "წაიშალა სასურველებიდან"); }
export function toggleCmp(id) {
  id = Number(id);
  if (isCmp(id)) cmp = cmp.filter((x) => x !== id);
  else { if (cmp.length >= 4) { toast("შედარებაში მაქსიმუმ 4 პროდუქტია"); return; } cmp = [...cmp, id]; }
  ls.set("kera-cmp", cmp); updateCounts();
}
export function clearCmp() { cmp = []; ls.set("kera-cmp", cmp); updateCounts(); }

export function deliveryFor(subtotal, city) {
  const s = app.settings;
  if (subtotal >= Number(s.free_delivery_from)) return 0;
  return !String(city || "").trim() || /თბილის|tbilis/i.test(city) ? Number(s.fee_tbilisi) : Number(s.fee_regions);
}
export const stockBadge = (p) => { const [l, c] = STOCK[p.stock_status] || STOCK.in_stock; return `<span class="pill ${c}">${l}${p.stock_status === "order" && p.lead_days ? ` · ${p.lead_days} დღე` : ""}</span>`; };

/* ================= shell ================= */
$("logo").innerHTML = `${LOGO}<b>${esc(STORE.name)}</b><span>${esc(STORE.tagline)}</span>`;
$("logo").addEventListener("click", () => { S.q = ""; S.sub = ""; S.brand = ""; $("q").value = ""; });
function renderFooter() {
  const soc = Object.entries(SOCIAL).filter(([, u]) => u).map(([k, u]) => `<a class="linkbtn" href="${esc(u)}" target="_blank" rel="noopener">${{ facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok" }[k]}</a>`).join(" · ");
  $("foot").innerHTML = `
  <div><h3>${esc(STORE.name)}</h3><p>${esc(STORE.tagline)}.</p>${soc ? `<p>${soc}</p>` : ""}
    <p class="flinks">${PAGES.map((p) => `<a href="#/page/${p.slug}">${esc(p.title)}</a>`).join("")}<a href="#/track">შეკვეთის სტატუსი</a></p></div>
  <div><h3>კონტაქტი</h3><p>ტელეფონი / WhatsApp: <b>${esc(STORE.phone)}</b></p><p>ელ. ფოსტა: <b>${esc(STORE.email)}</b></p>
    <p>მისამართი: ${STORE.address ? esc(STORE.address) : '<span class="todo">დასამატებელია</span>'}</p><p>${esc(STORE.hours)}</p></div>
  <div><h3>მიწოდება და გადახდა</h3><p>მიწოდება <b>უფასოა ${gel(app.settings.free_delivery_from)}-დან</b>. მის ქვემოთ: თბილისში ${gel(app.settings.fee_tbilisi)}, რეგიონებში ${gel(app.settings.fee_regions)}.</p>
    <p>საბანკო გადარიცხვა ინვოისით, წინასწარ. ადგილზე გადახდა არ ხდება.</p><p>განვადება: საქართველოს ბანკი, კრედო ბანკი, თიბისი, კრისტალი. ნაწილ-ნაწილ: საქართველოს ბანკი, თიბისი.</p></div>`;
}
function updateCounts() {
  $("cartN").textContent = Object.values(cart).reduce((a, b) => a + b, 0);
  $("wishN").textContent = wish.length; $("wishN").hidden = !wish.length;
  const bar = $("cmpBar");
  bar.hidden = !cmp.length || currentPath().startsWith("/compare");
  bar.innerHTML = `<span>შედარება: <b>${cmp.length}</b></span><a class="primary" href="#/compare">შედარება →</a><button type="button" class="linkbtn" id="cmpClear">გასუფთავება</button>`;
  $("cmpClear").onclick = () => { clearCmp(); if (route().name === "compare") render(); };
}
export function updateNav() {
  const signed = !!app.session, admin = app.profile?.is_admin;
  $("acctBtn").setAttribute("href", href(signed ? (admin ? "/admin" : "/account") : "/login"));
  $("acctLbl").textContent = signed ? (admin ? "მართვა" : "ანგარიში") : "შესვლა";
  pollAdmin();
}
// ადმინისთვის: ახალი შეკვეთების/მოთხოვნების მაჩვენებელი
let pollT = null;
export async function pollAdmin() {
  clearTimeout(pollT);
  const badge = $("admN");
  if (!app.profile?.is_admin) { badge.hidden = true; return; }
  const [o, r] = await Promise.all([sb.from("orders").select("id").eq("seen", false), sb.from("requests").select("id").eq("seen", false)]);
  const n = (o.data?.length || 0) + (r.data?.length || 0);
  badge.textContent = n; badge.hidden = !n;
  pollT = setTimeout(pollAdmin, 60000);
}

/* ================= data ================= */
const num = (p) => ({ ...p, price: Number(p.price), old_price: p.old_price ? Number(p.old_price) : 0, specs: p.specs || [], images: p.images || [] });
export async function loadProducts() {
  const { data, error } = await sb.from("products").select("*").eq("active", true).order("category").order("sort").order("id");
  if (error) throw error;
  app.products = (data || []).map(num);
  for (const id of Object.keys(cart)) if (!pById(id)) delete cart[id];
  wish = wish.filter((id) => pById(id)); cmp = cmp.filter((id) => pById(id));
  saveCart();
}
export async function loadSettings() {
  const { data } = await sb.from("settings").select("*").eq("id", 1).maybeSingle();
  if (data) app.settings = data;
}
export async function loadProfile() {
  app.profile = null;
  if (!app.session) return;
  const { data } = await sb.from("profiles").select("*").eq("id", app.session.user.id).maybeSingle();
  app.profile = data;
}

/* ================= catalog ================= */
function list() {
  const q = S.q.trim().toLowerCase();
  let r = q ? app.products.filter((p) => `${p.brand} ${p.model} ${p.sub} ${p.note}`.toLowerCase().includes(q))
            : app.products.filter((p) => p.category === S.cat && (!S.sub || p.sub === S.sub) && (!S.brand || p.brand === S.brand));
  if (S.stock) r = r.filter((p) => p.stock_status === "in_stock");
  if (S.sort === "asc") r = [...r].sort((a, b) => a.price - b.price);
  if (S.sort === "desc") r = [...r].sort((a, b) => b.price - a.price);
  if (S.sort === "disc") r = [...r].sort((a, b) => disc(b) - disc(a));
  return r;
}
export function card(p) {
  const d = disc(p), inC = cart[p.id], out = p.stock_status === "out", link = href(productPath(p));
  return `<article class="card">
    <a class="pic" href="${link}" aria-label="${esc(p.brand + " " + p.model)}">${svg(p.icon, "ph")}${p.image_url ? `<img loading="lazy" alt="${esc(p.brand + " " + p.model)}" src="${esc(p.image_url)}" onerror="this.remove()">` : ""}${d ? `<span class="badge">−${d}%</span>` : ""}</a>
    <button class="heart${isWish(p.id) ? " on" : ""}" type="button" data-wish="${p.id}" aria-label="სასურველებში" aria-pressed="${isWish(p.id)}"><svg viewBox="0 0 24 24" stroke-width="2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>
    <div class="info">
      <div class="meta"><b>${esc(p.brand)}</b><span>${esc(p.sub)}</span></div>
      <a class="model" href="${link}">${esc(p.model)}</a>
      <div class="note">${esc(p.note)}</div>
      <div>${stockBadge(p)}</div>
      <div class="buy"><div class="price${d ? " sale" : ""}">${p.old_price ? `<s>${gel(p.old_price)}</s>` : ""}<strong>${gel(p.price)}</strong></div>
        ${out ? `<button class="add" type="button" data-ws="${p.id}">მოთხოვნა</button>` : `<button class="add${inC ? " in" : ""}" type="button" data-add="${p.id}">${inC ? "კალათაშია ✓" : "კალათაში"}</button>`}</div>
      <div class="cardfoot"><button class="wsl" type="button" data-ws="${p.id}">საბითუმო ფასი</button>
        <label class="cmpchk"><input type="checkbox" data-cmp="${p.id}"${isCmp(p.id) ? " checked" : ""}> შედარება</label></div>
    </div></article>`;
}
function renderCatalog(cat) {
  if (cat && CATS.some((c) => c.id === cat) && cat !== S.cat) { S.cat = cat; S.sub = ""; S.brand = ""; }
  const r = list(), C = CATS.find((c) => c.id === S.cat);
  setMeta(S.q ? `ძებნა: ${S.q} — ${STORE.name}` : cat ? `${C.name} — ${STORE.name}` : `${STORE.name} — ${STORE.tagline}`,
    `${C.name}: ${app.products.filter((p) => p.category === S.cat).slice(0, 6).map((p) => p.brand + " " + p.model).join(", ")}. მიწოდება უფასოა ${app.settings.free_delivery_from} ₾-დან. განვადება.`);
  const inCat = app.products.filter((p) => p.category === S.cat && (!S.sub || p.sub === S.sub));
  const brands = S.q ? [] : [...new Set(inCat.map((p) => p.brand))].sort();
  const subs = S.q ? [] : [...new Set(app.products.filter((p) => p.category === S.cat).map((p) => p.sub))];
  $("app").innerHTML = `
  <section class="intro">
    <div><h1>ტექნიკა სახლისთვის — ფასდაკლებით</h1>
      <p>აირჩიე, ჩააგდე კალათაში და გააფორმე შეკვეთა. მიწოდება <b>უფასოა ${gel(app.settings.free_delivery_from)}-დან</b>.</p></div>
    <div class="perks"><span class="perk">ოფიციალური გარანტია</span><span class="perk">უფასო მიწოდება ${gel(app.settings.free_delivery_from)}-დან</span><span class="perk">გადარიცხვა · განვადება · ნაწილ-ნაწილ</span><button class="wsbtn" type="button" id="wsAll">საბითუმო ფასები — მოითხოვე</button></div>
  </section>
  <nav class="cats" aria-label="კატეგორიები">${CATS.map((c) => `<a class="cat" href="${href("/c/" + c.id)}" aria-current="${!S.q && S.cat === c.id ? "page" : "false"}">${svg(c.icon)}${c.name}<small>${app.products.filter((p) => p.category === c.id).length}</small></a>`).join("")}</nav>
  <div class="filters">
    ${brands.length > 1 ? `<div class="brands"><span class="lab">ბრენდი</span><button class="chip br" type="button" data-b="" aria-pressed="${!S.brand}">ყველა</button>${brands.map((b) => `<button class="chip br" type="button" data-b="${esc(b)}" aria-pressed="${S.brand === b}">${esc(b)}<small>${inCat.filter((p) => p.brand === b).length}</small></button>`).join("")}</div>` : ""}
    ${S.q ? `<span class="count">ძებნა: „${esc(S.q)}“</span>` : `<button class="chip" type="button" data-s="" aria-pressed="${!S.sub}">ყველა</button>${subs.map((s) => `<button class="chip" type="button" data-s="${esc(s)}" aria-pressed="${S.sub === s}">${esc(s)}</button>`).join("")}`}
    <label class="chip" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="stockOnly"${S.stock ? " checked" : ""}> მხოლოდ მარაგში</label>
    <span class="spacer"></span><button class="wsl" type="button" id="notFound" style="padding:0">ვერ იპოვე? მოგიძიებთ</button><span class="count">${r.length} პროდუქტი</span>
    <select id="sort" aria-label="დალაგება">${[["pop", "რეკომენდებული"], ["asc", "ფასი: იაფიდან"], ["desc", "ფასი: ძვირიდან"], ["disc", "ყველაზე დიდი დანაზოგი"]].map(([v, l]) => `<option value="${v}"${S.sort === v ? " selected" : ""}>${l}</option>`).join("")}</select>
  </div>
  <section class="grid" aria-live="polite">${r.length ? r.map(card).join("") : `<div class="empty">${S.q ? `„${esc(S.q)}“ საიტზე არ გვაქვს.` : "ამ ფილტრით პროდუქტი არ არის."}<br>მოგვწერე რა გინდა — მოვიძიებთ და გამოგიგზავნით პერსონალურ ლინკს შესაძენად.<br><br><button class="primary" style="width:auto;padding:10px 18px" type="button" data-req="${esc(S.q)}">მოითხოვე</button></div>`}</section>`;
}
// საერთო ღილაკები (კატალოგი, პროდუქტის გვერდი, სასურველები, შედარება)
$("app").addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  const rn = route().name;
  if (t.dataset.wish) { toggleWish(t.dataset.wish); t.classList.toggle("on", isWish(t.dataset.wish)); t.setAttribute("aria-pressed", isWish(t.dataset.wish)); if (rn === "wishlist") render(); return; }
  if (t.dataset.add) { addToCart(t.dataset.add); if (rn === "catalog") renderCatalog(); else if (rn !== "product") render(); return; }
  if (t.dataset.ws) { openRequest([t.dataset.ws]); return; }
  if (t.dataset.req !== undefined) { openRequest([], t.dataset.req); return; }
  if (rn !== "catalog") return;
  if (t.dataset.b !== undefined) { S.brand = t.dataset.b; renderCatalog(); }
  else if (t.dataset.s !== undefined) { S.sub = t.dataset.s; if (S.brand && !app.products.some((p) => p.category === S.cat && (!S.sub || p.sub === S.sub) && p.brand === S.brand)) S.brand = ""; renderCatalog(); }
  else if (t.id === "notFound") openRequest([], S.q || "");
  else if (t.id === "wsAll") openRequest(Object.keys(cart));
});
$("app").addEventListener("change", (e) => {
  if (e.target.dataset.cmp) { toggleCmp(e.target.dataset.cmp); e.target.checked = isCmp(e.target.dataset.cmp); return; }
  if (route().name !== "catalog") return;
  if (e.target.id === "sort") { S.sort = e.target.value; renderCatalog(); }
  if (e.target.id === "stockOnly") { S.stock = e.target.checked; renderCatalog(); }
});
$("q").addEventListener("input", (e) => { S.q = e.target.value; if (route().name !== "catalog") go("/"); else renderCatalog(); });

/* ================= drawer ================= */
let view = "cart", done = null, wsList = [], wsQuery = "", cN = 0, promo = { code: "", discount: 0 };
export function openDrawer(v) { view = v; $("drawer").hidden = false; $("scrim").hidden = false; renderDrawer(); }
export function closeDrawer() { $("drawer").hidden = true; $("scrim").hidden = true; }
$("openCart").onclick = () => openDrawer("cart");
$("closeCart").onclick = closeDrawer; $("scrim").onclick = closeDrawer;
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });

const items = () => Object.entries(cart).map(([id, q]) => ({ p: pById(id), q })).filter((x) => x.p);
const sum = () => items().reduce((a, x) => a + x.p.price * x.q, 0);
const v = (id) => ($(id)?.value || "").trim();

export function customerFields(pre) {
  const pr = app.profile || {};
  return `<div class="row2"><label>სახელი და გვარი *<input id="${pre}Name" autocomplete="name" value="${esc(pr.full_name || "")}"></label>
    <label>მობილური *<input id="${pre}Phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="5XX XX XX XX" value="${esc(pr.phone || "")}"></label></div>
    <div class="row2"><label>ქალაქი<input id="${pre}City" autocomplete="address-level2" value="${esc(pr.city || "თბილისი")}"></label>
    <label>მისამართი *<input id="${pre}Addr" autocomplete="street-address" value="${esc(pr.address || "")}"></label></div>
    ${payField(pre + "Pay")}
    <div class="cofields" id="${pre}Co"><p class="hint">ინვოისი ამ მონაცემებით შეიქმნება. ფიზიკური პირისთვის საკმარისია პირადი ნომერი.</p>
      <label>კომპანია (არასავალდებულო)<input id="${pre}Comp" autocomplete="organization" value="${esc(pr.company || "")}"></label>
      <label>საიდენტიფიკაციო კოდი / პირადი ნომერი<input id="${pre}Tax" inputmode="numeric" value="${esc(pr.tax_id || "")}"></label></div>
    <label>ელ. ფოსტა (არასავალდებულო)<input id="${pre}Mail" type="email" autocomplete="email" value="${esc(app.session?.user?.email || "")}"></label>
    <label class="agree"><input type="checkbox" id="${pre}Agree"><span>ვეთანხმები <a class="linkbtn" href="#/page/terms" target="_blank">წესებსა და პირობებს</a> და <a class="linkbtn" href="#/page/returns" target="_blank">დაბრუნების პირობებს</a></span></label>`;
}
document.addEventListener("change", (e) => {
  const n = e.target.name || "";
  if (/Pay$/.test(n)) { const box = $(n.replace(/Pay$/, "Co")); if (box) box.hidden = e.target.value !== TRANSFER; }
});
export function readCustomer(pre) {
  return { name: v(pre + "Name"), phone: v(pre + "Phone"), city: v(pre + "City"), address: v(pre + "Addr"),
           company: v(pre + "Comp"), tax_id: v(pre + "Tax"), email: v(pre + "Mail"), note: v(pre + "Note") };
}
export function checkCustomer(c, pre) {
  const fail = (msg, field) => {
    if (pre) {
      document.querySelectorAll(".fielderr").forEach((x) => x.remove());
      document.querySelectorAll(".bad").forEach((x) => x.classList.remove("bad"));
      const el = $(pre + field);
      if (el) {
        const box = field === "Agree" ? el.closest("label") : el;
        box.classList.add("bad");
        box.insertAdjacentHTML("afterend", `<div class="err fielderr">${esc(msg)}</div>`);
        box.scrollIntoView({ block: "center", behavior: "smooth" });
        if (field !== "Agree") el.focus({ preventScroll: true });
        el.addEventListener("input", () => { box.classList.remove("bad"); box.nextElementSibling?.classList.contains("fielderr") && box.nextElementSibling.remove(); }, { once: true });
        el.addEventListener("change", () => { box.classList.remove("bad"); box.nextElementSibling?.classList.contains("fielderr") && box.nextElementSibling.remove(); }, { once: true });
      }
    }
    return msg;
  };
  if (!c.name) return fail("ჩაწერე სახელი და გვარი.", "Name");
  if (!validPhone(c.phone)) return fail("ჩაწერე მობილურის ნომერი — მაგ.: 598 07 96 96", "Phone");
  if (!c.address) return fail("ჩაწერე მიწოდების მისამართი.", "Addr");
  if (pre && $(pre + "Agree") && !$(pre + "Agree").checked) return fail("მონიშნე, რომ ეთანხმები წესებსა და პირობებს.", "Agree");
  return "";
}
export function showDone(d) { done = d; openDrawer("done"); }

function freeBar(subtotal) {
  const from = Number(app.settings.free_delivery_from), left = from - subtotal;
  return left > 0 ? `<div class="freebar"><span>უფასო მიწოდებამდე დარჩა <b>${gel(left)}</b></span><div class="track"><div class="fill" style="width:${Math.min(100, (subtotal / from) * 100).toFixed(0)}%"></div></div></div>`
    : `<div class="freebar ok">მიწოდება უფასოა ✓</div>`;
}

function renderDrawer() {
  const body = $("dBody"), foot = $("dFoot"), title = $("dTitle");
  if (view === "done") return renderDone(body, foot, title);
  if (view === "req") return renderRequest(body, foot, title);
  const it = items();
  if (!it.length) { title.textContent = "კალათა"; body.innerHTML = `<p class="empty" style="padding:40px 0">კალათა ცარიელია.<br>აირჩიე პროდუქტი და დააჭირე „კალათაში“.</p>`; foot.innerHTML = ""; return; }
  if (view === "cart") {
    title.textContent = "კალათა";
    body.innerHTML = freeBar(sum()) + it.map(({ p, q }) => `<div class="line">
      <div class="nm"><a href="${href(productPath(p))}" data-close>${esc(p.brand)} ${esc(p.model)}</a><small>${esc(p.sub)}${p.note ? " · " + esc(p.note) : ""}</small></div>
      <div class="lp">${gel(p.price * q)}</div>
      <div class="qty"><button type="button" data-dec="${p.id}" aria-label="მოკლება">−</button><span>${q}</span><button type="button" data-inc="${p.id}" aria-label="მომატება">+</button></div>
      <button class="rm" type="button" data-rm="${p.id}">წაშლა</button></div>`).join("");
    foot.innerHTML = `<div class="total"><span>პროდუქტები</span><span>${gel(sum())}</span></div>
      <button class="primary" type="button" id="toForm">შეკვეთის გაფორმება</button>
      <button class="ghost" type="button" id="toWs">მოითხოვე საბითუმო ფასი ამ ნივთებზე</button>`;
    $("toForm").onclick = () => { view = "form"; renderDrawer(); };
    $("toWs").onclick = () => openRequest(Object.keys(cart));
    return;
  }
  // checkout
  title.textContent = "შეკვეთის გაფორმება";
  body.innerHTML = `${app.session ? "" : `<p class="notice">გაქვს ანგარიში? <a class="linkbtn" href="#/login" data-close>შედი</a>, რომ შეკვეთა შენს ისტორიაში შეინახოს. შეგიძლია ანგარიშის გარეშეც შეუკვეთო.</p>`}
    <form class="order" id="ord" novalidate>${customerFields("o")}
      <label>კომენტარი<textarea id="oNote" rows="2" placeholder="მაგ.: სასურველი მიტანის დრო, სართული"></textarea></label>
      <div class="promo"><label>პრომო-კოდი<input id="pc" value="${esc(promo.code)}" placeholder="მაგ.: KERA10" autocapitalize="characters"></label><button class="ghost" type="button" id="pcBtn">გამოყენება</button></div>
      <div class="hint" id="pcMsg">${promo.discount ? `ფასდაკლება: −${gel(promo.discount)}` : ""}</div>
      <div class="err" id="oErr"></div></form>`;
  const totals = () => {
    const sub = sum(), d = Math.min(promo.discount, sub), fee = deliveryFor(sub - d, v("oCity"));
    $("dFoot").querySelector(".tots").innerHTML = `<div class="trow"><span>პროდუქტები (${it.reduce((a, x) => a + x.q, 0)})</span><span>${gel(sub)}</span></div>
      ${d ? `<div class="trow ok"><span>ფასდაკლება ${esc(promo.code)}</span><span>−${gel(d)}</span></div>` : ""}
      <div class="trow"><span>მიწოდება${fee ? (/თბილის|tbilis/i.test(v("oCity")) || !v("oCity") ? " (თბილისი)" : " (რეგიონი)") : ""}</span><span>${fee ? gel(fee) : "უფასო"}</span></div>
      <div class="total"><span>სულ</span><span>${gel(sub - d + fee)}</span></div>`;
  };
  foot.innerHTML = `<div class="tots"></div>
    <button class="primary" type="submit" form="ord" id="ordBtn">შეკვეთის დადასტურება</button>
    <button class="ghost" type="button" id="toCart">უკან კალათაში</button>`;
  totals();
  $("oCity").addEventListener("input", totals);
  $("toCart").onclick = () => { view = "cart"; renderDrawer(); };
  $("pcBtn").onclick = async () => {
    const code = v("pc").toUpperCase(); $("pcMsg").textContent = "";
    if (!code) { promo = { code: "", discount: 0 }; totals(); return; }
    const { data, error } = await sb.rpc("check_promo", { p_code: code, p_subtotal: sum() });
    if (error || !data?.ok) { promo = { code: "", discount: 0 }; $("pcMsg").innerHTML = `<span class="err">${esc(error ? errText(error) : data.error)}</span>`; totals(); return; }
    promo = { code, discount: Number(data.discount) }; $("pcMsg").textContent = `ფასდაკლება: −${gel(promo.discount)}`; totals();
  };
  $("ord").onsubmit = async (e) => {
    e.preventDefault();
    const c = readCustomer("o"), err = checkCustomer(c, "o"); if (err) { $("oErr").textContent = err; return; }
    const pay = payVal("oPay"), btn = $("ordBtn"); btn.disabled = true; btn.textContent = "იგზავნება…";
    const lines = items().map(({ p, q }) => ({ name: `${p.brand} ${p.model} (${p.sub})`, qty: q, price: p.price }));
    const { data, error } = await sb.rpc("place_order", { p_items: items().map(({ p, q }) => ({ product_id: p.id, qty: q })), p_customer: c, p_payment: pay, p_promo: promo.code || null });
    btn.disabled = false; btn.textContent = "შეკვეთის დადასტურება";
    if (error) { $("oErr").textContent = errText(error); return; }
    cart = {}; promo = { code: "", discount: 0 }; saveCart(); if (route().name === "catalog") renderCatalog();
    if (app.session) loadProfile().then(updateNav);
    track("purchase", Number(data.total));
    showDone({ kind: "order", pay, order: { ...data, ...c, customer_name: c.name, items: lines, total: Number(data.total) } });
  };
}

function renderDone(body, foot, title) {
  const d = done, o = d.order;
  const isReq = d.kind === "request";
  title.textContent = isReq ? "მოთხოვნა მიღებულია" : "შეკვეთა მიღებულია";
  const extra = o && !isReq ? (Number(o.discount) ? `\nფასდაკლება: −${gel(o.discount)}` : "") + `\nმიწოდება: ${Number(o.delivery_fee) ? gel(o.delivery_fee) : "უფასო"}` : "";
  const msg = isReq ? d.text : `ახალი შეკვეთა ${o.number} — ${STORE.name}\n\n` + o.items.map((l) => `• ${l.name} × ${l.qty} = ${gel(l.price * l.qty)}`).join("\n") +
    `${extra}\n\nსულ: ${gel(o.total)}\nსახელი: ${o.customer_name}\nტელეფონი: ${o.phone}\nქალაქი: ${o.city}\nმისამართი: ${o.address || "—"}\nგადახდა: ${d.pay}` + (o.invoice_no ? invoiceText(o) : "");
  const wa = waLink(msg), bl = !isReq && bankLink(d.pay);
  body.innerHTML = `<div class="done">
    ${isReq ? `<p>${esc(d.note)}</p>` : `<p>შეკვეთის ნომერი: <b style="font-family:var(--mono)">${esc(o.number)}</b>. ${app.session ? "სტატუსს ნახავ „ანგარიშში“." : `სტატუსს ნახავ <a class="linkbtn" href="#/track" data-close>შეკვეთის სტატუსის</a> გვერდზე ნომრით და ტელეფონით.`}</p>
      <div class="tots"><div class="trow"><span>პროდუქტები</span><span>${gel(o.subtotal ?? o.total)}</span></div>${Number(o.discount) ? `<div class="trow ok"><span>ფასდაკლება</span><span>−${gel(o.discount)}</span></div>` : ""}
      <div class="trow"><span>მიწოდება</span><span>${Number(o.delivery_fee) ? gel(o.delivery_fee) : "უფასო"}</span></div><div class="total"><span>სულ</span><span>${gel(o.total)}</span></div></div>`}
    ${o?.invoice_no ? `<div class="bankstep"><b>ინვოისი № ${esc(o.invoice_no)} · ${gel(o.total)}</b>
      <span>ჩარიცხე თანხა და დანიშნულებაში მიუთითე ინვოისის ნომერი. შეკვეთა გაიგზავნება თანხის ჩარიცხვის შემდეგ.</span>
      <div class="req"><span>მიმღები</span><b>${esc(STORE.company || STORE.name)}</b><span>ბანკი</span><b>${esc(STORE.bank || "[დასამატებელია]")}</b><span>IBAN</span><b class="iban">${esc(STORE.iban || "[დასამატებელია]")}</b><span>დანიშნულება</span><b>ინვოისი № ${esc(o.invoice_no)}</b></div>
      <div class="acts2">${STORE.iban ? `<button class="ghost" type="button" id="cpIban">IBAN-ის კოპირება</button>` : ""}<button class="primary" type="button" id="dlInv">ინვოისის ჩამოტვირთვა</button></div></div>` : ""}
    ${bl ? `<div class="bankstep"><b>შემდეგი ნაბიჯი: ${esc(bl.kind)} — ${esc(bl.bank)}</b><span>გადადი ბანკის გვერდზე და შეავსე განაცხადი ${gel(o.total)}-ზე.</span>
      <a class="bankbtn" href="${esc(bl.url)}" target="_blank" rel="noopener">გადადი ${esc(bl.bank)}-ის გვერდზე →</a></div>` : ""}
    ${wa ? `<a class="wa" href="${wa}" target="_blank" rel="noopener">შეგვატყობინე WhatsApp-ით</a>` : ""}
    <p>კითხვებისთვის: <b>${esc(STORE.phone)}</b></p></div>`;
  foot.innerHTML = `<button class="ghost" type="button" id="back">შოპინგის გაგრძელება</button>`;
  $("back").onclick = closeDrawer;
  if ($("cpIban")) $("cpIban").onclick = () => copyText(STORE.iban, "IBAN დაკოპირდა");
  if ($("dlInv")) $("dlInv").onclick = () => downloadInvoice(o);
}

/* ---- price / find requests ---- */
export function openRequest(ids, custom) {
  wsList = ids.filter((id) => pById(id)).map((id) => ({ id, q: Math.max(cart[id] || 0, 1) }));
  if (custom !== undefined) wsList.push({ id: "c" + ++cN, custom, q: 1 });
  wsQuery = ""; openDrawer("req");
}
function renderRequest(body, foot, title) {
  title.textContent = "ფასის მოთხოვნა";
  const pr = app.profile || {};
  body.innerHTML = `<p class="hint">ფასის მოთხოვნა შეგიძლია 1 ცალზეც. საბითუმო ფასს ინდივიდუალურად გამოგიგზავნით. თუ საიტზე ვერ იპოვე ან ამოიწურა, მოგვწერე — მოვიძიებთ და შესაძენ ლინკს გამოგიგზავნით.</p>
    <div id="wsItems" style="display:flex;flex-direction:column;gap:10px">${wsList.map(({ id, q, custom }) => { const p = pById(id); return `<div class="wsitem">
      ${p ? `<div>${esc(p.brand)} ${esc(p.model)}<small>${esc(p.sub)} · საცალო ${gel(p.price)}/ც${p.stock_status === "out" ? " · ამოიწურა" : ""}</small></div>`
          : `<div style="min-width:0"><input data-cust="${id}" id="cust-${id}" value="${esc(custom)}" placeholder="რა გინდა? მაგ.: LG სარეცხი, 8 კგ, თეთრი" style="width:100%;text-align:left"><small>მოვიძიებთ და შესაძენ ლინკს გამოგიგზავნით</small></div>`}
      <div style="display:flex;gap:6px;align-items:center"><input type="number" min="1" step="1" value="${q}" data-wsq="${id}" aria-label="რაოდენობა"><button class="x" type="button" data-wsrm="${id}" aria-label="ამოღება" style="font-size:20px">×</button></div></div>`; }).join("")}</div>
    <div class="wss"><label for="wsQ" style="font-size:13px;color:var(--muted)">პროდუქტის დამატება</label>
      <div class="wssbox"><svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="wsQ" type="search" placeholder="მოძებნე: მაცივარი, Beko, WSRE…" autocomplete="off"></div>
      <div id="wsRes" class="wsres"></div></div>
    <form class="order" id="wsf" novalidate>
      <div class="row2"><label>სახელი და გვარი<input id="wName" value="${esc(pr.full_name || "")}"></label><label>ტელეფონი<input id="wPhone" type="tel" value="${esc(pr.phone || "")}" placeholder="5XX XX XX XX"></label></div>
      <div class="row2"><label>კომპანია (არასავალდებულო)<input id="wCo" value="${esc(pr.company || "")}"></label><label>ს/კ (არასავალდებულო)<input id="wId" value="${esc(pr.tax_id || "")}"></label></div>
      <label>ქალაქი<input id="wCity" value="${esc(pr.city || "თბილისი")}"></label>
      <label>კომენტარი<textarea id="wNote" rows="2" placeholder="მაგ.: ბიუჯეტი, ფერი, მიწოდების ვადა"></textarea></label>
      <div class="err" id="wErr"></div></form>`;
  foot.innerHTML = `<button class="primary" type="submit" form="wsf" id="wsBtn">მოთხოვნის გაგზავნა</button><button class="ghost" type="button" id="wsBack">დახურვა</button>`;
  $("wsBack").onclick = closeDrawer;
  const search = () => {
    wsQuery = $("wsQ").value; const q = wsQuery.trim().toLowerCase(), box = $("wsRes");
    if (!q) { box.innerHTML = ""; return; }
    const hits = app.products.filter((p) => `${p.brand} ${p.model} ${p.sub} ${p.note}`.toLowerCase().includes(q)).slice(0, 6);
    box.innerHTML = hits.map((p) => { const inL = wsList.some((x) => x.id == p.id); return `<button type="button" class="wshit" data-wsadd="${p.id}"${inL ? " disabled" : ""}><span>${esc(p.brand)} ${esc(p.model)}<small>${esc(p.sub)} · ${gel(p.price)}</small></span><b>${inL ? "დამატებულია" : "+ დამატება"}</b></button>`; }).join("")
      + (hits.length ? "" : `<p class="hint" style="padding:6px 2px">„${esc(wsQuery.trim())}“ საიტზე არ გვაქვს.</p>`)
      + `<button type="button" class="wshit" data-wsreq="1"><span>მოგვიძიეთ: „${esc(wsQuery.trim())}“<small>მოვიძიებთ და შესაძენ ლინკს გამოგიგზავნით</small></span><b>+ მოთხოვნა</b></button>`;
  };
  $("wsQ").value = wsQuery; $("wsQ").oninput = search; if (wsQuery) search();
  $("wsRes").onclick = (e) => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.wsadd) { if (!wsList.some((x) => x.id == b.dataset.wsadd)) wsList.push({ id: b.dataset.wsadd, q: 1 }); }
    else if (b.dataset.wsreq) wsList.push({ id: "c" + ++cN, custom: $("wsQ").value.trim(), q: 1 });
    wsQuery = ""; renderDrawer(); };
  $("wsItems").oninput = (e) => { const c = e.target.dataset.cust, q = e.target.dataset.wsq;
    if (c) wsList.find((x) => x.id === c).custom = e.target.value;
    if (q) wsList.find((x) => x.id == q).q = Math.max(0, parseInt(e.target.value, 10) || 0); };
  $("wsItems").onclick = (e) => { const id = e.target.dataset.wsrm; if (id) { wsList = wsList.filter((x) => x.id != id); renderDrawer(); } };
  $("wsf").onsubmit = async (e) => {
    e.preventDefault(); const err = $("wErr");
    if (!wsList.length) return (err.textContent = "დაამატე ერთი პროდუქტი მაინც ან მოგვწერე რა გინდა.");
    if (wsList.some((x) => x.custom !== undefined && !x.custom.trim())) return (err.textContent = "ჩაწერე რა გინდა ან ამოიღე ცარიელი ველი.");
    if (wsList.some((x) => x.q < 1)) return (err.textContent = "რაოდენობა მინიმუმ 1 უნდა იყოს.");
    if (!v("wName")) return (err.textContent = "ჩაწერე სახელი.");
    if (!validPhone(v("wPhone"))) return (err.textContent = "ჩაწერე ტელეფონის ნომერი (9 ციფრი).");
    const find = wsList.some((x) => x.custom !== undefined || pById(x.id)?.stock_status === "out");
    const its = wsList.map(({ id, q, custom }) => { const p = pById(id); return p ? { product_id: p.id, name: `${p.brand} ${p.model} (${p.sub})`, qty: q, price: p.price } : { custom: custom.trim(), qty: q }; });
    const btn = $("wsBtn"); btn.disabled = true;
    const { error } = await sb.from("requests").insert({ user_id: app.session?.user?.id || null, kind: find ? "find" : "wholesale",
      customer_name: v("wName"), phone: v("wPhone"), company: v("wCo"), tax_id: v("wId"), city: v("wCity"), note: v("wNote"), items: its });
    btn.disabled = false;
    if (error) return (err.textContent = errText(error));
    const text = `${find ? "მოთხოვნა — მოსაძიებელი პროდუქტი" : "საბითუმო ფასის მოთხოვნა"} — ${STORE.name}\n\n` +
      its.map((x) => x.custom ? `• ${x.custom} — ${x.qty} ც. [მოსაძიებელი]` : `• ${x.name} — ${x.qty} ც. (საცალო ${gel(x.price)}/ც)`).join("\n") + `\n\nსახელი: ${v("wName")}\nტელეფონი: ${v("wPhone")}`;
    showDone({ kind: "request", text, note: find ? "მოთხოვნა მივიღეთ. მოვიძიებთ შესაბამის მოდელს და გამოგიგზავნით პერსონალურ ლინკს, სადაც შეძლებ შეძენას." : "მოთხოვნა მივიღეთ. საბითუმო ფასს მალე გამოგიგზავნით." });
  };
}
$("dBody").addEventListener("click", (e) => {
  if (e.target.closest("[data-close]")) { closeDrawer(); return; }
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.inc) cart[t.dataset.inc]++;
  else if (t.dataset.dec) { if (--cart[t.dataset.dec] <= 0) delete cart[t.dataset.dec]; }
  else if (t.dataset.rm) delete cart[t.dataset.rm];
  else return;
  saveCart(); renderDrawer(); if (route().name === "catalog") renderCatalog();
});

/* ================= analytics ================= */
function initAnalytics() {
  if (DEMO) return;
  if (ANALYTICS.googleId) {
    const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ANALYTICS.googleId)}`; document.head.appendChild(s);
    window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date()); window.gtag("config", ANALYTICS.googleId, { send_page_view: false });
  }
  if (ANALYTICS.metaPixelId) {
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", ANALYTICS.metaPixelId);
  }
}
export function track(ev, value) {
  if (DEMO) return;
  if (ev === "page") { window.gtag?.("event", "page_view", { page_path: currentPath() }); window.fbq?.("track", "PageView"); }
  if (ev === "purchase") { window.gtag?.("event", "purchase", { value, currency: "GEL" }); window.fbq?.("track", "Purchase", { value, currency: "GEL" }); }
}

/* ================= router ================= */
export function route() {
  const [a, b] = currentPath().replace(/^\/+/, "").split(/[/?]/);
  if (!a) return { name: "catalog" };
  if (a === "c" && b) return { name: "catalog", cat: b };
  if (a === "p" && b) return { name: "product", id: parseInt(b, 10) };
  if (a === "page" && b) return { name: "page", slug: b };
  if (a === "wishlist") return { name: "wishlist" };
  if (a === "compare") return { name: "compare" };
  if (["login", "register", "forgot", "reset"].includes(a)) return { name: "auth", mode: a };
  if (a === "account") return { name: "account" };
  if (a === "order" && b) return { name: "order", number: decodeURIComponent(b) };
  if (a === "track") return { name: "track" };
  if (a === "offer" && b) return { name: "offer", token: b };
  if (a === "admin") return { name: "admin", tab: b || "orders" };
  return { name: "catalog" };
}
export async function render() {
  if (!app.loaded) return;
  const r = route();
  window.scrollTo(0, 0);
  track("page");
  if (!["catalog", "product"].includes(r.name)) setMeta(`${STORE.name} — ${STORE.tagline}`);
  if (r.name === "catalog") return renderCatalog(r.cat);
  if (r.name === "product") return renderProduct(r.id);
  if (r.name === "page") return renderPage(r.slug);
  if (r.name === "wishlist") return renderWishlist();
  if (r.name === "compare") return renderCompare();
  if (r.name === "auth") return renderAuth(r.mode);
  if (r.name === "account") return renderAccount();
  if (r.name === "order") return renderOrder(r.number);
  if (r.name === "track") return renderTrack();
  if (r.name === "offer") return renderOffer(r.token);
  if (r.name === "admin") return renderAdmin(r.tab);
}
window.addEventListener("routechange", () => { updateCounts(); render(); });

/* ================= boot ================= */
function demoBanner() {
  const d = document.createElement("div");
  d.className = "demobar";
  d.innerHTML = `<div class="wrap"><b>დემო რეჟიმი</b><span>მონაცემები ინახება მხოლოდ ამ ბრაუზერში. ელ. ფოსტა და Telegram შეტყობინებები არ იგზავნება.</span>
    <span>ადმინი: <code>admin@kera.ge</code> / <code>kera123</code></span><span>მყიდველი: <code>nino@kera.ge</code> / <code>nino123</code></span><span>პრომო: <code>KERA10</code></span>
    <button type="button" class="linkbtn" id="demoReset">დემოს თავიდან დაწყება</button></div>`;
  document.body.prepend(d);
  let armed = false;
  $("demoReset").onclick = async (e) => {
    if (!armed) { armed = true; e.target.textContent = "დაადასტურე — ყველა შეკვეთა წაიშლება"; setTimeout(() => { armed = false; e.target.textContent = "დემოს თავიდან დაწყება"; }, 4000); return; }
    (await import("./demo.js")).resetDemo(); ["kera-cart", "kera-wish", "kera-cmp"].forEach((k) => { try { localStorage.removeItem(k); } catch {} }); location.hash = "#/"; location.reload();
  };
}
function floatingWA() {
  const a = document.createElement("a");
  a.className = "wafloat"; a.target = "_blank"; a.rel = "noopener";
  a.href = waLink(`გამარჯობა! მაინტერესებს ${STORE.name}-ის პროდუქცია.`); a.setAttribute("aria-label", "მოგვწერე WhatsApp-ში");
  a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3z"/></svg><span>მოგვწერე</span>`;
  document.body.appendChild(a);
}

async function boot() {
  if (DEMO) demoBanner();
  initLinks(); initAnalytics();
  if (STORE.whatsapp) floatingWA();
  updateCounts(); renderFooter();
  if (!configured) {
    $("app").innerHTML = `<div class="setup panel"><h1 style="font-size:28px;margin:0">საიტი ჯერ არ არის დაკავშირებული ბაზასთან</h1>
      <p>შექმენი <code>.env</code> ფაილი <code>.env.example</code>-ის მიხედვით და ჩაწერე Supabase-ის URL და anon key. დეტალები — README.md.</p></div>`;
    return;
  }
  $("app").innerHTML = `<p class="empty">იტვირთება…</p>`;
  const { data } = await sb.auth.getSession();
  app.session = data.session;
  sb.auth.onAuthStateChange(async (event, session) => {
    app.session = session; await loadProfile(); updateNav();
    if (event === "PASSWORD_RECOVERY") go("/reset");
  });
  try { await Promise.all([loadProducts(), loadProfile(), loadSettings()]); }
  catch (e) { $("app").innerHTML = `<p class="empty">${esc(errText(e))}</p>`; return; }
  renderFooter();
  app.loaded = true; updateNav(); render();
}
boot();
