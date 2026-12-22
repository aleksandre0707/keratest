import { sb, errText } from "../supabase.js";
import { STORE, CATS, INSTALLMENT } from "../config.js";
import { $, esc, gel, svg, fmtDate, toast, waLink } from "../ui.js";
import { setMeta, href, absUrl } from "../nav.js";
import { app, pById, disc, card, productPath, addToCart, isWish, isCmp, toggleWish, toggleCmp, stockBadge, openRequest } from "../main.js";

const stars = (n) => `<span class="stars" aria-label="${n} / 5">${"★".repeat(Math.round(n))}<span>${"★".repeat(5 - Math.round(n))}</span></span>`;

// განვადების სავარაუდო ყოველთვიური (ჩართე config.js-ში, როცა ბანკის პირობებს გაიგებ)
function monthly(price, m) {
  const r = INSTALLMENT.monthlyRatePct / 100;
  return r ? (price * r) / (1 - Math.pow(1 + r, -m)) : price / m;
}

export async function renderProduct(id) {
  const p = pById(id);
  if (!p) { $("app").innerHTML = `<section class="page"><div class="narrow panel"><h1 style="font-size:28px">პროდუქტი ვერ მოიძებნა</h1><p>შესაძლოა საიტიდან მოიხსნა. <a class="linkbtn" href="#/">კატალოგში დაბრუნება</a></p></div></section>`; return; }
  const C = CATS.find((c) => c.id === p.category), d = disc(p), out = p.stock_status === "out";
  const title = `${p.brand} ${p.model}`;
  setMeta(`${title} — ${p.sub} — ${STORE.name}`, `${p.sub} ${title}${p.note ? ": " + p.note : ""}. ფასი ${gel(p.price)}. ${p.warranty ? "გარანტია " + p.warranty + ". " : ""}მიწოდება უფასოა ${app.settings.free_delivery_from} ₾-დან.`);
  const imgs = [...new Set([p.image_url, ...(p.images || [])].filter(Boolean))];
  const specs = (p.specs || []).filter((r) => r && r[0]);
  const related = app.products.filter((x) => x.id !== p.id && x.category === p.category && x.sub === p.sub).slice(0, 4);
  const more = related.length < 4 ? app.products.filter((x) => x.id !== p.id && x.category === p.category && !related.includes(x)).slice(0, 4 - related.length) : [];
  const free = p.price >= Number(app.settings.free_delivery_from);

  $("app").innerHTML = `<section class="page pdp">
    <nav class="crumbs" aria-label="ნავიგაცია"><a href="#/">მთავარი</a><span>/</span><a href="${href("/c/" + p.category)}">${esc(C?.name || "")}</a><span>/</span><span>${esc(p.sub)}</span></nav>
    <div class="pdp-grid">
      <div class="gallery">
        <div class="gmain">${svg(p.icon, "ph")}${imgs[0] ? `<img id="gImg" alt="${esc(title)}" src="${esc(imgs[0])}" onerror="this.remove()">` : ""}${d ? `<span class="badge">−${d}%</span>` : ""}</div>
        ${imgs.length > 1 ? `<div class="thumbs">${imgs.map((u, i) => `<button type="button" data-img="${esc(u)}" aria-label="სურათი ${i + 1}"${i ? "" : ' aria-current="true"'}>${svg(p.icon, "ph")}<img alt="" src="${esc(u)}" onerror="this.remove()"></button>`).join("")}</div>` : ""}
      </div>
      <div class="pbuy">
        <div class="meta"><b>${esc(p.brand)}</b><span>${esc(p.sub)}</span></div>
        <h1>${esc(title)}</h1>
        ${p.note ? `<p class="lead">${esc(p.note)}</p>` : ""}
        <div id="rSum"></div>
        <div class="price big${d ? " sale" : ""}">${p.old_price ? `<s>${gel(p.old_price)}</s>` : ""}<strong>${gel(p.price)}</strong>${d ? `<em>დანაზოგი ${gel(p.old_price - p.price)}</em>` : ""}</div>
        ${INSTALLMENT.enabled ? `<div class="inst">განვადებით: <select id="instM">${INSTALLMENT.months.map((m) => `<option value="${m}"${m === 12 ? " selected" : ""}>${m} თვე</option>`).join("")}</select> <b id="instV"></b>/თვეში <small>სავარაუდო, ბანკის დამტკიცებით</small></div>` : ""}
        <ul class="facts">
          <li>${stockBadge(p)}${p.stock_status === "order" ? `<span>მოგაწვდით შეკვეთიდან ${p.lead_days ? p.lead_days + " დღეში" : "რამდენიმე დღეში"}</span>` : out ? `<span>მოგვწერე — მოვიძიებთ</span>` : `<span>მიწოდება 1–3 სამუშაო დღეში</span>`}</li>
          <li><b>მიწოდება:</b> ${free ? "უფასო" : `თბილისში ${gel(app.settings.fee_tbilisi)}, რეგიონებში ${gel(app.settings.fee_regions)} · უფასო ${gel(app.settings.free_delivery_from)}-დან`}</li>
          ${p.warranty ? `<li><b>გარანტია:</b> ${esc(p.warranty)} (ოფიციალური)</li>` : ""}
          <li><b>გადახდა:</b> გადარიცხვა ინვოისით · განვადება · ნაწილ-ნაწილ</li>
        </ul>
        ${out ? `<button class="primary" type="button" id="pReq">მოითხოვე — მოგიძიებთ</button>`
              : `<div class="buyrow"><div class="qty big"><button type="button" id="qm" aria-label="მოკლება">−</button><span id="qv">1</span><button type="button" id="qp" aria-label="მომატება">+</button></div>
                 <button class="primary" type="button" id="pAdd">კალათაში დამატება</button></div>`}
        <div class="acts3">
          <button class="ghost" type="button" id="pWish" aria-pressed="${isWish(p.id)}">${isWish(p.id) ? "♥ სასურველებშია" : "♡ სასურველებში"}</button>
          <button class="ghost" type="button" id="pCmp" aria-pressed="${isCmp(p.id)}">${isCmp(p.id) ? "✓ შედარებაშია" : "⇄ შედარება"}</button>
          <button class="ghost" type="button" id="pWs">საბითუმო ფასი</button>
        </div>
        ${STORE.whatsapp ? `<a class="wa" target="_blank" rel="noopener" href="${waLink(`გამარჯობა! მაინტერესებს: ${title} (${gel(p.price)})\n${absUrl(productPath(p))}`)}">კითხვა გაქვს? მოგვწერე WhatsApp-ში</a>` : ""}
      </div>
    </div>
    <div class="pdp-info">
      ${p.description ? `<section class="panel"><h2>აღწერა</h2><div class="desc">${esc(p.description).replace(/\n/g, "<br>")}</div></section>` : ""}
      <section class="panel"><h2>მახასიათებლები</h2>${specs.length ? `<table class="specs"><tbody>${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>`
        : `<table class="specs"><tbody><tr><th>ბრენდი</th><td>${esc(p.brand)}</td></tr><tr><th>მოდელი</th><td>${esc(p.model)}</td></tr><tr><th>ტიპი</th><td>${esc(p.sub)}</td></tr>${p.note ? `<tr><th>მოკლედ</th><td>${esc(p.note)}</td></tr>` : ""}${p.warranty ? `<tr><th>გარანტია</th><td>${esc(p.warranty)}</td></tr>` : ""}</tbody></table>
           <p class="hint">სრული მახასიათებლებისთვის მოგვწერე — გამოგიგზავნით.</p>`}</section>
      <section class="panel" id="revs"><h2>შეფასებები</h2><p class="muted">იტვირთება…</p></section>
    </div>
    ${related.length + more.length ? `<section><h2 class="h2">მსგავსი პროდუქტები</h2><div class="grid">${[...related, ...more].map(card).join("")}</div></section>` : ""}
  </section>`;

  // structured data (Google)
  document.getElementById("ld-product")?.remove();
  const ld = document.createElement("script"); ld.type = "application/ld+json"; ld.id = "ld-product";
  ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: title, brand: { "@type": "Brand", name: p.brand }, sku: p.model, image: imgs, description: p.description || p.note,
    offers: { "@type": "Offer", priceCurrency: "GEL", price: p.price, url: absUrl(productPath(p)), availability: out ? "https://schema.org/OutOfStock" : p.stock_status === "order" ? "https://schema.org/BackOrder" : "https://schema.org/InStock" } });
  document.head.appendChild(ld);

  let qty = 1;
  if ($("qm")) {
    $("qm").onclick = () => { qty = Math.max(1, qty - 1); $("qv").textContent = qty; };
    $("qp").onclick = () => { qty++; $("qv").textContent = qty; };
    $("pAdd").onclick = () => addToCart(p.id, qty);
  }
  if ($("pReq")) $("pReq").onclick = () => openRequest([p.id]);
  $("pWs").onclick = () => openRequest([p.id]);
  $("pWish").onclick = (e) => { toggleWish(p.id); e.target.textContent = isWish(p.id) ? "♥ სასურველებშია" : "♡ სასურველებში"; e.target.setAttribute("aria-pressed", isWish(p.id)); };
  $("pCmp").onclick = (e) => { toggleCmp(p.id); e.target.textContent = isCmp(p.id) ? "✓ შედარებაშია" : "⇄ შედარება"; e.target.setAttribute("aria-pressed", isCmp(p.id)); };
  document.querySelector(".thumbs")?.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-img]"); if (!b) return;
    const main = document.querySelector(".gmain"); main.querySelector("img")?.remove();
    main.insertAdjacentHTML("beforeend", `<img alt="${esc(title)}" src="${esc(b.dataset.img)}" onerror="this.remove()">`);
    document.querySelectorAll(".thumbs button").forEach((x) => x.removeAttribute("aria-current")); b.setAttribute("aria-current", "true");
  });
  if ($("instM")) { const up = () => ($("instV").textContent = gel(Math.ceil(monthly(p.price, Number($("instM").value))))); $("instM").onchange = up; up(); }

  loadReviews(p);
}

