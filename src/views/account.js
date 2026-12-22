import { go } from "../nav.js";
import { sb, errText } from "../supabase.js";
import { STORE, ORDER_STATUS } from "../config.js";
import { $, esc, gel, fmtDate, statusPill, toast, bankLink } from "../ui.js";
import { downloadInvoice } from "../invoice.js";
import { app, loadProfile, updateNav } from "../main.js";

const FLOW = ["new", "awaiting_payment", "paid", "shipped", "delivered"];
const REQ_STATUS = { new: "ახალი", answered: "პასუხი გაცემულია", closed: "დახურული" };

export async function renderAccount() {
  if (!app.session) { go("/login", true); return; }
  const pr = app.profile || {};
  $("app").innerHTML = `<section class="page">
    <div style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap">
      <div><h1>ჩემი ანგარიში</h1><p class="muted" style="margin:6px 0 0">${esc(pr.full_name || app.session.user.email)} · ${esc(app.session.user.email)}</p></div>
      <div style="display:flex;gap:8px">${pr.is_admin ? `<a class="navbtn" href="#/admin">მართვის პანელი</a>` : ""}<button class="ghost" type="button" id="logout">გასვლა</button></div></div>
    <div class="cols">
      <form class="panel stack" id="pf" novalidate><h2>პროფილი</h2>
        <label>სახელი და გვარი<input id="pNm" value="${esc(pr.full_name)}"></label>
        <label>ტელეფონი<input id="pPh" type="tel" value="${esc(pr.phone)}"></label>
        <div class="row2"><label>ქალაქი<input id="pCi" value="${esc(pr.city)}"></label><label>მისამართი<input id="pAd" value="${esc(pr.address)}"></label></div>
        <div class="row2"><label>კომპანია<input id="pCo" value="${esc(pr.company)}"></label><label>ს/კ ან პ/ნ<input id="pTx" value="${esc(pr.tax_id)}"></label></div>
        <p class="hint">ეს მონაცემები შეკვეთისა და ინვოისის ფორმაში ავტომატურად ჩაიწერება.</p>
        <div class="err" id="pErr"></div><button class="primary" type="submit">შენახვა</button></form>
      <div style="display:flex;flex-direction:column;gap:20px;min-width:0">
        <section class="panel"><h2>ჩემი შეკვეთები</h2><div class="olist" id="olist"><p class="muted">იტვირთება…</p></div></section>
        <section class="panel"><h2>ჩემი მოთხოვნები</h2><div class="olist" id="rlist"><p class="muted">იტვირთება…</p></div></section>
      </div></div></section>`;
  $("logout").onclick = async () => { await sb.auth.signOut(); app.session = null; app.profile = null; updateNav(); go("/"); };
  $("pf").onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from("profiles").update({ full_name: $("pNm").value.trim(), phone: $("pPh").value.trim(), city: $("pCi").value.trim(),
      address: $("pAd").value.trim(), company: $("pCo").value.trim(), tax_id: $("pTx").value.trim() }).eq("id", app.session.user.id);
    if (error) return ($("pErr").textContent = errText(error));
    await loadProfile(); toast("შენახულია");
  };
  const [{ data: orders, error: e1 }, { data: reqs }] = await Promise.all([
    sb.from("orders").select("number,status,total,payment,created_at,order_items(name,qty)").order("created_at", { ascending: false }),
    sb.from("requests").select("id,kind,status,items,created_at,admin_note").order("created_at", { ascending: false })]);
  if (!$("olist")) return;
  if (e1) { $("olist").innerHTML = `<p class="err">${esc(errText(e1))}</p>`; return; }
  $("olist").innerHTML = orders.length ? orders.map((o) => `<a class="orow" href="#/order/${encodeURIComponent(o.number)}">
      <div><span class="on">${esc(o.number)}</span> ${statusPill(o.status)}<small>${fmtDate(o.created_at)} · ${esc(o.order_items.map((i) => i.name + (i.qty > 1 ? " ×" + i.qty : "")).join(", "))}</small></div>
      <div class="ot">${gel(o.total)}<small style="display:block;font-weight:400">${esc(o.payment)}</small></div></a>`).join("")
    : `<p class="muted">ჯერ შეკვეთა არ გაქვს. <a class="linkbtn" href="#/">კატალოგში გადასვლა</a></p>`;
  $("rlist").innerHTML = (reqs || []).length ? reqs.map((r) => `<div class="orow">
      <div><b>${r.kind === "find" ? "მოსაძიებელი" : "საბითუმო ფასი"}</b> <span class="pill ${r.status === "new" ? "st-new" : r.status === "answered" ? "st-paid" : "st-cancel"}">${REQ_STATUS[r.status]}</span>
      <small>${fmtDate(r.created_at)} · ${esc(r.items.map((i) => (i.custom || i.name) + " ×" + i.qty).join(", "))}</small>${r.admin_note ? `<small>პასუხი: ${esc(r.admin_note)}</small>` : ""}</div></div>`).join("")
    : `<p class="muted">მოთხოვნები არ გაქვს.</p>`;
}

