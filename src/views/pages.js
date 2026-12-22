import { STORE } from "../config.js";
import { $, esc, gel } from "../ui.js";
import { setMeta, href } from "../nav.js";
import { app, card, wishList, cmpList, toggleCmp, clearCmp, productPath, addToCart, stockBadge, disc, render } from "../main.js";

const T = () => ({ free: gel(app.settings.free_delivery_from), tb: gel(app.settings.fee_tbilisi), rg: gel(app.settings.fee_regions) });
const todo = (t) => `<span class="todo">${t}</span>`;
const seller = () => `${esc(STORE.company || STORE.name)}${STORE.taxId ? ` (ს/კ ${esc(STORE.taxId)})` : ` (${todo("ს/კ დასამატებელია")})`}`;

// ⚠️ ტექსტები ნიმუშია — გამოქვეყნებამდე გადაახედე იურისტს
export const PAGES = [
  { slug: "about", title: "ჩვენ შესახებ", body: () => `
    <p>${esc(STORE.name)} — საოჯახო ტექნიკის ონლაინ მაღაზია. გთავაზობთ მსხვილ და ჩასაშენებელ ტექნიკას, სამზარეულოს წვრილ ტექნიკას და გათბობა-გაგრილების მოწყობილობებს ოფიციალური გარანტიით.</p>
    <p>თუ საიტზე სასურველ მოდელს ვერ იპოვი, მოგვწერე — მოვიძიებთ და გამოგიგზავნით პერსონალურ ლინკს შესაძენად. საბითუმო ფასის მოთხოვნა შესაძლებელია 1 ცალზეც.</p>
    <h2>კონტაქტი</h2>
    <p>ტელეფონი / WhatsApp: <b>${esc(STORE.phone)}</b><br>ელ. ფოსტა: <b><a class="linkbtn" href="mailto:${esc(STORE.email)}">${esc(STORE.email)}</a></b><br>
    მისამართი: ${STORE.address ? esc(STORE.address) : todo("დასამატებელია")}<br>სამუშაო საათები: ${esc(STORE.hours)}</p>` },
  { slug: "delivery", title: "მიწოდება", body: () => { const t = T(); return `
    <ul><li>შეკვეთა <b>${t.free}-დან და მეტი — მიწოდება უფასოა</b> მთელ საქართველოში.</li>
    <li>${t.free}-მდე: თბილისში — <b>${t.tb}</b>, რეგიონებში — <b>${t.rg}</b>.</li>
    <li>მიწოდების ვადა: თბილისში 1–2 სამუშაო დღე, რეგიონებში 2–4 სამუშაო დღე (მარაგში არსებულ პროდუქტზე). „შეკვეთით“ მონიშნულ პროდუქტზე ვადა მითითებულია პროდუქტის გვერდზე.</li>
    <li>საბანკო გადარიცხვისას შეკვეთა იგზავნება თანხის ჩარიცხვის შემდეგ; განვადებისა და ნაწილ-ნაწილ გადახდისას — ბანკის მიერ დამტკიცების შემდეგ.</li>
    <li>მიწოდება ხდება შენობის შესასვლელამდე. სართულზე ატანა და მონტაჟი — შეთანხმებით.</li>
    <li>ჩაბარებისას შეამოწმე შეფუთვა და პროდუქტის გარეგნული მდგომარეობა; დაზიანების შემთხვევაში აღნიშნე კურიერთან და დაგვიკავშირდი.</li></ul>`; } },
  { slug: "returns", title: "დაბრუნება და გაცვლა", body: () => `
    <p>დისტანციურად შეძენილი პროდუქტის დაბრუნება შეგიძლია <b>მიღებიდან 14 კალენდარული დღის განმავლობაში</b>, მიზეზის მითითების გარეშე, თუ:</p>
    <ul><li>პროდუქტი არ არის გამოყენებული და შენარჩუნებულია მისი სასაქონლო სახე;</li><li>დაცულია ორიგინალი შეფუთვა, კომპლექტაცია და დოკუმენტაცია.</li></ul>
    <p>დაბრუნების სურვილის შესახებ შეგვატყობინე ${esc(STORE.phone)} ან ${esc(STORE.email)}. თანხა დაგიბრუნდება იმავე ანგარიშზე, პროდუქტის მიღებიდან 14 დღის განმავლობაში. დაბრუნების ტრანსპორტირების ხარჯს ფარავს მყიდველი, თუ პროდუქტი არ არის წუნდებული.</p>
    <p>წუნდებული პროდუქტის შემთხვევაში იხილე <a class="linkbtn" href="#/page/warranty">საგარანტიო პირობები</a>.</p>` },
  { slug: "warranty", title: "გარანტია", body: () => `
    <p>ყველა პროდუქტს აქვს მწარმოებლის ოფიციალური გარანტია. გარანტიის ვადა მითითებულია პროდუქტის გვერდზე და საგარანტიო ტალონში.</p>
    <ul><li>გარანტია ვრცელდება ქარხნულ დეფექტზე.</li><li>გარანტია არ ვრცელდება მექანიკურ დაზიანებაზე, არასწორ მონტაჟზე, ძაბვის ცვლილებით გამოწვეულ დაზიანებაზე და ინსტრუქციის დარღვევით გამოყენებაზე.</li>
    <li>საგარანტიო მომსახურებისთვის დაგვიკავშირდი — მიგითითებთ ავტორიზებულ სერვის-ცენტრს ან თავად მოვაგვარებთ.</li></ul>
    <p>შეინახე საგარანტიო ტალონი და ინვოისი / ჩეკი.</p>` },
  { slug: "privacy", title: "კონფიდენციალურობა", body: () => `
    <p>${seller()} ამუშავებს მხოლოდ იმ მონაცემებს, რომლებიც შეკვეთის შესრულებისთვისაა საჭირო: სახელი, ტელეფონი, ელ. ფოსტა, მისამართი, ინვოისისთვის — კომპანიის სახელი და საიდენტიფიკაციო ნომერი.</p>
    <ul><li>მონაცემებს ვიყენებთ შეკვეთის დამუშავების, მიწოდებისა და ინვოისის გაცემისთვის, ასევე შენთან დასაკავშირებლად.</li>
    <li>მონაცემებს გადავცემთ მხოლოდ კურიერს (მიწოდებისთვის) და ბანკს (განვადების / ნაწილ-ნაწილ გადახდის შერჩევისას).</li>
    <li>მონაცემები ინახება დაცულ სერვერზე. ანგარიშის წაშლა და მონაცემების ასლის მოთხოვნა შეგიძლია ${esc(STORE.email)}-ზე.</li>
    <li>საიტი იყენებს ბრაუზერის მეხსიერებას კალათის, სასურველებისა და შესვლის შესანახად${"" }; ანალიტიკის ჩართვის შემთხვევაში — Google Analytics / Meta Pixel ქუქი-ფაილებს.</li></ul>
    <p>დოკუმენტი შედგენილია „პერსონალურ მონაცემთა დაცვის შესახებ“ საქართველოს კანონის შესაბამისად.</p>` },
  { slug: "terms", title: "წესები და პირობები", body: () => { const t = T(); return `
    <p>საიტის გამოყენებით და შეკვეთის გაფორმებით ეთანხმები ქვემოთ მოცემულ პირობებს. გამყიდველი: ${seller()}.</p>
    <h2>ფასები და შეკვეთა</h2><ul><li>ფასები მითითებულია ლარში, დღგ-ს ჩათვლით. ფასი შეიძლება შეიცვალოს გაფრთხილების გარეშე; გაფორმებული შეკვეთის ფასი არ იცვლება.</li>
    <li>შეკვეთა ითვლება მიღებულად მისი დადასტურების შემდეგ. მარაგის არარსებობის შემთხვევაში დაგიკავშირდებით და შემოგთავაზებთ ალტერნატივას ან დაგიბრუნებთ თანხას.</li>
    <li>პერსონალური შეთავაზების ლინკი ერთჯერადია და მოქმედებს მითითებულ ვადამდე.</li></ul>
    <h2>გადახდა</h2><ul><li>საბანკო გადარიცხვა ინვოისით (წინასწარ). ადგილზე, კურიერთან გადახდა არ ხდება.</li><li>განვადება და ნაწილ-ნაწილ გადახდა — პარტნიორი ბანკის პირობებით და დამტკიცებით.</li></ul>
    <h2>მიწოდება</h2><p>უფასოა ${t.free}-დან; დეტალები — <a class="linkbtn" href="#/page/delivery">მიწოდების გვერდზე</a>.</p>
    <h2>დაბრუნება და გარანტია</h2><p>იხილე <a class="linkbtn" href="#/page/returns">დაბრუნების</a> და <a class="linkbtn" href="#/page/warranty">გარანტიის</a> პირობები.</p>
    <h2>დავები</h2><p>დავები წყდება მოლაპარაკებით, შეუთანხმებლობისას — საქართველოს კანონმდებლობით დადგენილი წესით.</p>`; } }
];

