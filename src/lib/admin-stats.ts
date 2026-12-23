// Sales statistics for the admin panel. Pure functions over the orders of a period.
import { csvCell } from "./admin-import";
import type { AdminOrder } from "./admin-orders";
import { ORDER_STATUS } from "./checkout";

/** "all" or a month, "2026-12". Months are the shop's own (Tbilisi time). */
export type Period = string;

const MONTHS = [
  "იანვარი",
  "თებერვალი",
  "მარტი",
  "აპრილი",
  "მაისი",
  "ივნისი",
  "ივლისი",
  "აგვისტო",
  "სექტემბერი",
  "ოქტომბერი",
  "ნოემბერი",
  "დეკემბერი",
];

// Georgia keeps UTC+4 all year.
const TBILISI_OFFSET_MS = 4 * 60 * 60 * 1000;

/** The shop's calendar date of a moment, "2026-12-23". */
export function tbilisiDate(iso: string): string {
  return new Date(new Date(iso).getTime() + TBILISI_OFFSET_MS).toISOString().slice(0, 10);
}

const isMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

export function monthLabel(month: string): string {
  return `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
}

export const periodLabel = (period: Period) =>
  period === "all" ? "ყველა პერიოდი" : monthLabel(period);

type RawParams = Record<string, string | string[] | undefined>;

/** The period asked for in the address; the current month unless it names a past one. */
export function parsePeriod(params: RawParams, today: string): Period {
  const raw = params.m;
  const value = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const current = today.slice(0, 7);
  if (value === "all") return "all";
  return isMonth(value) && value <= current && value >= "2020-01" ? value : current;
}

const nextMonth = (month: string) => {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index, 1)).toISOString().slice(0, 7);
};

/** Start (inclusive) and end (exclusive) of a month as moments, or null for all time. */
export function periodRange(period: Period): { from: string; to: string } | null {
  if (period === "all") return null;
  return { from: `${period}-01T00:00:00+04:00`, to: `${nextMonth(period)}-01T00:00:00+04:00` };
}

/** Every month from the first order to now, newest first. */
export function monthOptions(firstMonth: string | null, today: string): string[] {
  const current = today.slice(0, 7);
  const months = [];
  let month = firstMonth && isMonth(firstMonth) && firstMonth <= current ? firstMonth : current;
  // Bounded, in case a stray order carries an ancient date.
  for (let guard = 0; guard < 240 && month <= current; guard += 1) {
    months.push(month);
    month = nextMonth(month);
  }
  return months.reverse();
}

type StatOrder = Pick<
  AdminOrder,
  "status" | "payment" | "subtotal" | "discount" | "deliveryFee" | "total" | "createdAt" | "items"
>;

export type SalesStats = {
  orders: number;
  revenue: number;
  delivery: number;
  discount: number;
  /** Money already received: orders that are paid, on their way or delivered. */
  paid: number;
  awaiting: number;
  /** Earned on the lines whose cost was known when they were sold, after discounts. */
  profit: number;
  /** Percent of what those lines sold for; null when no line has a cost. */
  margin: number | null;
  lines: number;
  linesWithoutCost: number;
  byPayment: { name: string; total: number; orders: number }[];
  top: { name: string; qty: number; revenue: number }[];
};

const PAID = new Set(["paid", "shipped", "delivered"]);
const cents = (value: number) => Math.round(value * 100) / 100;

/** `orders` must not include cancelled ones. */
export function salesStats(orders: readonly StatOrder[], topCount = 10): SalesStats {
  let revenue = 0;
  let delivery = 0;
  let discount = 0;
  let paid = 0;
  let profit = 0;
  let costedRevenue = 0;
  let lines = 0;
  let linesWithoutCost = 0;
  const payments = new Map<string, { total: number; orders: number }>();
  const products = new Map<string, { qty: number; revenue: number }>();

  for (const order of orders) {
    revenue += order.total;
    delivery += order.deliveryFee;
    discount += order.discount;
    if (PAID.has(order.status)) paid += order.total;

    // "განვადება — თიბისი" and "განვადება — კრედო" are one way of paying.
    const payment = order.payment.split(" — ")[0] || "—";
    const bucket = payments.get(payment) ?? { total: 0, orders: 0 };
    bucket.total += order.total;
    bucket.orders += 1;
    payments.set(payment, bucket);

    // A promo discount is spread over the order's lines by their share of it.
    const kept =
      order.subtotal > 0 ? 1 - Math.min(order.discount, order.subtotal) / order.subtotal : 1;
    for (const item of order.items) {
      lines += 1;
      const sold = item.price * item.qty * kept;
      const product = products.get(item.name) ?? { qty: 0, revenue: 0 };
      product.qty += item.qty;
      product.revenue += sold;
      products.set(item.name, product);
      if (item.cost === null) linesWithoutCost += 1;
      else {
        profit += sold - item.cost * item.qty;
        costedRevenue += sold;
      }
    }
  }

  return {
    orders: orders.length,
    revenue: cents(revenue),
    delivery: cents(delivery),
    discount: cents(discount),
    paid: cents(paid),
    awaiting: cents(revenue - paid),
    profit: cents(profit),
    margin: costedRevenue > 0 ? Math.round((profit / costedRevenue) * 100) : null,
    lines,
    linesWithoutCost,
    byPayment: [...payments]
      .map(([name, bucket]) => ({ name, total: cents(bucket.total), orders: bucket.orders }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
    top: [...products]
      .map(([name, product]) => ({ name, qty: product.qty, revenue: cents(product.revenue) }))
      .sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name))
      .slice(0, topCount),
  };
}

export type SeriesPoint = { key: string; label: string; total: number; orders: number };

/**
 * Revenue over the period: by day within a month (up to today in the current
 * one), by month for all time. Empty days are kept so gaps are visible.
 */
export function salesSeries(
  orders: readonly Pick<AdminOrder, "createdAt" | "total">[],
  period: Period,
  today: string,
): SeriesPoint[] {
  const byMonth = period === "all";
  const keyOf = (order: { createdAt: string }) =>
    tbilisiDate(order.createdAt).slice(0, byMonth ? 7 : 10);

  let keys: string[];
  if (byMonth) {
    const first = orders.reduce<string | null>((min, order) => {
      const key = keyOf(order);
      return min === null || key < min ? key : min;
    }, null);
    keys = monthOptions(first, today).reverse();
  } else {
    const last = period === today.slice(0, 7) ? Number(today.slice(8)) : daysIn(period);
    keys = Array.from({ length: last }, (_, i) => `${period}-${String(i + 1).padStart(2, "0")}`);
  }

  const points = new Map(
    keys.map((key) => [
      key,
      { key, label: byMonth ? monthLabel(key) : String(Number(key.slice(8))), total: 0, orders: 0 },
    ]),
  );
  for (const order of orders) {
    const point = points.get(keyOf(order));
    if (!point) continue;
    point.total = cents(point.total + order.total);
    point.orders += 1;
  }
  return [...points.values()];
}

function daysIn(month: string): number {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index, 0)).getUTCDate();
}

/**
 * Customers type their own names, and a spreadsheet would run a cell that
 * starts like a formula. A leading apostrophe makes it plain text.
 */
export const csvText = (value: string) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

export const SALES_CSV_COLUMNS = [
  "შეკვეთა",
  "თარიღი",
  "სტატუსი",
  "მყიდველი",
  "პროდუქტი",
  "რაოდენობა",
  "ფასი",
  "ჯამი",
  "თვითღირებულება",
  "მოგება",
  "გადახდა",
  "შეკვეთის ფასდაკლება",
  "მიწოდება",
  "შეკვეთის ჯამი",
];

/**
 * One row per order line, for a spreadsheet. Order-level amounts repeat on
 * each of the order's lines; the line profit is before any promo discount.
 */
export function salesCsv(
  orders: readonly Pick<
    AdminOrder,
    | "number"
    | "createdAt"
    | "status"
    | "customerName"
    | "payment"
    | "discount"
    | "deliveryFee"
    | "total"
    | "items"
  >[],
): string {
  const rows = orders.flatMap((order) =>
    order.items.map((item) => [
      csvText(order.number),
      tbilisiDate(order.createdAt),
      ORDER_STATUS[order.status]?.label ?? order.status,
      csvText(order.customerName),
      csvText(item.name),
      item.qty,
      item.price,
      cents(item.price * item.qty),
      item.cost,
      item.cost === null ? null : cents((item.price - item.cost) * item.qty),
      csvText(order.payment),
      order.discount,
      order.deliveryFee,
      order.total,
    ]),
  );
  const lines = [SALES_CSV_COLUMNS, ...rows].map((row) => row.map(csvCell).join(","));
  // The byte order mark makes Excel read Georgian text correctly.
  return `\ufeff${lines.join("\r\n")}\r\n`;
}
