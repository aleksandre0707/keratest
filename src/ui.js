import { STORE, BANKS, TRANSFER, ORDER_STATUS } from "./config.js";

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const gel = (n) => (Math.round(Number(n) * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }).replace(/,/g, " ") + " ₾";
export const fmtDate = (d) => {
  if (!d) return "";
  const x = new Date(d);
  return String(x.getDate()).padStart(2, "0") + "." + String(x.getMonth() + 1).padStart(2, "0") + "." + x.getFullYear();
};
export const digits = (s) => String(s || "").replace(/\D/g, "");
export const validPhone = (s) => digits(s).length >= 9;

export function toast(t) {
  const el = $("toast");
  el.textContent = t; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2000);
}

// ფაილის ჩამოტვირთვა (ჩვეულებრივ საიტზე — ბმულით; Claude-ის გადახედვაში — მისი ჩამოტვირთვის სერვისით)
export async function saveFile(filename, content, type) {
  if (window.claude && window.claude.use) {
    const dl = await window.claude.use("downloads").catch(() => null);
    if (dl) { try { await dl.save({ filename, data: content }); } catch (e) { if (e && e.code !== "declined") toast("ფაილი ვერ შეინახა"); } return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function copyText(text, okMsg = "დაკოპირდა") {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch { toast("მონიშნე და დააკოპირე ხელით"); }
}

export const ICONS = {
  fridge: '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M6 9.5h12M9 5.5v2M9 12.5v3"/>',
  wash: '<rect x="4" y="2.5" width="16" height="19" rx="2"/><circle cx="12" cy="13.5" r="5"/><path d="M7 6h2M15 6h2"/>',
  cooker: '<rect x="4" y="2.5" width="16" height="19" rx="2"/><path d="M4 8h16"/><rect x="7" y="11" width="10" height="7" rx="1"/><path d="M8 5.2h0M12 5.2h0M16 5.2h0" stroke-linecap="round" stroke-width="2.4"/>',
  dish: '<rect x="4" y="2.5" width="16" height="19" rx="2"/><path d="M4 7h16M8 4.8h3"/><path d="M8 17c1-2 2-3 4-3s3 1 4 3"/>',
  hob: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="8" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/>',
  hood: '<path d="M9 2.5h6v6l5 6H4l5-6z"/><path d="M4 14.5h16v3H4z"/>',
  oven: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 8h18"/><rect x="6" y="11" width="12" height="7" rx="1"/>',
  micro: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><rect x="5" y="8" width="10" height="8" rx="1"/><path d="M18 9v0M18 12v0M18 15v0" stroke-linecap="round" stroke-width="2.2"/>',
  vac: '<circle cx="8" cy="17" r="4"/><path d="M11 14 19 3"/><path d="M17 3h4"/>',
  kettle: '<path d="M6 9h11l-1 11H7z"/><path d="M17 11h1.5a2 2 0 0 1 0 4H17"/><path d="M9 9V6a3 3 0 0 1 6 0"/>',
  heat: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M7 8v6M10 8v6M13 8v6M16 8v6M6 17v3M18 17v3"/>',
  ac: '<rect x="2.5" y="5" width="19" height="8" rx="2"/><path d="M5.5 10h13"/><path d="M8 16c0 2-1 3-1 3M12 16v3M16 16c0 2 1 3 1 3"/>'
};
export const svg = (k, c = "") => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.fridge}</svg>`;

export const LOGO = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="4" width="52" height="56" rx="10" fill="#1D4FD6"/><circle cx="17" cy="13" r="2.4" fill="#fff"/><circle cx="25" cy="13" r="2.4" fill="#F2542D"/><rect x="34" y="11.4" width="16" height="3.2" rx="1.6" fill="#fff" opacity=".55"/><circle cx="32" cy="38" r="15.5" fill="none" stroke="#fff" stroke-width="3.5"/><text x="32" y="45.5" text-anchor="middle" font-family="Noto Sans Georgian, sans-serif" font-weight="800" font-size="22" fill="#fff">კ</text></svg>`;

export const statusPill = (s) => { const [l, c] = ORDER_STATUS[s] || [s, "st-new"]; return `<span class="pill ${c}">${esc(l)}</span>`; };

// გადახდის ღილაკები (ადგილზე გადახდა არ არის)
export function payField(id, selected = TRANSFER) {
  const opt = (val, label, sub) => `<label class="payopt"><input type="radio" name="${id}" value="${esc(val)}"${val === selected ? " checked" : ""}><span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></label>`;
  return `<fieldset class="pay"><legend>გადახდა</legend>
    <div class="payrow">${opt(TRANSFER, "საბანკო გადარიცხვა", "ინვოისით · წინასწარ")}</div>
    <div class="paylab">განვადება</div><div class="payrow">${BANKS.filter((b) => b.inst).map((b) => opt("განვადება — " + b.name, b.name)).join("")}</div>
    <div class="paylab">ნაწილ-ნაწილ</div><div class="payrow">${BANKS.filter((b) => b.split).map((b) => opt("ნაწილ-ნაწილ — " + b.name, b.name)).join("")}</div>
  </fieldset>`;
}
export const payVal = (id) => document.querySelector(`input[name="${id}"]:checked`)?.value || TRANSFER;
export function bankLink(pay) {
  const m = String(pay).match(/^(განვადება|ნაწილ-ნაწილ) — (.+)$/);
  if (!m) return null;
  const b = BANKS.find((x) => x.name === m[2]);
  const url = b && (m[1] === "განვადება" ? b.inst : b.split);
  return url ? { url, kind: m[1], bank: b.name } : null;
}

export const waLink = (text, number = STORE.whatsapp) => (digits(number) ? `https://wa.me/${digits(number)}?text=${encodeURIComponent(text)}` : "");
export const waToCustomer = (phone, text) => { const d = digits(phone); return d.length >= 9 ? `https://wa.me/${d.length === 9 ? "995" + d : d}?text=${encodeURIComponent(text)}` : ""; };