async function loadReviews(p) {
  const { data, error } = await sb.from("reviews").select("id,author,rating,body,approved,created_at,user_id").eq("product_id", p.id).order("created_at", { ascending: false });
  const box = $("revs"); if (!box || route_changed(p)) return;
  if (error) { box.innerHTML = `<h2>შეფასებები</h2><p class="err">${esc(errText(error))}</p>`; return; }
  const ok = data.filter((r) => r.approved), mine = app.session && data.find((r) => r.user_id === app.session.user.id);
  const avg = ok.length ? ok.reduce((a, r) => a + r.rating, 0) / ok.length : 0;
  if (ok.length && $("rSum")) $("rSum").innerHTML = `<a class="rsum" href="#revs" onclick="document.getElementById('revs').scrollIntoView({behavior:'smooth'});return false">${stars(avg)} ${avg.toFixed(1)} · ${ok.length} შეფასება</a>`;
  box.innerHTML = `<h2>შეფასებები${ok.length ? ` <small class="muted">${avg.toFixed(1)} / 5 · ${ok.length}</small>` : ""}</h2>
    ${ok.length ? `<div class="rlist">${ok.map((r) => `<div class="rev"><div>${stars(r.rating)} <b>${esc(r.author)}</b> <small class="muted">${fmtDate(r.created_at)}</small></div>${r.body ? `<p>${esc(r.body)}</p>` : ""}</div>`).join("")}</div>` : `<p class="muted">ჯერ შეფასება არ არის.</p>`}
    ${mine ? (mine.approved ? "" : `<p class="notice">შენი შეფასება მიღებულია და გამოჩნდება მოდერაციის შემდეგ.</p>`)
      : app.session ? `<form class="stack rform" id="rf" novalidate><h3>დაწერე შეფასება</h3>
          <div class="rate" role="radiogroup" aria-label="შეფასება">${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="rt" id="rt${n}" value="${n}"${n === 5 ? " checked" : ""}><label for="rt${n}" title="${n}">★</label>`).join("")}</div>
          <label>კომენტარი<textarea id="rb" rows="3" maxlength="1000" placeholder="რა მოგეწონა, რა არა?"></textarea></label>
          <div class="err" id="rErr"></div><button class="primary" type="submit" style="width:auto">გაგზავნა</button></form>`
      : `<p class="muted"><a class="linkbtn" href="#/login">შედი</a>, რომ დაწერო შეფასება.</p>`}`;
  if ($("rf")) $("rf").onsubmit = async (e) => {
    e.preventDefault();
    const rating = Number(document.querySelector('input[name="rt"]:checked')?.value || 5);
    const author = app.profile?.full_name || app.session.user.email.split("@")[0];
    const { error } = await sb.from("reviews").insert({ product_id: p.id, user_id: app.session.user.id, author, rating, body: $("rb").value.trim() });
    if (error) return ($("rErr").textContent = errText(error));
    toast("მადლობა! შეფასება გამოჩნდება მოდერაციის შემდეგ"); loadReviews(p);
  };
}
const route_changed = (p) => !document.querySelector(".pdp") || !document.title.includes(p.model);
