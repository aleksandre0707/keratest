import { STORE } from "./config.js";
import { esc, gel, fmtDate, saveFile } from "./ui.js";

const req = (v) => v || "[დასამატებელია]";

// order: { number, invoice_no, created_at, customer_name, phone, city, address, company, tax_id, total, items:[{name,qty,price}] }
export function invoiceHTML(o) {
  const due = new Date(new Date(o.created_at).getTime() + 3 * 864e5);
  const rows = (o.items || []).map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.name)}</td><td class="n">${l.qty}</td><td class="n">${gel(l.price)}</td><td class="n">${gel(l.price * l.qty)}</td></tr>`).join("");
  return `<!doctype html><html lang="ka"><head><meta charset="utf-8"><title>ინვოისი ${esc(o.invoice_no)}</title>
<style>body{font-family:"Noto Sans Georgian",Arial,sans-serif;color:#14202b;max-width:760px;margin:32px auto;padding:0 24px;font-size:14px;line-height:1.5}
h1{font-size:28px;margin:0}.top{display:flex;justify-content:space-between;gap:24px;border-bottom:3px solid #1d4fd6;padding-bottom:16px;margin-bottom:20px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:20px}.lab{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#5d6b78}
table{width:100%;border-collapse:collapse}th,td{padding:8px;border-bottom:1px solid #dde3e9;text-align:left}th{font-size:11px;text-transform:uppercase;color:#5d6b78}
.n{text-align:right;white-space:nowrap}.tot td{font-weight:800;font-size:16px;border-bottom:0}.pay{background:#eef1f5;border-radius:8px;padding:14px;margin-top:20px}
.mono{font-family:monospace;font-size:15px}@media print{body{margin:0}}</style></head><body>
<div class="top"><div><h1>ინვოისი</h1><div>№ <b>${esc(o.invoice_no)}</b> · შეკვეთა ${esc(o.number)}</div></div>
<div style="text-align:right"><b>${esc(STORE.company || STORE.name)}</b><br>${STORE.taxId ? "ს/კ " + esc(STORE.taxId) + "<br>" : ""}${STORE.address ? esc(STORE.address) + "<br>" : ""}${esc(STORE.phone)}</div></div>
<div class="grid"><div><div class="lab">მყიდველი</div><b>${esc(o.company || o.customer_name)}</b><br>${o.company ? esc(o.customer_name) + "<br>" : ""}${o.tax_id ? "ს/კ / პ/ნ " + esc(o.tax_id) + "<br>" : ""}${esc(o.phone)}<br>${esc([o.city, o.address].filter(Boolean).join(", "))}</div>
<div><div class="lab">თარიღი</div>${fmtDate(o.created_at)}<div class="lab" style="margin-top:8px">გადახდის ვადა</div>${fmtDate(due)}</div></div>
<table><thead><tr><th>#</th><th>დასახელება</th><th class="n">რაოდ.</th><th class="n">ფასი</th><th class="n">ჯამი</th></tr></thead><tbody>${rows}
${Number(o.discount) ? `<tr><td></td><td colspan="3">ფასდაკლება${o.promo_code ? " (" + esc(o.promo_code) + ")" : ""}</td><td class="n">−${gel(o.discount)}</td></tr>` : ""}
${o.delivery_fee != null ? `<tr><td></td><td colspan="3">მიწოდება</td><td class="n">${Number(o.delivery_fee) ? gel(o.delivery_fee) : "უფასო"}</td></tr>` : ""}
<tr class="tot"><td></td><td colspan="3">სულ გადასახდელი</td><td class="n">${gel(o.total)}</td></tr></tbody></table>
<div class="pay"><div class="lab">გადარიცხვის რეკვიზიტები</div>მიმღები: <b>${esc(STORE.company || STORE.name)}</b><br>ბანკი: ${esc(req(STORE.bank))}<br>IBAN: <span class="mono">${esc(req(STORE.iban))}</span><br>დანიშნულება: ინვოისი № ${esc(o.invoice_no)}</div>
<p style="color:#5d6b78;font-size:12px;margin-top:24px">პროდუქცია გაიგზავნება თანხის ჩარიცხვის შემდეგ. კითხვებისთვის დაგვიკავშირდით${STORE.phone ? ": " + esc(STORE.phone) : "."}</p></body></html>`;
}

export function downloadInvoice(o) {
  return saveFile(`invoice-${o.invoice_no}.html`, invoiceHTML(o), "text/html;charset=utf-8");
}

export function invoiceText(o) {
  return `\n\nინვოისი № ${o.invoice_no}\nმიმღები: ${STORE.company || STORE.name}${STORE.taxId ? ` (ს/კ ${STORE.taxId})` : ""}\nბანკი: ${req(STORE.bank)}\nIBAN: ${req(STORE.iban)}\nთანხა: ${gel(o.total)}\nდანიშნულება: ინვოისი № ${o.invoice_no}`;
}
