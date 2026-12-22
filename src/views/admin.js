import { go, absUrl } from "../nav.js";
import { sb, errText } from "../supabase.js";
import { CATS, ORDER_STATUS } from "../config.js";
import { $, esc, gel, fmtDate, statusPill, toast, copyText, waToCustomer, ICONS, saveFile } from "../ui.js";
import { downloadInvoice } from "../invoice.js";
import { app, loadProducts, loadSettings, pollAdmin } from "../main.js";

const TABS = [["orders", "შეკვეთები"], ["requests", "მოთხოვნები"], ["offers", "შეთავაზებები"], ["products", "პროდუქტები"], ["pricing", "ფასები და იმპორტი"], ["promos", "პრომო-კოდები"], ["reviews", "შეფასებები"], ["stats", "გაყიდვები"], ["settings", "პარამეტრები"]];
const TYPES = [["wash", "სარეცხი მანქანა"], ["fridge", "მაცივარი"], ["dish", "ჭურჭლის სარეცხი"], ["cooker", "გაზქურა"], ["hob", "ზედა პანელი"], ["oven", "ღუმელი"], ["hood", "გამწოვი"],
  ["micro", "მიკროტალღური"], ["vac", "მტვერსასრუტი"], ["kettle", "წვრილი ტექნიკა"], ["heat", "გამათბობელი"], ["ac", "კონდიციონერი"], ["fridge", "სხვა"]];
const today = () => new Date().toISOString().slice(0, 10);
let offerDraft = null;

