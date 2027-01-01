import { describe, expect, it } from "vitest";
import {
  customerWhatsappUrl,
  filterOrders,
  isOrderStatus,
  orderKpis,
  orderListHref,
  orderProfit,
  parseOrderQuery,
  type AdminOrder,
} from "./admin-orders";

const order = (over: Partial<AdminOrder>): AdminOrder => ({
  id: 1,
  number: "K-1001",
  status: "new",
  kind: "order",
  offerId: null,
  payment: "საბანკო გადარიცხვა",
  invoiceNo: null,
  customerName: "ნინო ბერიძე",
  phone: "+995 598 07 96 96",
  email: "",
  city: "თბილისი",
  address: "",
  company: "",
  taxId: "",
  note: "",
  subtotal: 1000,
  discount: 0,
  deliveryFee: 0,
  promoCode: null,
  total: 1000,
  createdAt: "2026-12-23T10:00:00Z",
  updatedAt: "2026-12-23T10:00:00Z",
  seen: false,
  lang: "ka",
  hasAccount: false,
  items: [],
  ...over,
});

const orders = [
  order({ id: 1, number: "K-1001", status: "new" }),
  order({ id: 2, number: "K-1002", status: "awaiting_payment", total: 700, invoiceNo: "INV-7" }),
  order({ id: 3, number: "K-1003", status: "paid", customerName: "გიორგი", phone: "555111222" }),
  order({ id: 4, number: "K-1004", status: "delivered", company: "შპს ალფა" }),
  order({ id: 5, number: "K-1005", status: "cancelled" }),
  order({ id: 6, number: "K-1006", status: "awaiting_payment", total: 300 }),
];
const numbers = (list: AdminOrder[]) => list.map((o) => o.number);

describe("parseOrderQuery", () => {
  it("defaults to open orders and ignores unknown filters", () => {
    expect(parseOrderQuery({})).toEqual({ status: "open", q: "" });
    expect(parseOrderQuery({ status: "nonsense", q: ["  ნინო ", "x"] })).toEqual({
      status: "open",
      q: "ნინო",
    });
    expect(parseOrderQuery({ status: "paid" }).status).toBe("paid");
  });

  it("round-trips through the list address", () => {
    expect(orderListHref({ status: "open", q: "" })).toBe("/admin/orders");
    expect(orderListHref({ status: "all", q: "K-1" })).toBe("/admin/orders?status=all&q=K-1");
  });
});

describe("filterOrders", () => {
  it("open means everything not delivered or cancelled", () => {
    expect(numbers(filterOrders(orders, { status: "open", q: "" }))).toEqual([
      "K-1001",
      "K-1002",
      "K-1003",
      "K-1006",
    ]);
    expect(filterOrders(orders, { status: "all", q: "" })).toHaveLength(6);
    expect(numbers(filterOrders(orders, { status: "cancelled", q: "" }))).toEqual(["K-1005"]);
  });

  it("searches number, name, company, invoice and phone", () => {
    const find = (q: string) => numbers(filterOrders(orders, { status: "all", q }));
    expect(find("k-1003")).toEqual(["K-1003"]);
    expect(find("გიორგი")).toEqual(["K-1003"]);
    expect(find("ალფა")).toEqual(["K-1004"]);
    expect(find("inv-7")).toEqual(["K-1002"]);
    expect(find("555 111")).toEqual(["K-1003"]);
    expect(find("არარსებული")).toEqual([]);
  });
});

describe("orderKpis", () => {
  it("counts what needs attention", () => {
    expect(orderKpis(orders)).toEqual({
      fresh: 1,
      awaitingPayment: 2,
      awaitingPaymentSum: 1000,
      toDeliver: 1,
      total: 6,
    });
  });
});

describe("orderProfit", () => {
  const items = [
    { name: "a", qty: 2, price: 400, cost: 300 },
    { name: "b", qty: 1, price: 200, cost: 150 },
  ];

  it("is products minus discount minus cost", () => {
    expect(orderProfit({ items, subtotal: 1000, discount: 50 })).toBe(200);
  });

  it("is unknown when any cost is missing", () => {
    expect(
      orderProfit({
        items: [...items, { name: "c", qty: 1, price: 1, cost: null }],
        subtotal: 1001,
        discount: 0,
      }),
    ).toBeNull();
    expect(orderProfit({ items: [], subtotal: 0, discount: 0 })).toBeNull();
  });
});

describe("helpers", () => {
  it("builds a WhatsApp link only for Georgian mobiles", () => {
    expect(customerWhatsappUrl("598 07 96 96", "გ")).toBe(
      `https://wa.me/995598079696?text=${encodeURIComponent("გ")}`,
    );
    expect(customerWhatsappUrl("+995 598 07 96 96", "x")).toContain("wa.me/995598079696");
    expect(customerWhatsappUrl("032 2 12 34 56", "x")).toBeNull();
    expect(customerWhatsappUrl("", "x")).toBeNull();
  });

  it("knows the order statuses", () => {
    expect(isOrderStatus("shipped")).toBe(true);
    expect(isOrderStatus("refunded")).toBe(false);
  });
});