function orderView(o, items, back) {
  const idx = FLOW.indexOf(o.status), bl = bankLink(o.payment);
  return `<section class="page"><div><a class="linkbtn" href="${back}">← უკან</a></div>
    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:end">
      <div><h1 style="font-family:var(--mono);font-stretch:100%;font-size:32px">${esc(o.number)}</h1><p class="muted" style="margin:6px 0 0">${fmtDate(o.created_at)} · ${esc(o.payment)}</p></div>${statusPill(o.status)}</div>
    ${o.status === "cancelled" ? "" : `<div class="steps">${FLOW.filter((s) => s !== "awaiting_payment" || o.invoice_no).map((s) => `<span class="${FLOW.indexOf(s) <= idx ? "on" : ""}">${ORDER_STATUS[s][0]}</span>`).join("")}</div>`}
    <div class="cols">
      <section class="panel"><h2>მიწოდება</h2><div>${esc(o.customer_name)}<br>${esc(o.phone)}<br>${esc([o.city, o.address].filter(Boolean).join(", "))}</div>
        ${o.company || o.tax_id ? `<div class="muted">${esc(o.company)} ${o.tax_id ? "· " + esc(o.tax_id) : ""}</div>` : ""}</section>
      <section class="panel"><h2>პროდუქტები</h2><div class="tbl"><table class="t" style="min-width:0"><tbody>
        ${items.map((i) => `<tr><td>${esc(i.name)}</td><td class="n">× ${i.qty}</td><td class="n">${gel(i.price * i.qty)}</td></tr>`).join("")}
        ${Number(o.discount) ? `<tr><td>ფასდაკლება ${esc(o.promo_code || "")}</td><td></td><td class="n">−${gel(o.discount)}</td></tr>` : ""}
        ${o.delivery_fee != null ? `<tr><td>მიწოდება</td><td></td><td class="n">${Number(o.delivery_fee) ? gel(o.delivery_fee) : "უფასო"}</td></tr>` : ""}
        <tr><td><b>სულ</b></td><td></td><td class="n"><b>${gel(o.total)}</b></td></tr></tbody></table></div>
        ${o.invoice_no ? `<div class="bankstep"><b>ინვოისი № ${esc(o.invoice_no)}</b>${o.status === "awaiting_payment" ? `<span>ჩარიცხე ${gel(o.total)}: ${esc(STORE.company || STORE.name)} · ${esc(STORE.bank || "[ბანკი]")} · <span style="font-family:var(--mono)">${esc(STORE.iban || "[IBAN]")}</span>. დანიშნულებაში მიუთითე ინვოისის ნომერი.</span>` : ""}
          <button class="primary" type="button" id="dlInv">ინვოისის ჩამოტვირთვა</button></div>` : ""}
        ${bl && o.status === "new" ? `<a class="bankbtn" href="${esc(bl.url)}" target="_blank" rel="noopener">${esc(bl.kind)}: გადადი ${esc(bl.bank)}-ის გვერდზე →</a>` : ""}
      </section></div></section>`;
}

export async function renderOrder(number) {
  if (!app.session) { go("/login", true); return; }
  $("app").innerHTML = `<p class="empty">იტვირთება…</p>`;
  const { data: o, error } = await sb.from("orders").select("*, order_items(name,qty,price)").eq("number", number).maybeSingle();
  if (error || !o) { $("app").innerHTML = `<section class="page"><p class="empty">შეკვეთა ვერ მოიძებნა.</p></section>`; return; }
  const items = o.order_items.map((i) => ({ ...i, price: Number(i.price) }));
  $("app").innerHTML = orderView(o, items, app.profile?.is_admin ? "#/admin/orders" : "#/account");
  if ($("dlInv")) $("dlInv").onclick = () => downloadInvoice({ ...o, total: Number(o.total), items });
}

export function renderTrack() {
  $("app").innerHTML = `<section class="page"><div class="narrow panel"><h1 style="font-size:32px">შეკვეთის სტატუსი</h1>
    <p class="muted" style="margin:0">ჩაწერე შეკვეთის ნომერი და ტელეფონი, რომლითაც შეუკვეთე.</p>
    <form class="stack" id="tf" novalidate><label>შეკვეთის ნომერი<input id="tn" placeholder="K-1001"></label>
      <label>ტელეფონი<input id="tp" type="tel" placeholder="5XX XX XX XX"></label><div class="err" id="terr"></div>
      <button class="primary" type="submit">ნახვა</button></form></div><div id="tres"></div></section>`;
  $("tf").onsubmit = async (e) => {
    e.preventDefault(); $("terr").textContent = "";
    const { data, error } = await sb.rpc("track_order", { p_number: $("tn").value, p_phone: $("tp").value });
    if (error) return ($("terr").textContent = errText(error));
    if (!data) return ($("terr").textContent = "ამ ნომრით და ტელეფონით შეკვეთა ვერ მოიძებნა.");
    const items = data.items.map((i) => ({ ...i, price: Number(i.price) }));
    $("tres").innerHTML = orderView(data, items, "#/track").replace(/^<section class="page"><div><a[^>]*>[^<]*<\/a><\/div>/, '<section class="page" style="padding-top:0">');
    if ($("dlInv")) $("dlInv").onclick = () => downloadInvoice({ ...data, total: Number(data.total), items });
  };
}