export async function renderAdmin(tab) {
  if (!app.session) { go("/login", true); return; }
  if (!app.profile?.is_admin) { $("app").innerHTML = `<section class="page"><div class="narrow panel"><h1 style="font-size:28px">წვდომა არ გაქვს</h1><p>მართვის პანელი მხოლოდ ადმინისტრატორისთვისაა.</p><a class="linkbtn" href="#/account">ჩემი ანგარიში</a></div></section>`; return; }
  $("app").innerHTML = `<section class="page"><div style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap"><h1>მართვა</h1><a class="linkbtn" href="#/account">ჩემი ანგარიში</a></div>
    <nav class="tabs">${TABS.map(([k, l]) => `<a href="#/admin/${k}"${k === tab ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav><div id="adm"><p class="muted">იტვირთება…</p></div></section>`;
  try {
    if (tab === "orders") await orders();
    else if (tab === "requests") await requests();
    else if (tab === "offers") await offers();
    else if (tab === "products") await products();
    else if (tab === "pricing") await pricing();
    else if (tab === "promos") await promos();
    else if (tab === "reviews") await reviews();
    else if (tab === "settings") await settingsTab();
    else if (tab === "stats") await stats();
  } catch (e) { $("adm").innerHTML = `<p class="err">${esc(errText(e))}</p>`; }
}

/* ---------------- orders ---------------- */
async function orders() {
  const { data, error } = await sb.from("orders").select("*, order_items(name,qty,price)").order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  if (!$("adm")) return;
  const unseen = data.filter((o) => !o.seen).map((o) => o.id);
  let filt = "open", q = "";
  const draw = () => {
    const rows = data.filter((o) => (filt === "all" || (filt === "open" ? !["delivered", "cancelled"].includes(o.status) : o.status === filt))
      && (!q || `${o.number} ${o.customer_name} ${o.phone} ${o.company} ${o.invoice_no || ""}`.toLowerCase().includes(q)));
    $("orows").innerHTML = rows.length ? rows.map((o) => `<tr>
      <td><a class="linkbtn" href="#/order/${encodeURIComponent(o.number)}" style="font-family:var(--mono)">${esc(o.number)}</a><small>${fmtDate(o.created_at)}${o.kind === "offer" ? " · შეთავაზება " + esc(o.offer_id) : ""}</small></td>
      <td>${esc(o.customer_name)}<small>${esc(o.phone)}${o.company ? " · " + esc(o.company) : ""}</small><small>${esc([o.city, o.address].filter(Boolean).join(", "))}</small></td>
      <td>${o.order_items.map((i) => esc(i.name) + (i.qty > 1 ? " ×" + i.qty : "")).join("<br>")}${o.note ? `<small>„${esc(o.note)}“</small>` : ""}</td>
      <td class="n">${unseen.includes(o.id) ? '<span class="pill st-new">ახალი</span> ' : ""}${gel(o.total)}<small>${Number(o.discount) ? `ფასდ. −${gel(o.discount)}${o.promo_code ? " (" + esc(o.promo_code) + ")" : ""} · ` : ""}მიწ. ${Number(o.delivery_fee) ? gel(o.delivery_fee) : "უფასო"}</small><small>${esc(o.payment)}</small></td>
      <td><select data-st="${o.id}" aria-label="სტატუსი">${Object.entries(ORDER_STATUS).map(([k, [l]]) => `<option value="${k}"${o.status === k ? " selected" : ""}>${l}</option>`).join("")}</select></td>
      <td style="white-space:nowrap">${o.invoice_no ? `<button class="ghost" type="button" data-inv="${o.id}">ინვოისი</button> ` : ""}${waToCustomer(o.phone, "x") ? `<button class="ghost" type="button" data-wa="${o.id}">WhatsApp</button>` : ""}</td></tr>`).join("")
      : `<tr><td colspan="6" class="muted">შეკვეთები არ არის.</td></tr>`;
  };
  const cnt = (s) => data.filter((o) => o.status === s).length;
  $("adm").innerHTML = `<div class="kpis">
      <div class="kpi"><span>ახალი</span><b>${cnt("new")}</b><small>დასამუშავებელი</small></div>
      <div class="kpi"><span>ელოდება გადახდას</span><b>${cnt("awaiting_payment")}</b><small>${gel(data.filter((o) => o.status === "awaiting_payment").reduce((a, o) => a + Number(o.total), 0))}</small></div>
      <div class="kpi"><span>მისატანი</span><b>${cnt("paid") + cnt("shipped")}</b><small>გადახდილი ან გზაში</small></div>
      <div class="kpi"><span>სულ შეკვეთა</span><b>${data.length}</b><small>ბოლო 500</small></div></div>
    <section class="panel"><div class="tools" style="display:flex;gap:8px;flex-wrap:wrap">
      <select id="of" aria-label="ფილტრი"><option value="open">აქტიური</option><option value="all">ყველა</option>${Object.entries(ORDER_STATUS).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join("")}</select>
      <input id="oq" type="search" placeholder="ძებნა: ნომერი, სახელი, ტელეფონი" style="flex:1;min-width:180px;border:1px solid var(--line);border-radius:8px;padding:8px;background:var(--bg)"></div>
      <div class="tbl"><table class="t"><thead><tr><th>შეკვეთა</th><th>მყიდველი</th><th>პროდუქტები</th><th class="n">ჯამი</th><th>სტატუსი</th><th></th></tr></thead><tbody id="orows"></tbody></table></div></section>`;
  $("of").onchange = (e) => { filt = e.target.value; draw(); };
  $("oq").oninput = (e) => { q = e.target.value.trim().toLowerCase(); draw(); };
  $("adm").addEventListener("change", async (e) => {
    const id = e.target.dataset.st; if (!id) return;
    const { error } = await sb.from("orders").update({ status: e.target.value, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return toast(errText(error));
    data.find((o) => o.id == id).status = e.target.value; toast("სტატუსი შეიცვალა");
  });
  $("adm").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const o = data.find((x) => x.id == (b.dataset.inv || b.dataset.wa)); if (!o) return;
    if (b.dataset.inv) downloadInvoice({ ...o, total: Number(o.total), items: o.order_items.map((i) => ({ ...i, price: Number(i.price) })) });
    if (b.dataset.wa) window.open(waToCustomer(o.phone, `გამარჯობა, ${o.customer_name}! შეკვეთა ${o.number}: ${ORDER_STATUS[o.status][0]}.`), "_blank", "noopener");
  });
  draw();
  if (unseen.length) { await Promise.all(unseen.map((id) => sb.from("orders").update({ seen: true }).eq("id", id))); pollAdmin(); }
}

/* ---------------- requests ---------------- */
async function requests() {
  const { data, error } = await sb.from("requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw error;
  if (!$("adm")) return;
  $("adm").innerHTML = `<section class="panel"><h2>საბითუმო და მოსაძიებელი მოთხოვნები</h2><div class="olist">${data.length ? data.map((r) => `<div class="orow" style="grid-template-columns:1fr">
    <div>${r.seen ? "" : '<span class="pill st-new">ახალი</span> '}<b>${r.kind === "find" ? "მოსაძიებელი" : "საბითუმო ფასი"}</b> · ${fmtDate(r.created_at)} · ${esc(r.customer_name)} · ${esc(r.phone)}${r.company ? " · " + esc(r.company) : ""}${r.tax_id ? " (" + esc(r.tax_id) + ")" : ""}
      <small>${r.items.map((i) => i.custom ? `<b>[მოსაძიებელი]</b> ${esc(i.custom)} ×${i.qty}` : `${esc(i.name)} ×${i.qty} (საცალო ${gel(i.price)})`).join("<br>")}</small>${r.note ? `<small>„${esc(r.note)}“</small>` : ""}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select data-rs="${r.id}" aria-label="სტატუსი"><option value="new"${r.status === "new" ? " selected" : ""}>ახალი</option><option value="answered"${r.status === "answered" ? " selected" : ""}>პასუხი გაცემულია</option><option value="closed"${r.status === "closed" ? " selected" : ""}>დახურული</option></select>
      <input data-rn="${r.id}" value="${esc(r.admin_note)}" placeholder="პასუხი მყიდველისთვის (ჩანს მის ანგარიშში)" style="flex:1;min-width:200px;border:1px solid var(--line);border-radius:8px;padding:7px;background:var(--bg)">
      <button class="ghost" type="button" data-rsave="${r.id}">შენახვა</button>
      <button class="ghost" type="button" data-roffer="${r.id}">შეთავაზების შექმნა</button></div></div>`).join("") : `<p class="muted">მოთხოვნები ჯერ არ არის.</p>`}</div></section>`;
  $("adm").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rsave) {
      const id = b.dataset.rsave;
      const { error } = await sb.from("requests").update({ status: document.querySelector(`[data-rs="${id}"]`).value, admin_note: document.querySelector(`[data-rn="${id}"]`).value.trim() }).eq("id", id);
      toast(error ? errText(error) : "შენახულია");
    }
    if (b.dataset.roffer) {
      const r = data.find((x) => x.id == b.dataset.roffer), it = r.items[0] || {};
      offerDraft = { customer_name: r.customer_name, phone: r.phone, name: it.custom || it.name || "", qty: it.qty || 1, price: it.price || "" };
      go("/admin/offers");
    }
  };
  const unseenR = data.filter((r) => !r.seen).map((r) => r.id);
  if (unseenR.length) { await Promise.all(unseenR.map((id) => sb.from("requests").update({ seen: true }).eq("id", id))); pollAdmin(); }
}

/* ---------------- offers ---------------- */
async function offers() {
  const { data, error } = await sb.from("offers").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw error;
  if (!$("adm")) return;
  const link = (o) => absUrl(`/offer/${o.token}`);
  const st = (o) => (o.status === "active" && o.expires_at < today() ? "expired" : o.status);
  const STL = { active: ["აქტიური", "st-new"], used: ["გამოყენებული", "st-paid"], cancelled: ["გაუქმებული", "st-cancel"], expired: ["ვადაგასული", "st-wait"] };
  const d = offerDraft || {}; offerDraft = null;
  $("adm").innerHTML = `<div class="cols">
    <form class="panel stack" id="ofm" novalidate><h2>ახალი შეთავაზება</h2>
      <div class="row2"><label>მყიდველის სახელი<input id="oc" value="${esc(d.customer_name || "")}"></label><label>მყიდველის ტელეფონი<input id="oph" type="tel" value="${esc(d.phone || "")}"></label></div>
      <label>პროდუქტი (ბრენდი და მოდელი)<input id="on" value="${esc(d.name || "")}" placeholder="მაგ.: LG F2V5HS0W"></label>
      <div class="row2"><label>ტიპი<select id="ok">${TYPES.map(([i, l]) => `<option value="${i}|${l}">${l}</option>`).join("")}</select></label><label>რაოდენობა<input id="oq" type="number" min="1" value="${d.qty || 1}"></label></div>
      <label>მახასიათებლები<input id="od" placeholder="მაგ.: 8 კგ · 1200 ბრუნი · თეთრი"></label>
      <div class="row2"><label>ფასი ₾<input id="op" type="number" min="1" value="${d.price || ""}"></label><label>ძველი ფასი ₾ (არასავ.)<input id="oo" type="number" min="0"></label></div>
      <div class="row2"><label>თვითღირებულება ₾ (არ ჩანს მყიდველს)<input id="ocost" type="number" min="0"></label>
        <label>მოქმედებს<select id="odays"><option value="3">3 დღე</option><option value="7" selected>7 დღე</option><option value="14">14 დღე</option></select></label></div>
      <div class="err" id="oerr"></div><button class="primary" type="submit">ლინკის შექმნა</button><div id="ores"></div></form>
    <section class="panel"><h2>გაცემული შეთავაზებები</h2><div class="olist">${data.length ? data.map((o) => { const s = st(o); return `<div class="orow">
      <div><span class="on">${esc(o.id)}</span> <span class="pill ${STL[s][1]}">${STL[s][0]}</span><small><b>${esc(o.name)}</b> · ${esc(o.type)}${o.note ? " · " + esc(o.note) : ""}</small>
        <small>${esc(o.customer_name || "—")} ${o.phone ? "· " + esc(o.phone) : ""} · ${fmtDate(o.expires_at)}-მდე</small>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${s === "active" ? `<button class="ghost" type="button" data-lk="${o.id}">ლინკი</button>${waToCustomer(o.phone, "x") ? `<button class="ghost" type="button" data-owa="${o.id}">WhatsApp</button>` : ""}<button class="ghost" type="button" data-ocan="${o.id}">გაუქმება</button>`
          : s !== "used" ? `<button class="ghost" type="button" data-ore="${o.id}">ხელახლა გააქტიურება (7 დღე)</button>` : ""}</div></div>
      <div class="ot">${gel(o.price)}${o.qty > 1 ? `<small style="display:block;font-weight:400">× ${o.qty}</small>` : ""}</div></div>`; }).join("") : `<p class="muted">ჯერ შეთავაზება არ შეგიქმნია.</p>`}</div></section></div>`;
  const waMsg = (o) => `გამარჯობა${o.customer_name ? ", " + o.customer_name : ""}! მოვიძიეთ: ${o.name}${o.note ? " (" + o.note + ")" : ""} — ${gel(o.price)}${o.qty > 1 ? " × " + o.qty : ""}.\nშეძენა შეგიძლია ამ ლინკით (მოქმედებს ${fmtDate(o.expires_at)}-ის ჩათვლით):\n${link(o)}`;
  $("ofm").onsubmit = async (e) => {
    e.preventDefault(); const g = (id) => $(id).value.trim();
    if (!g("on")) return ($("oerr").textContent = "ჩაწერე პროდუქტის სახელი.");
    if (!(Number(g("op")) > 0)) return ($("oerr").textContent = "ჩაწერე ფასი.");
    const [icon, type] = g("ok").split("|"); const dt = new Date();
    const id = "K" + String(dt.getFullYear()).slice(2) + String(dt.getMonth() + 1).padStart(2, "0") + String(dt.getDate()).padStart(2, "0") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    const row = { id, customer_name: g("oc"), phone: g("oph"), name: g("on"), type, icon, note: g("od"), price: Number(g("op")), old_price: Number(g("oo")) || null,
      cost: g("ocost") ? Number(g("ocost")) : null, qty: Math.max(1, parseInt(g("oq"), 10) || 1), expires_at: new Date(Date.now() + Number(g("odays")) * 864e5).toISOString().slice(0, 10) };
    const { data: ins, error } = await sb.from("offers").insert(row).select().single();
    if (error) return ($("oerr").textContent = errText(error));
    data.unshift(ins); offers().then(() => {
      const wa = waToCustomer(ins.phone, waMsg(ins));
      $("ores").innerHTML = `<div class="bankstep"><b>${esc(ins.id)} შეიქმნა</b><div class="link" style="font-family:var(--mono);font-size:12px;overflow-wrap:anywhere">${esc(link(ins))}</div>
        <button class="ghost" type="button" data-lk="${ins.id}">ლინკის კოპირება</button>${wa ? `<a class="wa" href="${esc(wa)}" target="_blank" rel="noopener">გაუგზავნე WhatsApp-ით</a>` : ""}</div>`;
    });
  };
  $("adm").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const o = data.find((x) => x.id === (b.dataset.lk || b.dataset.owa || b.dataset.ocan || b.dataset.ore)); if (!o) return;
    if (b.dataset.lk) copyText(link(o), "ლინკი დაკოპირდა");
    if (b.dataset.owa) window.open(waToCustomer(o.phone, waMsg(o)), "_blank", "noopener");
    if (b.dataset.ocan || b.dataset.ore) {
      const upd = b.dataset.ocan ? { status: "cancelled" } : { status: "active", expires_at: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) };
      const { error } = await sb.from("offers").update(upd).eq("id", o.id);
      if (error) return toast(errText(error));
      offers();
    }
  };
}

/* ---------------- products ---------------- */
const STOCK_OPTS = [["in_stock", "მარაგშია"], ["order", "შეკვეთით"], ["out", "ამოიწურა"]];
const specsToText = (s) => (s || []).map((r) => `${r[0]}: ${r[1]}`).join("\n");
const textToSpecs = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""]; });
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function productForm(p = {}, cost) {
  return `<form class="stack" id="pe" novalidate>
    <div class="row2"><label>კატეგორია<select id="ec">${CATS.map((c) => `<option value="${c.id}"${p.category === c.id ? " selected" : ""}>${c.name}</option>`).join("")}</select></label><label>ქვეკატეგორია<input id="es" value="${esc(p.sub || "")}" placeholder="მაგ.: მაცივარი"></label></div>
    <div class="row2"><label>ბრენდი<input id="eb" value="${esc(p.brand || "")}"></label><label>მოდელი<input id="em" value="${esc(p.model || "")}"></label></div>
    <label>მოკლე აღწერა (ბარათზე)<input id="en" value="${esc(p.note || "")}" placeholder="მაგ.: 1000 ბრუნი · A+++"></label>
    <div class="row2"><label>ფასი ₾<input id="epr" type="number" min="1" value="${p.price ?? ""}"></label><label>ძველი ფასი ₾<input id="eol" type="number" min="0" value="${p.old_price ?? ""}"></label></div>
    <div class="row2"><label>მომწოდებლის ფასი ₾ (technoshop)<input id="esp" type="number" min="0" value="${p.supplier_price ?? ""}"></label><label>თვითღირებულება ₾ (არ ჩანს)<input id="eco" type="number" min="0" value="${cost ?? ""}"></label></div>
    <div class="row2"><label>მარაგი<select id="est">${STOCK_OPTS.map(([k, l]) => `<option value="${k}"${(p.stock_status || "in_stock") === k ? " selected" : ""}>${l}</option>`).join("")}</select></label><label>მიწოდების ვადა (დღე, „შეკვეთით“)<input id="eld" type="number" min="0" value="${p.lead_days ?? ""}"></label></div>
    <div class="row2"><label>გარანტია<input id="ew" value="${esc(p.warranty || "")}" placeholder="მაგ.: 2 წელი"></label><label>ხატულა<select id="ei">${Object.keys(ICONS).map((k) => `<option${p.icon === k ? " selected" : ""}>${k}</option>`).join("")}</select></label></div>
    <label>მთავარი სურათის ბმული<input id="eimg" value="${esc(p.image_url || "")}" placeholder="https://..."></label>
    <label>დამატებითი სურათები (თითო ხაზზე ერთი ბმული)<textarea id="eims" rows="2">${esc((p.images || []).join("\n"))}</textarea></label>
    <label>აღწერა (პროდუქტის გვერდზე)<textarea id="ed" rows="4">${esc(p.description || "")}</textarea></label>
    <label>მახასიათებლები (თითო ხაზზე „დასახელება: მნიშვნელობა“)<textarea id="esx" rows="5" placeholder="მოცულობა: 350 ლ&#10;ენერგოკლასი: A++&#10;ზომა: 60×65×185 სმ">${esc(specsToText(p.specs))}</textarea></label>
    <div class="row2"><label>URL (slug)<input id="esl" value="${esc(p.slug || "")}" placeholder="ავტომატურად: beko-wsre6512"></label><label style="flex-direction:row;align-items:center;gap:8px;display:flex"><input type="checkbox" id="eact" style="width:auto"${p.active === false ? "" : " checked"}> ჩანს საიტზე</label></div>
    <div class="err" id="eerr"></div><div style="display:flex;gap:8px"><button class="primary" type="submit">${p.id ? "შენახვა" : "დამატება"}</button>${p.id ? `<button class="ghost" type="button" id="ecancel">დახურვა</button>` : ""}</div></form>`;
}
function readProductForm() {
  const g = (id) => $(id).value.trim(), n = (id) => (g(id) === "" ? null : Number(g(id)));
  const row = { category: g("ec"), sub: g("es"), brand: g("eb"), model: g("em"), note: g("en"), price: Number(g("epr")), old_price: n("eol") || null,
    supplier_price: n("esp"), stock_status: g("est"), lead_days: n("eld"), warranty: g("ew"), icon: g("ei"), image_url: g("eimg"),
    images: g("eims").split("\n").map((s) => s.trim()).filter(Boolean), description: $("ed").value.trim(), specs: textToSpecs($("esx").value), active: $("eact").checked };
  row.slug = slugify(g("esl") || row.brand + "-" + row.model);
  if (!row.brand || !row.model || !row.sub || !(row.price > 0)) return { err: "შეავსე ქვეკატეგორია, ბრენდი, მოდელი და ფასი." };
  return { row, cost: g("eco") };
}
async function saveCost(id, c) {
  return c === "" ? sb.from("product_costs").delete().eq("product_id", id) : sb.from("product_costs").upsert({ product_id: Number(id), cost: Number(c), updated_at: new Date().toISOString() });
}

async function products() {
  const [{ data, error }, { data: costs }] = await Promise.all([
    sb.from("products").select("*").order("category").order("sort").order("id"), sb.from("product_costs").select("*")]);
  if (error) throw error;
  if (!$("adm")) return;
  const cost = Object.fromEntries((costs || []).map((c) => [c.product_id, c.cost]));
  let q = "", editing = null;
  const draw = () => {
    const rows = data.filter((p) => !q || `${p.brand} ${p.model} ${p.sub}`.toLowerCase().includes(q));
    $("prows").innerHTML = rows.map((p) => `<tr>
      <td><button class="linkbtn" type="button" data-pedit="${p.id}" style="text-align:left">${esc(p.brand)} ${esc(p.model)}</button><small>${esc(CATS.find((c) => c.id === p.category)?.name || p.category)} · ${esc(p.sub)}${(p.specs || []).length ? " · " + p.specs.length + " მახას." : ""}${p.description ? " · აღწერა ✓" : ""}</small></td>
      <td><input type="number" min="1" value="${p.price}" data-f="price" data-id="${p.id}" aria-label="ფასი"><small>${p.supplier_price != null ? "მომწ. " + gel(p.supplier_price) : ""}</small></td>
      <td><input type="number" min="0" value="${p.old_price ?? ""}" data-f="old_price" data-id="${p.id}" aria-label="ძველი ფასი"></td>
      <td><input type="number" min="0" value="${cost[p.id] ?? ""}" data-f="cost" data-id="${p.id}" aria-label="თვითღირებულება"></td>
      <td><select data-f="stock_status" data-id="${p.id}" aria-label="მარაგი">${STOCK_OPTS.map(([k, l]) => `<option value="${k}"${p.stock_status === k ? " selected" : ""}>${l}</option>`).join("")}</select></td>
      <td><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-f="active" data-id="${p.id}"${p.active ? " checked" : ""} style="width:auto;min-width:0">ჩანს</label></td>
      <td style="white-space:nowrap"><button class="ghost" type="button" data-psave="${p.id}">შენახვა</button> <button class="ghost" type="button" data-pedit="${p.id}">სრულად</button></td></tr>`).join("");
  };
  $("adm").innerHTML = `<div id="pedit"></div>
    <details class="panel" id="pnew"><summary style="cursor:pointer;font-weight:700">+ ახალი პროდუქტი</summary><div style="margin-top:12px">${productForm({})}</div></details>
    <section class="panel"><input id="pq" type="search" placeholder="ძებნა" style="border:1px solid var(--line);border-radius:8px;padding:8px;background:var(--bg)">
      <p class="hint">სწრაფი ცვლილება — ცხრილში; აღწერა, მახასიათებლები, სურათები, გარანტია — „სრულად“.</p>
      <div class="tbl"><table class="t"><thead><tr><th>პროდუქტი</th><th>ფასი</th><th>ძველი</th><th>თვითღირ.</th><th>მარაგი</th><th>საიტზე</th><th></th></tr></thead><tbody id="prows"></tbody></table></div></section>`;
  const bindForm = (id) => {
    $("pe").onsubmit = async (e) => {
      e.preventDefault(); const r = readProductForm(); if (r.err) return ($("eerr").textContent = r.err);
      const res = id ? await sb.from("products").update(r.row).eq("id", id).select().single() : await sb.from("products").insert(r.row).select().single();
      if (res.error) return ($("eerr").textContent = errText(res.error));
      const c = await saveCost(res.data.id, r.cost); if (c.error) return ($("eerr").textContent = errText(c.error));
      toast(id ? "შენახულია" : "პროდუქტი დაემატა"); await loadProducts(); products();
    };
    if ($("ecancel")) $("ecancel").onclick = () => products();
  };
  bindForm(null);
  $("pq").oninput = (e) => { q = e.target.value.trim().toLowerCase(); draw(); };
  $("adm").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.pedit) {
      editing = data.find((x) => x.id == b.dataset.pedit); $("pnew").remove();
      $("pedit").innerHTML = `<section class="panel"><h2>რედაქტირება: ${esc(editing.brand)} ${esc(editing.model)}</h2>${productForm(editing, cost[editing.id])}</section>`;
      bindForm(editing.id); window.scrollTo(0, 0); return;
    }
    const id = b.dataset.psave; if (!id) return;
    const val = (f) => document.querySelector(`[data-f="${f}"][data-id="${id}"]`);
    const price = Number(val("price").value);
    if (!(price > 0)) return toast("ფასი უნდა იყოს 0-ზე მეტი");
    const upd = { price, old_price: Number(val("old_price").value) || null, active: val("active").checked, stock_status: val("stock_status").value };
    const { error } = await sb.from("products").update(upd).eq("id", id);
    if (error) return toast(errText(error));
    const r2 = await saveCost(id, val("cost").value);
    if (r2.error) return toast(errText(r2.error));
    Object.assign(data.find((x) => x.id == id), upd); cost[id] = val("cost").value === "" ? undefined : Number(val("cost").value);
    toast("შენახულია"); loadProducts();
  };
  draw();
}

/* ---------------- pricing + import ---------------- */
const CSV_COLS = ["category", "sub", "brand", "model", "note", "price", "old_price", "supplier_price", "cost", "stock_status", "lead_days", "warranty", "image_url", "description", "specs"];
function parseCSV(text) {
  text = text.replace(/^\ufeff/, "");
  const sep = (text.split("\n")[0].match(/;/g) || []).length > (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
async function pricing() {
  const { data, error } = await sb.from("products").select("id,category,sub,brand,model,price,supplier_price").order("category").order("id");
  if (error) throw error;
  if (!$("adm")) return;
  $("adm").innerHTML = `<div class="cols">
    <section class="panel stack"><h2>ფასნამატი მომწოდებლის ფასზე</h2>
      <p class="hint">საიტის ფასი = მომწოდებლის (technoshop) ფასი + %-ი + ფიქსირებული ₾. გამოიყენება მხოლოდ იმ პროდუქტებზე, რომელთაც მომწოდებლის ფასი აქვს (${data.filter((p) => p.supplier_price != null).length} / ${data.length}).</p>
      <div class="row2"><label>კატეგორია<select id="mc"><option value="">ყველა</option>${CATS.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}</select></label><label>ნამატი %<input id="mp" type="number" step="0.5" value="0"></label></div>
      <div class="row2"><label>+ ფიქსირებული ₾<input id="mf" type="number" step="1" value="0"></label><label style="flex-direction:row;display:flex;gap:8px;align-items:center"><input type="checkbox" id="m9" style="width:auto" checked> დამრგვალება …9-ზე (მაგ.: 579)</label></div>
      <div id="mprev"></div><div class="err" id="merr"></div><button class="primary" type="button" id="mgo">ფასების განახლება</button></section>
    <section class="panel stack"><h2>იმპორტი Excel / FINA-დან (CSV)</h2>
      <p class="hint">Excel-ში: „შენახვა როგორც“ → CSV UTF-8. პროდუქტი იძებნება ბრენდით და მოდელით: არსებულს განაახლებს, ახალს დაამატებს. ცარიელი უჯრა არსებულ მნიშვნელობას არ ცვლის. specs: „დასახელება: მნიშვნელობა | …“.</p>
      <button class="ghost" type="button" id="tpl">შაბლონის ჩამოტვირთვა</button>
      <label>CSV ფაილი<input id="csvf" type="file" accept=".csv,text/csv"></label>
      <div id="iprev"></div><div class="err" id="ierr"></div></section></div>`;
  const calc = (sp) => { const p = Number($("mp").value) || 0, f = Number($("mf").value) || 0, v = sp * (1 + p / 100) + f; return Math.max(1, $("m9").checked ? Math.ceil(v / 10) * 10 - 1 : Math.round(v)); };
  const prev = () => {
    const c = $("mc").value, list = data.filter((p) => p.supplier_price != null && (!c || p.category === c));
    $("mprev").innerHTML = list.length ? `<div class="tbl" style="max-height:260px;overflow:auto"><table class="t" style="min-width:0"><thead><tr><th>პროდუქტი</th><th class="n">მომწ.</th><th class="n">ახლა</th><th class="n">ახალი</th></tr></thead><tbody>${list.slice(0, 50).map((p) => { const nw = calc(Number(p.supplier_price)); return `<tr><td>${esc(p.brand)} ${esc(p.model)}</td><td class="n">${gel(p.supplier_price)}</td><td class="n">${gel(p.price)}</td><td class="n"><b>${gel(nw)}</b></td></tr>`; }).join("")}</tbody></table></div><p class="hint">${list.length} პროდუქტი შეიცვლება.</p>` : `<p class="muted">ამ კატეგორიაში მომწოდებლის ფასი არცერთს არ აქვს.</p>`;
  };
  ["mc", "mp", "mf", "m9"].forEach((id) => ($(id).oninput = prev)); $("mc").onchange = prev; $("m9").onchange = prev; prev();
  let armed = false;
  $("mgo").onclick = async (e) => {
    if (!armed) { armed = true; e.target.textContent = "დაადასტურე — ფასები შეიცვლება"; setTimeout(() => { armed = false; e.target.textContent = "ფასების განახლება"; }, 4000); return; }
    const { data: n, error } = await sb.rpc("apply_markup", { p_category: $("mc").value || null, p_percent: Number($("mp").value) || 0, p_fixed: Number($("mf").value) || 0, p_round9: $("m9").checked });
    if (error) return ($("merr").textContent = errText(error));
    toast(`${n} პროდუქტის ფასი განახლდა`); await loadProducts(); pricing();
  };
  $("tpl").onclick = () => saveFile("kera-products-template.csv", "\ufeff" + CSV_COLS.join(",") + "\r\n" +
    `big,მაცივარი,Beko,RCNA406I30W,"No Frost · 362 ლ",1299,1499,1199,1050,in_stock,,2 წელი,https://...,"აღწერა","მოცულობა: 362 ლ | ენერგოკლასი: A+"\r\n`, "text/csv;charset=utf-8");
  $("csvf").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return; $("ierr").textContent = "";
    const rows = parseCSV(await f.text()); if (rows.length < 2) return ($("ierr").textContent = "ფაილი ცარიელია.");
    const head = rows[0].map((h) => h.trim().toLowerCase()), idx = (k) => head.indexOf(k);
    if (idx("brand") < 0 || idx("model") < 0) return ($("ierr").textContent = "საჭიროა სვეტები brand და model (ჩამოტვირთე შაბლონი).");
    const { data: all } = await sb.from("products").select("id,brand,model");
    const key = (b, m) => (b + "|" + m).toLowerCase().replace(/\s+/g, "");
    const map = Object.fromEntries((all || []).map((p) => [key(p.brand, p.model), p.id]));
    const items = rows.slice(1).map((r) => {
      const g = (k) => (idx(k) >= 0 ? (r[idx(k)] || "").trim() : "");
      const row = {}; const cost = g("cost");
      for (const k of ["category", "sub", "brand", "model", "note", "warranty", "image_url", "description", "stock_status"]) if (g(k)) row[k] = g(k);
      for (const k of ["price", "old_price", "supplier_price", "lead_days"]) if (g(k)) row[k] = Number(g(k).replace(",", "."));
      if (g("specs")) row.specs = g("specs").split("|").map((s) => { const i = s.indexOf(":"); return i > 0 ? [s.slice(0, i).trim(), s.slice(i + 1).trim()] : [s.trim(), ""]; }).filter((x) => x[0]);
      const id = map[key(g("brand"), g("model"))];
      let err = "";
      if (!g("brand") || !g("model")) err = "ბრენდი/მოდელი აკლია";
      else if (!id && (!row.category || !row.sub || !(row.price > 0))) err = "ახალს სჭირდება category, sub, price";
      else if (row.category && !CATS.some((c) => c.id === row.category)) err = "category: big / bi / home / clim";
      else if (row.stock_status && !["in_stock", "order", "out"].includes(row.stock_status)) err = "stock_status: in_stock / order / out";
      else if (Object.entries(row).some(([k, v]) => typeof v === "number" && isNaN(v))) err = "რიცხვი არასწორია";
      if (!id && !err) row.slug = slugify(row.brand + "-" + row.model);
      return { id, row, cost, err, label: `${g("brand")} ${g("model")}` };
    });
    const bad = items.filter((x) => x.err), upd = items.filter((x) => !x.err && x.id), add = items.filter((x) => !x.err && !x.id);
    $("iprev").innerHTML = `<div class="notice">განახლდება: <b>${upd.length}</b> · დაემატება: <b>${add.length}</b>${bad.length ? ` · შეცდომა: <b>${bad.length}</b>` : ""}</div>
      ${bad.length ? `<div class="err">${bad.slice(0, 10).map((x) => `${esc(x.label || "?")}: ${esc(x.err)}`).join("<br>")}</div>` : ""}
      ${upd.length + add.length ? `<button class="primary" type="button" id="igo">იმპორტი (${upd.length + add.length})</button>` : ""}`;
    if ($("igo")) $("igo").onclick = async (ev) => {
      ev.target.disabled = true; let ok = 0, fail = 0;
      for (const x of [...upd, ...add]) {
        const res = x.id ? await sb.from("products").update(x.row).eq("id", x.id).select("id").single() : await sb.from("products").insert(x.row).select("id").single();
        if (res.error) { fail++; continue; }
        if (x.cost !== "") await saveCost(res.data.id, x.cost);
        ok++;
      }
      toast(`იმპორტი: ${ok} წარმატებით${fail ? `, ${fail} შეცდომა` : ""}`); await loadProducts(); pricing();
    };
  };
}

