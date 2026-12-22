// ============================================================
// დემო რეჟიმი: Supabase-ის იმიტაცია ბრაუზერში (localStorage).
// იმეორებს ბაზის წესებს (RLS) და ფუნქციებს supabase/schema.sql-დან,
// რომ საიტი სრულად გამოიცადოს სერვერის გარეშე.
// ნამდვილ ბილდში (VITE_DEMO-ს გარეშე) ეს ფაილი არ გამოიყენება.
// ============================================================
import { DEMO_PRODUCTS } from "./demo-data.js";

const KEY = "kera-demo-v2", SKEY = "kera-demo-session";
const TRANSFER = "საბანკო გადარიცხვა";
const now = () => new Date().toISOString();
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); }));
const digits = (s) => String(s || "").replace(/\D/g, "");
const tbilisiDate = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
const clone = (x) => JSON.parse(JSON.stringify(x));

// მახასიათებლები მოკლე აღწერიდან (მხოლოდ დემოსთვის)
function specsFrom(p) {
  const out = [];
  for (const raw of String(p.note || "").split("·").map((x) => x.trim()).filter(Boolean)) {
    if (/ბრუნი/.test(raw)) out.push(["ცენტრიფუგა", raw.replace("ბრუნი", "ბრ/წთ")]);
    else if (/^A\+*$/.test(raw)) out.push(["ენერგოკლასი", raw]);
    else if (/კგ/.test(raw)) out.push(["ჩატვირთვა", raw]);
    else if (/გაზი$/.test(raw)) out.push(["ზედაპირი", raw.replace("გაზი", "გაზის სანთურა")]);
    else if (/ელექტრო$/.test(raw)) out.push(["ზედაპირი", raw.replace("ელექტრო", "ელ. სანთურა")]);
    else if (/ღუმელი/.test(raw)) out.push(["ღუმელი", raw.replace(" ღუმელი", "")]);
    else if (/მ²/.test(raw)) out.push(["ფართობი", raw]);
    else if (/თეთრი|შავი|ბეჟი/.test(raw)) out.push(["ფერი", raw]);
    else out.push(["თავისებურება", raw]);
  }
  return out;
}
function seedProducts() {
  return clone(DEMO_PRODUCTS).map((p) => ({ ...p,
    slug: (p.brand + "-" + p.model).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    description: "", specs: specsFrom(p), images: [], warranty: /beko|indesit/i.test(p.brand) ? "2 წელი" : "1 წელი",
    stock_status: [7, 26, 41, 62].includes(p.id) ? "order" : p.id === 10 ? "out" : "in_stock", lead_days: [7, 26, 41, 62].includes(p.id) ? 5 : null,
    supplier_price: p.price,
    ...(p.id === 14 ? { description: "ვიწრო (45 სმ) სარეცხი მანქანა მცირე სივრცისთვის. დემო-აღწერა — ნამდვილ საიტზე ტექსტს შენ ჩაწერ ადმინ-პანელიდან." } : {}) }));
}

