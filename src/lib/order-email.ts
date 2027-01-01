// The e-mails a customer gets about an order: one when it is placed, one each
// time its status changes. Pure functions that build the subject and body;
// sending is in mailer.ts.

import { orderStatus, paymentLabel, TRANSFER } from "./checkout";
import { formatGel } from "./format";
import { dictFor, type Dict } from "./i18n/dict";
import { fmt } from "./i18n/format";
import { DEFAULT_LOCALE, isLocale, localePath, type Locale } from "./i18n/locale";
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

type Words = Dict["mail"];

/** What the customer should know or do at each status. */
function statusNote(status: string, m: Words): string | undefined {
  const notes: Record<string, string> = {
    new: m.noteNew,
    awaiting_payment: m.noteAwaitingPayment,
    paid: m.notePaid,
    shipped: m.noteShipped,
    delivered: m.noteDelivered,
    cancelled: m.noteCancelled,
  };
  return notes[status];
}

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

/** The language stored with an order; anything unexpected reads as Georgian. */
export const mailLocale = (value: unknown): Locale => (isLocale(value) ? value : DEFAULT_LOCALE);

type Row = [label: string, value: string];

function facts(order: EmailOrder, m: Words, locale: Locale): Row[] {
  return [
    [m.order, order.number],
    [m.status, orderStatus(order.status, locale).label],
    [m.payment, paymentLabel(order.payment, locale)],
    ...(order.invoiceNo ? [[m.invoice, `№ ${order.invoiceNo}`] as Row] : []),
  ];
}

function totals(order: EmailOrder, m: Words): Row[] {
  return [
    ...(order.discount > 0 ? [[m.discount, `−${formatGel(order.discount)}`] as Row] : []),
    [m.delivery, order.deliveryFee > 0 ? formatGel(order.deliveryFee) : m.free],
    [m.total, formatGel(order.total)],
  ];
}

function layout(
  title: string,
  order: EmailOrder,
  options: { note: string; withItems: boolean; siteUrl: string; locale: Locale },
): Email {
  const { locale } = options;
  const dict = dictFor(locale);
  const m = dict.mail;
  const store = `${dict.store.name} — ${dict.store.tagline}`;
  const site = options.siteUrl.replace(/\/+$/, "");
  const track = `${site}${localePath(locale, "/track")}`;
  const greeting = fmt(m.greeting, { name: order.customerName });
  const lines = options.withItems ? order.items : [];
  const transfer =
    order.payment === TRANSFER && order.status === "awaiting_payment" && order.invoiceNo;
  const where = transfer ? m.seeOrderInvoice : m.seeOrder;
  const how = fmt(m.how, { number: order.number });

  const text = [
    title,
    "",
    greeting,
    options.note,
    "",
    ...facts(order, m, locale).map(([label, value]) => `${label}: ${value}`),
    ...(lines.length ? [""] : []),
    ...lines.map(
      (item) =>
        `• ${item.name} — ${item.qty} × ${formatGel(item.price)} = ${formatGel(item.price * item.qty)}`,
    ),
    "",
    ...totals(order, m).map(([label, value]) => `${label}: ${value}`),
    "",
    `${where} ${track} ${how}`,
    "",
    store,
    `${STORE.phone} · ${STORE.email}`,
  ].join("\n");

  const cell = "padding:6px 0;border-bottom:1px solid #e3e7ee";
  const row = ([label, value]: Row, strong = false) =>
    `<tr><td style="${cell};color:#5a6472">${escapeHtml(label)}</td>` +
    `<td style="${cell};text-align:right;font-weight:${strong ? 800 : 600}">${escapeHtml(value)}</td></tr>`;
  const table = (rows: string) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;font-size:14px">${rows}</table>`;
  const totalRows = totals(order, m);

  const html = `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px 16px;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif;color:#141a24;line-height:1.5">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 24px">
<p style="margin:0 0 16px;font-size:13px;font-weight:700;letter-spacing:.08em;color:#1d4fd6">${escapeHtml(dict.store.name.toUpperCase())} · KERA.GE</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25">${escapeHtml(title)}</h1>
<p style="margin:0 0 8px">${escapeHtml(greeting)}</p>
<p style="margin:0">${escapeHtml(options.note)}</p>
${table(
  facts(order, m, locale)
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
<p style="margin:0 0 20px"><a href="${escapeHtml(track)}" style="display:inline-block;background:#1d4fd6;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">${escapeHtml(m.view)}</a></p>
<p style="margin:0;font-size:13px;color:#5a6472">${escapeHtml(`${where} ${m.link} ${how}`)}</p>
<p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #e3e7ee;font-size:13px;color:#5a6472">${escapeHtml(store)}<br>${escapeHtml(STORE.phone)} · ${escapeHtml(STORE.email)}</p>
</div></body></html>`;

  return { subject: title, html, text };
}

/** Sent once, right after the order is placed. */
export function orderPlacedEmail(
  order: EmailOrder,
  siteUrl: string,
  locale: Locale = DEFAULT_LOCALE,
): Email {
  const m = dictFor(locale).mail;
  return layout(fmt(m.placedSubject, { number: order.number }), order, {
    note: statusNote(order.status, m) ?? m.noteNew,
    withItems: true,
    siteUrl,
    locale,
  });
}

/** Sent when the shop moves the order to another status. */
export function orderStatusEmail(
  order: EmailOrder,
  siteUrl: string,
  locale: Locale = DEFAULT_LOCALE,
): Email {
  const m = dictFor(locale).mail;
  const status = orderStatus(order.status, locale).label.toLowerCase();
  return layout(fmt(m.statusSubject, { number: order.number, status }), order, {
    note: statusNote(order.status, m) ?? "",
    withItems: false,
    siteUrl,
    locale,
  });
}