export function renderPage(slug) {
  const p = PAGES.find((x) => x.slug === slug);
  if (!p) { $("app").innerHTML = `<section class="page"><p class="empty">გვერდი ვერ მოიძებნა.</p></section>`; return; }
  setMeta(`${p.title} — ${STORE.name}`, `${p.title}: ${STORE.name}, ${STORE.tagline}.`);
  $("app").innerHTML = `<section class="page"><div class="doc-grid">
    <nav class="doc-nav" aria-label="ინფორმაცია">${PAGES.map((x) => `<a href="${href("/page/" + x.slug)}"${x.slug === slug ? ' aria-current="page"' : ""}>${esc(x.title)}</a>`).join("")}</nav>
    <article class="panel doc"><h1>${esc(p.title)}</h1>${p.body()}</article></div></section>`;
}

export function renderWishlist() {
  setMeta(`სასურველები — ${STORE.name}`);
  const l = wishList();
  $("app").innerHTML = `<section class="page"><h1>სასურველები</h1>
    ${l.length ? `<div class="grid">${l.map(card).join("")}</div>` : `<p class="empty">სია ცარიელია. პროდუქტის ბარათზე დააჭირე ♡-ს, რომ აქ შეინახო.<br><br><a class="linkbtn" href="#/">კატალოგში გადასვლა</a></p>`}</section>`;
}

