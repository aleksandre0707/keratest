// Admin order list and order page logic. Pure functions.

import { ORDER_STATUS } from "./checkout";

export type AdminOrderItem = { name: string; qty: number; price: number; cost: number | null };

export type AdminOrder = {
  id: number;
  number: string;
  status: string;
  kind: string;
  offerId: string | null;
  payment: string;
  invoiceNo: string | null;
  customerName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  company: string;
  taxId: string;
  note: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  promoCode: string | null;
  total: number;
  createdAt: string;
  updatedAt: string;
  seen: boolean;
  /** The language the order was placed in; its e-mails are written in it. */
  lang: string;
  /** True when the order belongs to a customer account. */
  hasAccount: boolean;
  items: AdminOrderItem[];
};

export const ORDER_STATUS_IDS = Object.keys(ORDER_STATUS);

export function isOrderStatus(value: string): boolean {
  return ORDER_STATUS_IDS.includes(value);
}

const CLOSED = new Set(["delivered", "cancelled"]);

export const ORDER_FILTERS: readonly { id: string; label: string }[] = [
  { id: "open", label: "აქტიური" },
  { id: "all", label: "ყველა" },
  ...ORDER_STATUS_IDS.map((id) => ({ id, label: ORDER_STATUS[id].label })),
];

export type OrderQuery = { status: string; q: string };

type RawParams = Record<string, string | string[] | undefined>;

export function parseOrderQuery(params: RawParams): OrderQuery {
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? "";
  const status = first(params.status);
  return {
    status: ORDER_FILTERS.some((filter) => filter.id === status) ? status : "open",
    q: first(params.q).trim().slice(0, 80),
  };
}

export function orderListHref(query: Partial<OrderQuery>): string {
  const params = new URLSearchParams();
  if (query.status && query.status !== "open") params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  const text = params.toString();
  return text ? `/admin/orders?${text}` : "/admin/orders";
}

const digits = (text: string) => text.replace(/\D/g, "");

/** Filter by status group and a free-text search over number, customer and invoice. */
export function filterOrders<T extends AdminOrder>(orders: readonly T[], query: OrderQuery): T[] {
  const needle = query.q.toLowerCase();
  const needleDigits = digits(query.q);
  return orders.filter((order) => {
    const statusOk =
      query.status === "all" ||
      (query.status === "open" ? !CLOSED.has(order.status) : order.status === query.status);
    if (!statusOk) return false;
    if (!needle) return true;
    const haystack =
      `${order.number} ${order.customerName} ${order.company} ${order.invoiceNo ?? ""} ${order.email}`.toLowerCase();
    return (
      haystack.includes(needle) ||
      // "598 07 96 96" finds "+995598079696".
      (needleDigits.length >= 3 && digits(order.phone).includes(needleDigits))
    );
  });
}

export type OrderKpis = {
  fresh: number;
  awaitingPayment: number;
  awaitingPaymentSum: number;
  toDeliver: number;
  total: number;
};

export function orderKpis(orders: readonly AdminOrder[]): OrderKpis {
  const kpis: OrderKpis = {
    fresh: 0,
    awaitingPayment: 0,
    awaitingPaymentSum: 0,
    toDeliver: 0,
    total: orders.length,
  };
  for (const order of orders) {
    if (order.status === "new") kpis.fresh += 1;
    if (order.status === "awaiting_payment") {
      kpis.awaitingPayment += 1;
      kpis.awaitingPaymentSum += order.total;
    }
    if (order.status === "paid" || order.status === "shipped") kpis.toDeliver += 1;
  }
  return kpis;
}

/**
 * What the shop earns on an order: products minus discount minus their cost
 * at the time of sale. Null when the cost of any item is unknown, so a
 * partial figure is never shown as the profit.
 */
export function orderProfit(
  order: Pick<AdminOrder, "items" | "subtotal" | "discount">,
): number | null {
  let cost = 0;
  for (const item of order.items) {
    if (item.cost === null) return null;
    cost += item.cost * item.qty;
  }
  if (order.items.length === 0) return null;
  return Math.round((order.subtotal - order.discount - cost) * 100) / 100;
}

/** wa.me link to the customer, or null when the number is not a Georgian mobile. */
export function customerWhatsappUrl(phone: string, text: string): string | null {
  let number = digits(phone);
  if (number.length === 9 && number.startsWith("5")) number = `995${number}`;
  if (!/^9955\d{8}$/.test(number)) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function statusMessage(
  order: Pick<AdminOrder, "number" | "customerName" | "status">,
): string {
  const label = ORDER_STATUS[order.status]?.label ?? order.status;
  return `გამარჯობა, ${order.customerName}! შეკვეთა ${order.number}: ${label.toLowerCase()}.`;
}