function seed() {
  const A = "u-admin", N = "u-nino", d = (days) => new Date(Date.now() - days * 864e5).toISOString();
  return {
    seq: { products: 63, orders: 2, order_items: 3, requests: 1, reviews: 2, order_no: 1002 },
    users: [{ id: A, email: "admin@kera.ge", password: "kera123" }, { id: N, email: "nino@kera.ge", password: "nino123" }],
    profiles: [
      { id: A, full_name: "ოთო (ადმინი)", phone: "555000000", city: "თბილისი", address: "", company: "", tax_id: "", is_admin: true, created_at: d(10) },
      { id: N, full_name: "ნინო (მაგალითი)", phone: "555111222", city: "თბილისი", address: "ვაჟა-ფშაველას 1", company: "", tax_id: "", is_admin: false, created_at: d(9) }],
    products: seedProducts(),
    settings: [{ id: 1, free_delivery_from: 500, fee_tbilisi: 15, fee_regions: 30, telegram_chat_id: null }],
    promo_codes: [{ code: "KERA10", percent: 10, amount: null, min_total: 300, active: true, expires_at: null, max_uses: null, used: 0, created_at: d(4) }],
    reviews: [
      { id: 1, product_id: 14, user_id: N, author: "ნინო", rating: 5, body: "ჩუმია და კარგად რეცხავს. მიწოდება მეორე დღეს მოხდა.", approved: true, created_at: d(3) },
      { id: 2, product_id: 1, user_id: N, author: "ნინო", rating: 4, body: "კარგი საყინულეა ამ ფასად.", approved: false, created_at: d(0.5) }],
    product_costs: [{ product_id: 1, cost: 450, updated_at: d(5) }, { product_id: 12, cost: 560, updated_at: d(5) }],
    orders: [
      { id: 1, number: "K-1001", user_id: N, kind: "order", offer_id: null, status: "delivered", payment: "განვადება — თიბისი", invoice_no: null, customer_name: "ნინო (მაგალითი)", phone: "555111222", email: "nino@kera.ge", city: "თბილისი", address: "ვაჟა-ფშაველას 1", company: "", tax_id: "", note: "", subtotal: 1158, delivery_fee: 0, discount: 0, promo_code: null, seen: true, total: 1158, created_at: d(6), updated_at: d(3) },
      { id: 2, number: "K-1002", user_id: N, kind: "order", offer_id: null, status: "awaiting_payment", payment: TRANSFER, invoice_no: "INV-" + tbilisiDate().slice(2).replace(/-/g, "") + "-1002", customer_name: "ნინო (მაგალითი)", phone: "555111222", email: "nino@kera.ge", city: "თბილისი", address: "ვაჟა-ფშაველას 1", company: "", tax_id: "01001010101", note: "მიტანა საღამოს", subtotal: 699, delivery_fee: 0, discount: 0, promo_code: null, seen: false, total: 699, created_at: d(1), updated_at: d(1) }],
    order_items: [
      { id: 1, order_id: 1, product_id: 1, name: "VOX CF 200 E (მაცივარი)", qty: 2, price: 579 },
      { id: 2, order_id: 2, product_id: 12, name: "Beko WRE 5411 BWW (სარეცხი მანქანა)", qty: 1, price: 699 }],
    order_item_costs: [{ order_item_id: 1, cost: 450 }, { order_item_id: 2, cost: 560 }],
    offers: [],
    requests: [{ id: 1, user_id: N, kind: "find", status: "new", customer_name: "ნინო (მაგალითი)", phone: "555111222", company: "", tax_id: "", city: "თბილისი", note: "ბიუჯეტი 1300 ₾-მდე", items: [{ custom: "LG სარეცხი მანქანა, 8 კგ, თეთრი", qty: 1 }], admin_note: "", seen: false, created_at: d(0.2) }]
  };
}

let db = null, session = null;
const save = () => ls.set(KEY, JSON.stringify(db));
function init() {
  try { db = JSON.parse(ls.get(KEY) || "null"); } catch { db = null; }
  if (!db || !db.products) db = seed();
  save();
  try { session = JSON.parse(ls.get(SKEY) || "null"); } catch { session = null; }
  if (session && !db.users.some((u) => u.id === session.user.id)) session = null;
}

/* ---------------- auth ---------------- */
const listeners = [];
const emit = (ev) => setTimeout(() => listeners.forEach((cb) => cb(ev, session)), 0);
const makeSession = (u) => ({ access_token: "demo", token_type: "bearer", user: { id: u.id, email: u.email, aud: "authenticated" } });
const setSession = (s) => { session = s; s ? ls.set(SKEY, JSON.stringify(s)) : ls.del(SKEY); };
const uid = () => session?.user?.id || null;
const isAdmin = () => !!db.profiles.find((p) => p.id === uid())?.is_admin;
const err = (message) => ({ data: null, error: { message } });

