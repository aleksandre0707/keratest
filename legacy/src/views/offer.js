import { sb, errText } from "../supabase.js";
import { $, esc, gel, fmtDate, svg, payVal } from "../ui.js";
import { app, customerFields, readCustomer, checkCustomer, showDone, deliveryFor } from "../main.js";

export async function renderOffer(token) {
  $("app").innerHTML = `<p class="empty">იტვირთება…</p>`;
  const { data: o, error } = await sb.rpc("get_offer", { p_token: token });
  if (error || !o) { $("app").innerHTML = `<section class="page"><div class="narrow panel"><h1 style="font-size:28px">ლინკი ვერ მოიძებნა</h1><p>შეამოწმე ლინკი ან დაგვიკავშირდი.</p></div></section>`; return; }
  const price = Number(o.price), old = Number(o.old_price || 0), q = o.qty || 1;
  const d = old ? Math.round((1 - price / old) * 100) : 0;
  const blocked = { used: "ამ შეთავაზებით შეკვეთა უკვე გაფორმდა.", cancelled: "შეთავაზება გაუქმებულია.", expired: "შეთავაზების ვადა გავიდა. მოგვწერე და განახლებულ ლინკს გამოგიგზავნით." }[o.status];
  $("app").innerHTML = `<section class="page"><div class="narrow" style="max-width:560px;display:flex;flex-direction:column;gap:16px">
    <h1>${o.customer_name ? esc(o.customer_name) + ", " : ""}შენი შეთავაზება</h1>
    <article class="card" style="flex-direction:row">
      <div class="pic" style="width:120px;flex:none;aspect-ratio:auto">${svg(o.icon, "ph")}${d ? `<span class="badge">−${d}%</span>` : ""}</div>
      <div class="info" style="border-top:0;border-left:1px solid var(--line)">
        <div class="meta"><b>${esc(o.type)}</b><span>№ ${esc(o.id)}</span></div>
        <div style="font-weight:700;font-size:17px">${esc(o.name)}</div>${o.note ? `<div class="note">${esc(o.note)}</div>` : ""}
        <div class="price${d ? " sale" : ""}">${old ? `<s>${gel(old)}</s>` : ""}<strong>${gel(price)}${q > 1 ? ` × ${q}` : ""}</strong></div></div></article>
    <p class="hint">ეს ლინკი შენთვის მოვამზადეთ და ერთჯერადია. მოქმედებს ${fmtDate(o.expires_at)}-ის ჩათვლით.</p>
    ${blocked ? `<p class="notice warn">${blocked}</p>` : `<form class="panel order" id="of" novalidate><h2>შეძენა</h2>${customerFields("f")}
      <div class="err" id="fE"></div>
      <div class="tots" id="fTot"></div>
      <button class="primary" type="submit" id="fBtn">შეძენა</button></form>`}
  </div></section>`;
  if (blocked) return;
  if (!app.profile?.full_name && o.customer_name) $("fName").value = o.customer_name;
  const tot = () => { const fee = deliveryFor(price * q, $("fCity").value);
    $("fTot").innerHTML = `<div class="trow"><span>პროდუქტი</span><span>${gel(price * q)}</span></div><div class="trow"><span>მიწოდება</span><span>${fee ? gel(fee) : "უფასო"}</span></div><div class="total"><span>სულ</span><span>${gel(price * q + fee)}</span></div>`; };
  tot(); $("fCity").addEventListener("input", tot);
  $("of").onsubmit = async (e) => {
    e.preventDefault();
    const c = readCustomer("f"), err = checkCustomer(c, "f"); if (err) return ($("fE").textContent = err);
    const pay = payVal("fPay"), btn = $("fBtn"); btn.disabled = true;
    const { data, error } = await sb.rpc("redeem_offer", { p_token: token, p_customer: c, p_payment: pay });
    btn.disabled = false;
    if (error) return ($("fE").textContent = errText(error));
    showDone({ kind: "order", pay, order: { ...data, ...c, customer_name: c.name, total: Number(data.total),
      items: [{ name: o.name + (o.type ? ` (${o.type})` : ""), qty: q, price }] } });
    renderOffer(token);
  };
}