/* ---------------- promo codes ---------------- */
async function promos() {
  const { data, error } = await sb.from("promo_codes").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  if (!$("adm")) return;
  $("adm").innerHTML = `<div class="cols">
    <form class="panel stack" id="pcf" novalidate><h2>ახალი პრომო-კოდი</h2>
      <label>კოდი<input id="pcc" placeholder="მაგ.: KERA10" style="text-transform:uppercase"></label>
      <div class="row2"><label>ფასდაკლება %<input id="pcp" type="number" min="1" max="90"></label><label>ან თანხა ₾<input id="pca" type="number" min="1"></label></div>
      <div class="row2"><label>მინ. შეკვეთა ₾<input id="pcm" type="number" min="0" value="0"></label><label>გამოყენების ლიმიტი<input id="pcu" type="number" min="1" placeholder="ულიმიტო"></label></div>
      <label>მოქმედებს (ჩათვლით)<input id="pce" type="date"></label>
      <div class="err" id="pcerr"></div><button class="primary" type="submit">შექმნა</button></form>
    <section class="panel"><h2>კოდები</h2><div class="olist">${data.length ? data.map((c) => `<div class="orow"><div><span class="on">${esc(c.code)}</span> <span class="pill ${c.active ? "st-paid" : "st-cancel"}">${c.active ? "აქტიური" : "გამორთული"}</span>
      <small>${c.percent ? Number(c.percent) + "%" : gel(c.amount)}${Number(c.min_total) ? " · " + gel(c.min_total) + "-დან" : ""} · გამოყენებულია ${c.used}${c.max_uses ? " / " + c.max_uses : ""}${c.expires_at ? " · " + fmtDate(c.expires_at) + "-მდე" : ""}</small></div>
      <div style="display:flex;gap:6px"><button class="ghost" type="button" data-pct="${esc(c.code)}">${c.active ? "გამორთვა" : "ჩართვა"}</button><button class="ghost" type="button" data-pcd="${esc(c.code)}">წაშლა</button></div></div>`).join("") : `<p class="muted">კოდები არ არის.</p>`}</div></section></div>`;
  $("pcf").onsubmit = async (e) => {
    e.preventDefault(); const g = (id) => $(id).value.trim();
    const code = g("pcc").toUpperCase().replace(/\s+/g, ""), percent = Number(g("pcp")) || null, amount = Number(g("pca")) || null;
    if (!code) return ($("pcerr").textContent = "ჩაწერე კოდი.");
    if (!percent === !amount) return ($("pcerr").textContent = "მიუთითე ან პროცენტი, ან თანხა.");
    const { error } = await sb.from("promo_codes").insert({ code, percent, amount, min_total: Number(g("pcm")) || 0, max_uses: Number(g("pcu")) || null, expires_at: g("pce") || null });
    if (error) return ($("pcerr").textContent = errText(error));
    toast("კოდი შეიქმნა"); promos();
  };
  $("adm").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.pct) { const c = data.find((x) => x.code === b.dataset.pct); const { error } = await sb.from("promo_codes").update({ active: !c.active }).eq("code", c.code); if (error) return toast(errText(error)); promos(); }
    if (b.dataset.pcd) { const { error } = await sb.from("promo_codes").delete().eq("code", b.dataset.pcd); if (error) return toast(errText(error)); promos(); }
  };
}