const auth = {
  async getSession() { return { data: { session }, error: null }; },
  onAuthStateChange(cb) { listeners.push(cb); setTimeout(() => cb("INITIAL_SESSION", session), 0); return { data: { subscription: { unsubscribe() { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); } } } }; },
  async signInWithPassword({ email, password }) {
    const u = db.users.find((x) => x.email.toLowerCase() === String(email).toLowerCase() && x.password === password);
    if (!u) return err("Invalid login credentials");
    setSession(makeSession(u)); emit("SIGNED_IN"); return { data: { session, user: session.user }, error: null };
  },
  async signUp({ email, password, options }) {
    if (db.users.some((x) => x.email.toLowerCase() === String(email).toLowerCase())) return err("User already registered");
    if (String(password).length < 6) return err("Password should be at least 6 characters");
    const u = { id: "u-" + uuid().slice(0, 8), email, password };
    db.users.push(u);
    db.profiles.push({ id: u.id, full_name: options?.data?.full_name || "", phone: options?.data?.phone || "", city: "თბილისი", address: "", company: "", tax_id: "", is_admin: false, created_at: now() });
    save(); setSession(makeSession(u)); emit("SIGNED_IN");
    return { data: { session, user: session.user }, error: null };
  },
  async signOut() { setSession(null); emit("SIGNED_OUT"); return { error: null }; },
  async resetPasswordForEmail() { return { data: {}, error: null }; },
  async updateUser({ password }) {
    const u = db.users.find((x) => x.id === uid()); if (!u) return err("Auth session missing");
    if (password) { if (password.length < 6) return err("Password should be at least 6 characters"); u.password = password; save(); }
    return { data: { user: session.user }, error: null };
  }
};

/* ---------------- row level security (as in schema.sql) ---------------- */
const canRead = (t, r) => {
  const a = isAdmin();
  switch (t) {
    case "products": return r.active || a;
    case "product_costs": case "offers": case "order_item_costs": return a;
    case "orders": case "requests": return a || (r.user_id && r.user_id === uid());
    case "profiles": return a || r.id === uid();
    case "settings": return true;
    case "promo_codes": return a;
    case "reviews": return r.approved || r.user_id === uid() || a;
    default: return false;
  }
};
const PROFILE_FIELDS = ["full_name", "phone", "city", "address", "company", "tax_id"];

