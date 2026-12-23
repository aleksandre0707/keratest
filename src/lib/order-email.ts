// The e-mails a customer gets about an order: one when it is placed, one each
// time its status changes. Pure functions that build the subject and body;
// sending is in mailer.ts.

import { ORDER_STATUS, TRANSFER } from "./checkout";
import { formatGel } from "./format";
import { STORE } from "./store";

export type Email = { subject: string; html: string; text: string };

export type EmailOrder = {
  number: string;
  status: string;
  payment: string;
  invoiceNo: string | null;
  customerName: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  items: readonly { name: string; qty: number; price: number }[];
};

/** What the customer should know or do at each status. */
const STATUS_NOTE: Record<string, string> = {
  new: "შეკვეთა მივიღეთ. ოპერატორი დაგიკავშირდებათ დეტალების დასაზუსტებლად.",
  awaiting_payment:
    "ჩარიცხეთ თანხა ინვოისის მიხედვით და დანიშნულებაში მიუთითეთ ინვოისის ნომერი. შეკვეთა გაიგზავნება თანხის ჩარიცხვის შემდეგ.",
  paid: "თანხა მივიღეთ. შეკვეთას ვამზადებთ გასაგზავნად.",
  shipped: "შეკვეთა გზაშია. მიტანამდე კურიერი დაგიკავშირდებათ.",
  delivered: "შეკვეთა მიტანილია. გმადლობთ, რომ ჩვენთან იყიდეთ!",
  cancelled: "შეკვეთა გაუქმდა. თუ ეს შეცდომაა, დაგვიკავშირდით.",
};

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** A plain address check for the "to" field: one address, no line breaks. */
export function isMailable(email: string): boolean {
  return email.length <= 254 && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email);
}

const statusLabel = (status: string) => ORDER_STATUS[status]?.label ?? status;

type Row = [label: string, value: string];

function facts(order: EmailOrder): Row[] {
  return [
    ["შეკვეთა", order.number],
    ["სტატუსი", statusLabel(order.status)],
    ["გადახდა", order.payment],
    ...(order.invoiceNo ? [["ინვოისი", `№ ${order.invoiceNo}`] as Row] : []),
  ];
}

function totals(order: EmailOrder): Row[] {
  return [
    ...(order.discount > 0 ? [["ფასდაკლება", `−${formatGel(order.discount)}`] as Row] : []),
    ["მიწოდება", order.deliveryFee > 0 ? formatGel(order.deliveryFee) : "უფასო"],
    ["სულ", formatGel(order.total)],
  ];
}

function layout(
  title: string,
  order: EmailOrder,
  options: { note: string; withItems: boolean; siteUrl: string },
): Email {
  const site = options.siteUrl.replace(/\/+$/, "");
  const track = `${site}/track`;
  const greeting = `გამარჯობა, ${order.customerName}!`;
  const lines = options.withItems ? order.items : [];
  const transfer =
    order.payment === TRANSFER && order.status === "awaiting_payment" && order.invoiceNo;
  const where = `შეკვეთის სანახავად${transfer ? " და ინვოისის დასაბეჭდად" : ""} გახსენით`;
  const how = `და ჩაწერეთ ნომერი ${order.number} და ტელეფონი, რომლითაც შეკვეთა გააფორმეთ.`;

  const text = [
    title,
    "",
    greeting,
    options.note,
    "",
    ...facts(order).map(([label, value]) => `${label}: ${value}`),
    ...(lines.length ? [""] : []),
    ...lines.map(
      (item) =>
        `• ${item.name} — ${item.qty} × ${formatGel(item.price)} = ${formatGel(item.price * item.qty)}`,
    ),
    "",
    ...totals(order).map(([label, value]) => `${label}: ${value}`),
    "",
    `${where} ${track} ${how}`,
    "",
    `${STORE.name} — ${STORE.tagline}`,
    `${STORE.phone} · ${STORE.email}`,
  ].join("\n");

  const cell = "padding:6px 0;border-bottom:1px solid #e3e7ee";
  const row = ([label, value]: Row, strong = false) =>
    `<tr><td style="${cell};color:#5a6472">${escapeHtml(label)}</td>` +
    `<td style="${cell};text-align:right;font-weight:${strong ? 800 : 600}">${escapeHtml(value)}</td></tr>`;
  const table = (rows: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;font-size:14px">${rows}</table>`;
  const totalRows = totals(order);

  const html = `<!doctype html>
<html lang="ka"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px 16px;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif;color:#141a24;line-height:1.5">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 24px">
<p style="margin:0 0 16px;font-size:13px;font-weight:700;letter-spacing:.08em;color:#1d4fd6">${escapeHtml(STORE.name.toUpperCase())} · KERA.GE</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25">${escapeHtml(title)}</h1>
<p style="margin:0 0 8px">${escapeHtml(greeting)}</p>
<p style="margin:0">${escapeHtml(options.note)}</p>
${table(
  facts(order)
    .map((fact) => row(fact))
    .join(""),
)}
${
  lines.length
    ? table(
        lines
          .map((item) =>
            row([
              `${item.name} · ${item.qty} × ${formatGel(item.price)}`,
              formatGel(item.price * item.qty),
            ]),
          )
          .join(""),
      )
    : ""
}
${table(totalRows.map((total, index) => row(total, index === totalRows.length - 1)).join(""))}
<p style="margin:0 0 20px"><a href="${escapeHtml(track)}" style="display:inline-block;background:#1d4fd6;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">შეკვეთის ნახვა</a></p>
<p style="margin:0;font-size:13px;color:#5a6472">${escapeHtml(`${where} ბმული ${how}`)}</p>
<p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #e3e7ee;font-size:13px;color:#5a6472">${escapeHtml(`${STORE.name} — ${STORE.tagline}`)}<br>${escapeHtml(STORE.phone)} · ${escapeHtml(STORE.email)}</p>
</div></body></html>`;

  return { subject: title, html, text };
}

/** Sent once, right after the order is placed. */
export function orderPlacedEmail(order: EmailOrder, siteUrl: string): Email {
  return layout(`შეკვეთა ${order.number} მიღებულია`, order, {
    note: STATUS_NOTE[order.status] ?? STATUS_NOTE.new,
    withItems: true,
    siteUrl,
  });
}

/** Sent when the shop moves the order to another status. */
export function orderStatusEmail(order: EmailOrder, siteUrl: string): Email {
  return layout(`შეკვეთა ${order.number}: ${statusLabel(order.status).toLowerCase()}`, order, {
    note: STATUS_NOTE[order.status] ?? "",
    withItems: false,
    siteUrl,
  });
}