/* ---------------- reviews ---------------- */
async function reviews() {
  const { data, error } = await sb.from("reviews").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) throw error;
  if (!$("adm")) return;
  const pn = (id) => { const p = app.products.find((x) => x.id === Number(id)); return p ? `${p.brand} ${p.model}` : "#" + id; };
  $("adm").innerHTML = `<section class="panel"><h2>შეფასებები</h2><p class="hint">შეფასება საიტზე ჩანს მხოლოდ დადასტურების შემდეგ.</p><div class="olist">${data.length ? data.map((r) => `<div class="orow">
    <div><b>${"★".repeat(r.rating)}</b> ${esc(r.author)} · <span class="pill ${r.approved ? "st-paid" : "st-wait"}">${r.approved ? "გამოქვეყნებული" : "მოლოდინში"}</span><small>${esc(pn(r.product_id))} · ${fmtDate(r.created_at)}</small>${r.body ? `<small>„${esc(r.body)}“</small>` : ""}</div>
    <div style="display:flex;gap:6px">${r.approved ? `<button class="ghost" type="button" data-rvh="${r.id}">დამალვა</button>` : `<button class="ghost" type="button" data-rva="${r.id}">დადასტურება</button>`}<button class="ghost" type="button" data-rvd="${r.id}">წაშლა</button></div></div>`).join("") : `<p class="muted">შეფასებები ჯერ არ არის.</p>`}</div></section>`;
  $("adm").onclick = async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const id = b.dataset.rva || b.dataset.rvh || b.dataset.rvd; if (!id) return;
    const { error } = b.dataset.rvd ? await sb.from("reviews").delete().eq("id", id) : await sb.from("reviews").update({ approved: !!b.dataset.rva }).eq("id", id);
    if (error) return toast(errText(error)); reviews();
  };
}