class Query {
  constructor(t) { this.t = t; this.op = "select"; this.sel = "*"; this.f = []; this.ord = []; this.lim = null; this.mode = "many"; this.ret = false; }
  select(s = "*") { if (this.op === "select") this.sel = s; else this.ret = true; return this; }
  eq(c, v) { this.f.push((r) => String(r[c]) === String(v)); return this; }
  neq(c, v) { this.f.push((r) => String(r[c]) !== String(v)); return this; }
  order(c, o) { this.ord.push([c, !o || o.ascending !== false]); return this; }
  limit(n) { this.lim = n; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  single() { this.mode = "single"; return this; }
  insert(rows) { this.op = "insert"; this.payload = Array.isArray(rows) ? rows : [rows]; return this; }
  update(obj) { this.op = "update"; this.payload = obj; return this; }
  upsert(obj) { this.op = "upsert"; this.payload = Array.isArray(obj) ? obj : [obj]; return this; }
  delete() { this.op = "delete"; return this; }
  then(res, rej) { return new Promise((r) => setTimeout(r, 60)).then(() => this.run()).then(res, rej); }

  embed(r) {
    const o = clone(r);
    if (this.t === "orders" && this.sel.includes("order_items(")) {
      o.order_items = db.order_items.filter((i) => i.order_id === r.id).map((i) => {
        const x = clone(i);
        if (this.sel.includes("order_item_costs(")) x.order_item_costs = isAdmin() ? (db.order_item_costs.find((c) => c.order_item_id === i.id) || null) : null;
        return x;
      });
    }
    return o;
  }
  shape(rows) {
    if (this.mode === "many") return { data: rows, error: null };
    if (rows.length > 1) return err("JSON object requested, multiple (or no) rows returned");
    if (!rows.length) return this.mode === "maybe" ? { data: null, error: null } : err("JSON object requested, multiple (or no) rows returned");
    return { data: rows[0], error: null };
  }
  run() {
    const t = this.t, rows = db[t];
    if (!rows) return err(`relation "${t}" does not exist`);
    const a = isAdmin();
    const match = (r) => canRead(t, r) && this.f.every((fn) => fn(r));

    if (this.op === "select") {
      let out = rows.filter(match);
      for (let i = this.ord.length - 1; i >= 0; i--) {
        const [c, asc] = this.ord[i];
        out = [...out].sort((x, y) => (x[c] < y[c] ? -1 : x[c] > y[c] ? 1 : 0) * (asc ? 1 : -1));
      }
      if (this.lim) out = out.slice(0, this.lim);
      return this.shape(out.map((r) => this.embed(r)));
    }

    if (this.op === "insert") {
      const made = [];
      for (const p of this.payload) {
        let r;
        if (t === "requests") {
          if (p.user_id && p.user_id !== uid()) return err('new row violates row-level security policy for table "requests"');
          r = { id: ++db.seq.requests, status: "new", company: "", tax_id: "", city: "", note: "", items: [], admin_note: "", created_at: now(), ...p };
        } else if (t === "offers" && a) {
          if (db.offers.some((o) => o.id === p.id)) return err("duplicate key value violates unique constraint");
          r = { token: uuid(), customer_name: "", phone: "", type: "", icon: "fridge", note: "", old_price: null, cost: null, qty: 1, status: "active", order_id: null, created_at: now(), ...p };
        } else if (t === "products" && a) {
          r = { id: ++db.seq.products, note: "", old_price: null, image_url: "", icon: "fridge", active: true, sort: 999, slug: "", description: "", specs: [], images: [], warranty: "", stock_status: "in_stock", lead_days: null, supplier_price: null, created_at: now(), ...p };
        } else if (t === "promo_codes" && a) {
          if (rows.some((x) => x.code === p.code)) return err("duplicate key value violates unique constraint");
          r = { percent: null, amount: null, min_total: 0, active: true, expires_at: null, max_uses: null, used: 0, created_at: now(), ...p };
        } else if (t === "reviews") {
          if (!uid() || p.user_id !== uid() || p.approved) return err('new row violates row-level security policy for table "reviews"');
          if (rows.some((x) => x.product_id === Number(p.product_id) && x.user_id === uid())) return err("duplicate key value violates unique constraint");
          if (!(p.rating >= 1 && p.rating <= 5)) return err("violates check constraint");
          r = { id: ++db.seq.reviews, body: "", approved: false, created_at: now(), ...p, product_id: Number(p.product_id) };
        } else return err(`new row violates row-level security policy for table "${t}"`);
        rows.push(r); made.push(r);
      }
      save();
      return this.ret ? this.shape(made.map((r) => this.embed(r))) : { data: null, error: null };
    }

    if (this.op === "upsert") {
      if (t !== "product_costs" || !a) return err(`new row violates row-level security policy for table "${t}"`);
      for (const p of this.payload) {
        const ex = rows.find((r) => r.product_id === Number(p.product_id));
        ex ? Object.assign(ex, p) : rows.push({ ...p, product_id: Number(p.product_id) });
      }
      save(); return { data: null, error: null };
    }

    if (this.op === "update") {
      let patch = { ...this.payload };
      if (t === "profiles") { if (!a) patch = Object.fromEntries(Object.entries(patch).filter(([k]) => PROFILE_FIELDS.includes(k))); if ("is_admin" in this.payload && !a) return err("permission denied for table profiles"); }
      else if (!a) return { data: null, error: null }; // RLS: სხვას ცვლილება არ ეხება
      if (t === "products" && patch.stock_status && !["in_stock", "order", "out"].includes(patch.stock_status)) return err("violates check constraint");
      const hit = rows.filter(match); hit.forEach((r) => Object.assign(r, patch));
      save(); return this.ret ? this.shape(hit.map((r) => this.embed(r))) : { data: null, error: null };
    }

    if (this.op === "delete") {
      if (!a && !(t === "reviews")) return { data: null, error: null };
      db[t] = rows.filter((r) => !(match(r) && (a || r.user_id === uid())));
      save(); return { data: null, error: null };
    }
  }
}

/* ---------------- functions (as in schema.sql) ---------------- */
function nextNumbers(transfer) {
  const n = ++db.seq.order_no;
  return { number: "K-" + n, invoice: transfer ? "INV-" + tbilisiDate().slice(2).replace(/-/g, "") + "-" + n : null };
}
function checkCustomer(c) {
  if (!String(c?.name || "").trim()) throw new Error("სახელი აუცილებელია");
  if (digits(c?.phone).length < 9) throw new Error("ტელეფონი არასწორია");
}
const settings = () => db.settings[0];
function deliveryFee(sub, city) {
  const s = settings(); if (sub >= Number(s.free_delivery_from)) return 0;
  return !String(city || "").trim() || /თბილის|tbilis/i.test(city) ? Number(s.fee_tbilisi) : Number(s.fee_regions);
}
function promoDiscount(code, sub) {
  const c = db.promo_codes.find((x) => x.code === String(code || "").trim().toUpperCase());
  if (!c || !c.active) throw new Error("პრომო-კოდი არ მოქმედებს");
  if (c.expires_at && c.expires_at < tbilisiDate()) throw new Error("პრომო-კოდის ვადა გავიდა");
  if (c.max_uses && c.used >= c.max_uses) throw new Error("პრომო-კოდი ამოიწურა");
  if (sub < Number(c.min_total)) throw new Error(`პრომო-კოდი მოქმედებს ${Number(c.min_total)} ₾-დან`);
  return { c, d: Math.min(sub, c.percent ? Math.round(sub * c.percent) / 100 : Number(c.amount)) };
}
function newOrder(kind, offerId, c, pay, total, extra = {}) {
  const nn = nextNumbers(pay === TRANSFER), t = (k) => String(c?.[k] || "").trim();
  const o = { id: ++db.seq.orders, number: nn.number, user_id: uid(), kind, offer_id: offerId, status: pay === TRANSFER ? "awaiting_payment" : "new",
    payment: pay, invoice_no: nn.invoice, customer_name: t("name"), phone: t("phone"), email: t("email"), city: t("city"), address: t("address"),
    company: t("company"), tax_id: t("tax_id"), note: t("note"), subtotal: total, delivery_fee: 0, discount: 0, promo_code: null, seen: false, ...extra, total, created_at: now(), updated_at: now() };
  db.orders.push(o); return o;
}
const RPC = {
  place_order({ p_items, p_customer, p_payment, p_promo }) {
    checkCustomer(p_customer);
    if (!p_payment) throw new Error("აირჩიე გადახდის ფორმა");
    if (!Array.isArray(p_items) || !p_items.length) throw new Error("კალათა ცარიელია");
    const lines = p_items.map((it) => {
      const p = db.products.find((x) => x.id === Number(it.product_id) && x.active);
      if (!p) throw new Error(`პროდუქტი აღარ არის ხელმისაწვდომი (${it.product_id})`);
      if (p.stock_status === "out") throw new Error(`${p.brand} ${p.model} ამოიწურა`);
      return { p, qty: Math.max(1, Math.min(999, parseInt(it.qty, 10) || 1)) };
    });
    const subtotal = lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    let discount = 0, promo = null;
    if (p_promo) { const r = promoDiscount(p_promo, subtotal); discount = r.d; promo = r.c; }
    const fee = deliveryFee(subtotal - discount, p_customer?.city), total = subtotal - discount + fee;
    const o = newOrder("order", null, p_customer, p_payment, total, { subtotal, discount, delivery_fee: fee, promo_code: promo?.code || null });
    if (promo) promo.used++;
    for (const l of lines) {
      const id = ++db.seq.order_items;
      db.order_items.push({ id, order_id: o.id, product_id: l.p.id, name: `${l.p.brand} ${l.p.model} (${l.p.sub})`, qty: l.qty, price: l.p.price });
      const c = db.product_costs.find((x) => x.product_id === l.p.id);
      if (c) db.order_item_costs.push({ order_item_id: id, cost: c.cost });
    }
    const pr = db.profiles.find((x) => x.id === uid());
    if (pr) { if (!pr.full_name) pr.full_name = o.customer_name; if (!pr.phone) pr.phone = o.phone; if (!pr.address) pr.address = o.address; }
    save();
    return { id: o.id, number: o.number, invoice_no: o.invoice_no, subtotal, discount, delivery_fee: fee, total, created_at: o.created_at };
  },
  check_promo({ p_code, p_subtotal }) {
    try { return { ok: true, discount: promoDiscount(p_code, Number(p_subtotal) || 0).d }; } catch (e) { return { ok: false, error: e.message }; }
  },
  apply_markup({ p_category, p_percent, p_fixed, p_round9 }) {
    if (!isAdmin()) throw new Error("წვდომა არ გაქვს");
    let n = 0;
    for (const p of db.products) {
      if (p.supplier_price == null || (p_category && p.category !== p_category)) continue;
      const v = Number(p.supplier_price) * (1 + (Number(p_percent) || 0) / 100) + (Number(p_fixed) || 0);
      p.price = Math.max(1, p_round9 ? Math.ceil(v / 10) * 10 - 1 : Math.round(v)); n++;
    }
    save(); return n;
  },
  get_offer({ p_token }) {
    const o = db.offers.find((x) => x.token === p_token); if (!o) return null;
    const status = o.status === "active" && o.expires_at < tbilisiDate() ? "expired" : o.status;
    const { id, customer_name, name, type, icon, note, price, old_price, qty, expires_at } = o;
    return { id, customer_name, name, type, icon, note, price, old_price, qty, expires_at, status };
  },
  redeem_offer({ p_token, p_customer, p_payment }) {
    const o = db.offers.find((x) => x.token === p_token);
    if (!o) throw new Error("შეთავაზება ვერ მოიძებნა");
    if (o.status === "used") throw new Error("ამ შეთავაზებით შეკვეთა უკვე გაფორმდა");
    if (o.status === "cancelled") throw new Error("შეთავაზება გაუქმებულია");
    if (o.expires_at < tbilisiDate()) throw new Error("შეთავაზების ვადა გავიდა");
    checkCustomer(p_customer);
    const sub = o.price * o.qty, fee = deliveryFee(sub, p_customer?.city);
    const ord = newOrder("offer", o.id, p_customer, p_payment, sub + fee, { subtotal: sub, delivery_fee: fee });
    const id = ++db.seq.order_items;
    db.order_items.push({ id, order_id: ord.id, product_id: null, name: o.name + (o.type ? ` (${o.type})` : ""), qty: o.qty, price: o.price });
    if (o.cost != null) db.order_item_costs.push({ order_item_id: id, cost: o.cost });
    o.status = "used"; o.order_id = ord.id; save();
    return { id: ord.id, number: ord.number, invoice_no: ord.invoice_no, subtotal: sub, discount: 0, delivery_fee: fee, total: ord.total, created_at: ord.created_at };
  },
  track_order({ p_number, p_phone }) {
    const o = db.orders.find((x) => x.number === String(p_number || "").trim().toUpperCase() && digits(x.phone).slice(-9) === digits(p_phone).slice(-9));
    if (!o) return null;
    const { number, status, payment, invoice_no, subtotal, discount, delivery_fee, promo_code, total, created_at, customer_name, phone, city, address, company, tax_id } = o;
    return { number, status, payment, invoice_no, subtotal, discount, delivery_fee, promo_code, total, created_at, customer_name, phone, city, address, company, tax_id,
      items: db.order_items.filter((i) => i.order_id === o.id).map(({ name, qty, price }) => ({ name, qty, price })) };
  }
};

export function createDemoClient() {
  init();
  return {
    auth,
    from: (t) => new Query(t),
    async rpc(fn, args) {
      await new Promise((r) => setTimeout(r, 120));
      if (!RPC[fn]) return err(`function ${fn} does not exist`);
      try { return { data: RPC[fn](args || {}), error: null }; } catch (e) { return err(e.message); }
    }
  };
}
export function resetDemo() { ls.del(KEY); ls.del(SKEY); }