export function renderCompare() {
  setMeta(`შედარება — ${STORE.name}`);
  const l = cmpList();
  if (!l.length) { $("app").innerHTML = `<section class="page"><h1>შედარება</h1><p class="empty">შესადარებელი პროდუქტი არ არის. ბარათზე მონიშნე „შედარება“ (მაქსიმუმ 4).<br><br><a class="linkbtn" href="#/">კატალოგში გადასვლა</a></p></section>`; return; }
  const keys = [...new Set(l.flatMap((p) => (p.specs || []).map((r) => r[0]).filter(Boolean)))];
  const spec = (p, k) => (p.specs || []).find((r) => r[0] === k)?.[1] || "—";
  const row = (label, f) => { const vals = l.map(f); const diff = new Set(vals.map(String)).size > 1; return `<tr${diff ? ' class="diff"' : ""}><th>${label}</th>${vals.map((v) => `<td>${v}</td>`).join("")}</tr>`; };
  $("app").innerHTML = `<section class="page"><div style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap"><h1>შედარება</h1><button class="ghost" type="button" id="cmpAll" style="width:auto">სიის გასუფთავება</button></div>
    <p class="hint">განსხვავებული მნიშვნელობები მონიშნულია.</p>
    <div class="tbl"><table class="t cmp"><thead><tr><th></th>${l.map((p) => `<th><a class="linkbtn" href="${href(productPath(p))}">${esc(p.brand)} ${esc(p.model)}</a><button class="x" type="button" data-cx="${p.id}" aria-label="ამოღება">×</button></th>`).join("")}</tr></thead><tbody>
      ${row("ფასი", (p) => `<b>${gel(p.price)}</b>${disc(p) ? ` <small class="muted">−${disc(p)}%</small>` : ""}`)}
      ${row("ტიპი", (p) => esc(p.sub))}
      ${row("მარაგი", (p) => stockBadge(p))}
      ${row("გარანტია", (p) => esc(p.warranty || "—"))}
      ${row("მოკლედ", (p) => esc(p.note || "—"))}
      ${keys.map((k) => row(esc(k), (p) => esc(spec(p, k)))).join("")}
      <tr><th></th>${l.map((p) => `<td>${p.stock_status === "out" ? `<span class="muted">ამოიწურა</span>` : `<button class="primary" type="button" data-cadd="${p.id}" style="width:auto;padding:8px 14px">კალათაში</button>`}</td>`).join("")}</tr>
    </tbody></table></div></section>`;
  $("cmpAll").onclick = () => { clearCmp(); render(); };
  $("app").querySelector(".cmp").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.cx) { toggleCmp(b.dataset.cx); render(); }
    if (b.dataset.cadd) addToCart(b.dataset.cadd);
  };
}