/* ---------------- settings ---------------- */
async function settingsTab() {
  const { data: s, error } = await sb.from("settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  if (!$("adm")) return;
  $("adm").innerHTML = `<div class="cols"><form class="panel stack" id="sf" novalidate><h2>მიწოდება</h2>
      <label>უფასო მიწოდება ₾-დან<input id="sfree" type="number" min="0" value="${s?.free_delivery_from ?? 500}"></label>
      <div class="row2"><label>თბილისი ₾<input id="stb" type="number" min="0" value="${s?.fee_tbilisi ?? 15}"></label><label>რეგიონები ₾<input id="srg" type="number" min="0" value="${s?.fee_regions ?? 30}"></label></div>
      <h2 style="margin-top:8px">Telegram შეტყობინებები</h2>
      <label>Chat ID<input id="stg" value="${esc(s?.telegram_chat_id || "")}" placeholder="მაგ.: 123456789"></label>
      <p class="hint">ახალ შეკვეთასა და მოთხოვნაზე შეტყობინება მოგივა Telegram-ში. ბოტის ტოკენი ჩაიწერება ერთხელ Supabase-ში (იხ. README) — საიტზე არ ჩანს.</p>
      <div class="err" id="serr"></div><button class="primary" type="submit">შენახვა</button></form>
    <section class="panel"><h2>კონტაქტები და რეკვიზიტები</h2><p>ტელეფონი, ელ. ფოსტა, მისამართი, IBAN, სოციალური ქსელები, ანალიტიკა და ბანკების ლინკები იცვლება ფაილში <code>src/config.js</code>.</p></section></div>`;
  $("sf").onsubmit = async (e) => {
    e.preventDefault();
    const upd = { free_delivery_from: Number($("sfree").value) || 0, fee_tbilisi: Number($("stb").value) || 0, fee_regions: Number($("srg").value) || 0, telegram_chat_id: $("stg").value.trim() || null };
    const { error } = await sb.from("settings").update(upd).eq("id", 1);
    if (error) return ($("serr").textContent = errText(error));
    await loadSettings(); toast("შენახულია");
  };
}

/* ---------------- stats ---------------- */
const icost = (i) => { const c = Array.isArray(i.order_item_costs) ? i.order_item_costs[0] : i.order_item_costs; return c && c.cost != null ? Number(c.cost) : null; };
async function stats() {
  const { data, error } = await sb.from("orders").select("id,number,created_at,status,payment,total,delivery_fee,discount,customer_name,order_items(id,name,qty,price,order_item_costs(cost))").neq("status", "cancelled").order("created_at", { ascending: false }).limit(2000);
  if (error) throw error;
  if (!$("adm")) return;
  const months = [...new Set(data.map((o) => o.created_at.slice(0, 7)))]; if (!months.includes(today().slice(0, 7))) months.unshift(today().slice(0, 7));
  months.sort().reverse();
  const MN = ["იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი", "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი"];
  $("adm").innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap"><select id="mon" aria-label="თვე">${months.map((m) => `<option value="${m}">${MN[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join("")}<option value="all">ყველა პერიოდი</option></select><span style="flex:1"></span><button class="ghost" type="button" id="csv">CSV ექსპორტი</button></div>
    <div class="kpis" id="k"></div><section class="panel"><h2>გადახდის ფორმის მიხედვით</h2><div class="chlist" id="byPay"></div></section>
    <p class="hint">გაუქმებული შეკვეთები არ ითვლება. მოგება ითვლება იმ პროდუქტებზე, რომელთაც თვითღირებულება ჩაწერილი ჰქონდა შეკვეთის მომენტში.</p>`;
  const sel = () => { const m = $("mon").value; return data.filter((o) => m === "all" || o.created_at.startsWith(m)); };
  const draw = () => {
    const os = sel(), rev = os.reduce((a, o) => a + Number(o.total), 0);
    const lines = os.flatMap((o) => o.order_items);
    const withCost = lines.filter((i) => icost(i) != null);
    const prof = withCost.reduce((a, i) => a + (Number(i.price) - Number(icost(i))) * i.qty, 0);
    const revC = withCost.reduce((a, i) => a + Number(i.price) * i.qty, 0);
    const paid = os.filter((o) => ["paid", "shipped", "delivered"].includes(o.status)).reduce((a, o) => a + Number(o.total), 0);
    $("k").innerHTML = `<div class="kpi"><span>შემოსავალი</span><b>${gel(rev)}</b><small>${os.length} შეკვეთა · მ.შ. მიწოდება ${gel(os.reduce((a, o) => a + Number(o.delivery_fee || 0), 0))}${os.some((o) => Number(o.discount)) ? ` · ფასდ. −${gel(os.reduce((a, o) => a + Number(o.discount || 0), 0))}` : ""}</small></div>
      <div class="kpi"><span>გადახდილი</span><b>${gel(paid)}</b><small>${gel(rev - paid)} მოლოდინში</small></div>
      <div class="kpi"><span>მოგება</span><b>${gel(prof)}</b><small>${lines.length - withCost.length ? `${lines.length - withCost.length} პოზიციას თვითღირ. აკლია` : "ყველა პოზიციით"}</small></div>
      <div class="kpi"><span>მარჟა</span><b>${revC ? Math.round((prof / revC) * 100) : 0}%</b><small>თვითღირებულების მქონეებზე</small></div>`;
    const by = {}; os.forEach((o) => { const k = o.payment.split(" — ")[0]; by[k] = (by[k] || 0) + Number(o.total); });
    const arr = Object.entries(by).sort((a, b) => b[1] - a[1]);
    $("byPay").innerHTML = arr.length ? arr.map(([k, val]) => `<div class="ch"><span>${esc(k)}</span><div class="track"><div class="fill" style="width:${((val / rev) * 100).toFixed(1)}%"></div></div><b>${gel(val)}</b></div>`).join("") : `<p class="muted">ამ პერიოდში შეკვეთა არ არის.</p>`;
  };
  $("mon").onchange = draw;
  $("csv").onclick = () => {
    const q = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
    const rows = [["შეკვეთა", "თარიღი", "სტატუსი", "მყიდველი", "პროდუქტი", "რაოდენობა", "ფასი", "ჯამი", "თვითღირებულება", "მოგება", "გადახდა"]];
    sel().forEach((o) => o.order_items.forEach((i) => { const c = icost(i);
      rows.push([o.number, o.created_at.slice(0, 10), ORDER_STATUS[o.status][0], o.customer_name, i.name, i.qty, i.price, i.price * i.qty, c ?? "", c != null ? (i.price - c) * i.qty : "", o.payment]); }));
    saveFile(`kera-gayidvebi-${$("mon").value}.csv`, "\ufeff" + rows.map((r) => r.map(q).join(",")).join("\r\n"), "text/csv;charset=utf-8");
  };
  draw();
}
