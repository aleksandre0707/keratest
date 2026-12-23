// The printable invoice for a bank-transfer order. Pure functions: every
// amount comes from the stored order, nothing is recalculated here.

/** Days the buyer has to pay, counted from the order date. */
export const INVOICE_DUE_DAYS = 3;

export type InvoiceOrder = {
  number: string;
  status: string;
  invoiceNo: string | null;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  promoCode: string | null;
  total: number;
  createdAt: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  company: string;
  taxId: string;
  items: readonly { name: string; qty: number; price: number }[];
};

export type Seller = {
  name: string;
  company: string;
  taxId: string;
  address: string;
  bank: string;
  iban: string;
  phone: string;
  email: string;
};

export type InvoiceState = "due" | "paid" | "cancelled";

export type Invoice = {
  invoiceNo: string;
  orderNumber: string;
  state: InvoiceState;
  issued: string;
  /** Empty once the invoice is paid or cancelled. */
  due: string;
  seller: { name: string; lines: string[] };
  buyer: { name: string; lines: string[] };
  lines: { name: string; qty: number; price: number; sum: number }[];
  subtotal: number;
  discount: number;
  promoCode: string | null;
  deliveryFee: number;
  total: number;
  /** Where to send the money; null while the seller's bank details are not filled in. */
  transfer: { recipient: string; bank: string; iban: string } | null;
  purpose: string;
};

const day = new Intl.DateTimeFormat("ka-GE", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Tbilisi",
});

function formatDay(date: Date): string {
  return Number.isNaN(date.getTime()) ? "" : day.format(date);
}

export function invoiceState(status: string): InvoiceState {
  if (status === "cancelled") return "cancelled";
  return status === "paid" || status === "shipped" || status === "delivered" ? "paid" : "due";
}

/** The invoice of an order, or null when the order has none (not a bank transfer). */
export function buildInvoice(order: InvoiceOrder, seller: Seller): Invoice | null {
  if (!order.invoiceNo) return null;
  const state = invoiceState(order.status);
  const created = new Date(order.createdAt);
  const place = [order.city, order.address].filter(Boolean).join(", ");

  return {
    invoiceNo: order.invoiceNo,
    orderNumber: order.number,
    state,
    issued: formatDay(created),
    due:
      state === "due" ? formatDay(new Date(created.getTime() + INVOICE_DUE_DAYS * 86_400_000)) : "",
    seller: {
      name: seller.company || seller.name,
      lines: [
        seller.taxId && `ს/კ ${seller.taxId}`,
        seller.address,
        seller.phone,
        seller.email,
      ].filter(Boolean),
    },
    buyer: {
      name: order.company || order.customerName,
      lines: [
        order.company && order.customerName,
        order.taxId && `ს/კ / პ/ნ ${order.taxId}`,
        order.phone,
        place,
      ].filter(Boolean),
    },
    // Only what the buyer was charged: never the cost an admin order carries.
    lines: order.items.map((item) => ({
      name: item.name,
      qty: item.qty,
      price: item.price,
      sum: item.price * item.qty,
    })),
    subtotal: order.subtotal,
    discount: order.discount,
    promoCode: order.promoCode,
    deliveryFee: order.deliveryFee,
    total: order.total,
    transfer:
      seller.company && seller.bank && seller.iban
        ? { recipient: seller.company, bank: seller.bank, iban: formatIban(seller.iban) }
        : null,
    purpose: `ინვოისი № ${order.invoiceNo}`,
  };
}

/** Groups an IBAN in fours so it can be read and typed without slips. */
export function formatIban(iban: string): string {
  return iban.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}
