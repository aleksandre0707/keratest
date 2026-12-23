import { describe, expect, it } from "vitest";
import {
  monthLabel,
  monthOptions,
  parsePeriod,
  periodRange,
  salesCsv,
  salesSeries,
  salesStats,
  tbilisiDate,
} from "./admin-stats";

const TODAY = "2026-12-23";

const order = (over: Record<string, unknown> = {}) => ({
  number: "K-1",
  status: "paid",
  payment: "საბანკო გადარიცხვა",
  customerName: "ნინო",
  subtotal: 1000,
  discount: 0,
  deliveryFee: 0,
  total: 1000,
  createdAt: "2026-12-10T08:00:00Z",
  items: [{ name: "Beko A", qty: 1, price: 1000, cost: 800 as number | null }],
  ...over,
});

describe("dates", () => {
  it("uses the shop's calendar day, not UTC", () => {
    expect(tbilisiDate("2026-11-30T19:59:59Z")).toBe("2026-11-30");
    expect(tbilisiDate("2026-11-30T20:00:00Z")).toBe("2026-12-01");
  });
  it("names months in Georgian", () => {
    expect(monthLabel("2026-12")).toBe("დეკემბერი 2026");
    expect(monthLabel("2027-01")).toBe("იანვარი 2027");
  });
});

describe("parsePeriod", () => {
  it("defaults to the current month", () => {
    expect(parsePeriod({}, TODAY)).toBe("2026-12");
    expect(parsePeriod({ m: "nonsense" }, TODAY)).toBe("2026-12");
    expect(parsePeriod({ m: "2026-13" }, TODAY)).toBe("2026-12");
    expect(parsePeriod({ m: "2027-01" }, TODAY)).toBe("2026-12");
  });
  it("accepts a past month and all time", () => {
    expect(parsePeriod({ m: "2026-03" }, TODAY)).toBe("2026-03");
    expect(parsePeriod({ m: ["all"] }, TODAY)).toBe("all");
  });
});

describe("periodRange", () => {
  it("covers the month in Tbilisi time, across a year end", () => {
    expect(periodRange("2026-12")).toEqual({
      from: "2026-12-01T00:00:00+04:00",
      to: "2027-01-01T00:00:00+04:00",
    });
    expect(periodRange("all")).toBeNull();
  });
});

describe("monthOptions", () => {
  it("lists every month since the first order, newest first", () => {
    expect(monthOptions("2026-10", TODAY)).toEqual(["2026-12", "2026-11", "2026-10"]);
  });
  it("offers the current month when there are no orders", () => {
    expect(monthOptions(null, TODAY)).toEqual(["2026-12"]);
    expect(monthOptions("2027-05", TODAY)).toEqual(["2026-12"]);
  });
});

describe("salesStats", () => {
  it("is all zeroes without orders", () => {
    const stats = salesStats([]);
    expect(stats).toMatchObject({ orders: 0, revenue: 0, profit: 0, margin: null, lines: 0 });
    expect(stats.byPayment).toEqual([]);
    expect(stats.top).toEqual([]);
  });

  it("adds up revenue, received money, profit and margin", () => {
    const stats = salesStats([
      order(),
      order({
        status: "awaiting_payment",
        payment: "განვადება — თიბისი",
        subtotal: 400,
        deliveryFee: 15,
        total: 415,
        items: [{ name: "Bosch B", qty: 2, price: 200, cost: 150 }],
      }),
      order({
        status: "new",
        payment: "განვადება — კრედო",
        subtotal: 300,
        total: 300,
        items: [{ name: "Tefal C", qty: 1, price: 300, cost: null }],
      }),
    ]);
    expect(stats).toMatchObject({
      orders: 3,
      revenue: 1715,
      delivery: 15,
      paid: 1000,
      awaiting: 715,
      profit: 300, // 200 + 2 × 50; the line without a cost is left out
      margin: 21, // 300 of 1400
      lines: 3,
      linesWithoutCost: 1,
    });
    expect(stats.byPayment).toEqual([
      { name: "საბანკო გადარიცხვა", total: 1000, orders: 1 },
      { name: "განვადება", total: 715, orders: 2 },
    ]);
    expect(stats.top.map((p) => p.name)).toEqual(["Beko A", "Bosch B", "Tefal C"]);
  });

  it("takes a promo discount out of the profit", () => {
    const stats = salesStats([order({ discount: 100, total: 900 })]);
    expect(stats.discount).toBe(100);
    expect(stats.profit).toBe(100); // 1000 − 100 − 800
    expect(stats.margin).toBe(11);
    expect(stats.top[0].revenue).toBe(900);
  });

  it("merges the same product across orders and keeps the best sellers", () => {
    const stats = salesStats(
      [order(), order(), order({ items: [{ name: "X", qty: 1, price: 5, cost: 1 }] })],
      1,
    );
    expect(stats.top).toEqual([{ name: "Beko A", qty: 2, revenue: 2000 }]);
  });
});

describe("salesSeries", () => {
  it("shows each day of the current month up to today, empty ones included", () => {
    const series = salesSeries(
      [order(), order({ createdAt: "2026-12-10T21:00:00Z" })],
      "2026-12",
      TODAY,
    );
    expect(series).toHaveLength(23);
    expect(series[9]).toEqual({ key: "2026-12-10", label: "10", total: 1000, orders: 1 });
    expect(series[10]).toMatchObject({ key: "2026-12-11", total: 1000 });
    expect(series[0].total).toBe(0);
  });
  it("shows whole past months", () => {
    expect(salesSeries([], "2026-02", TODAY)).toHaveLength(28);
    expect(salesSeries([], "2024-02", TODAY)).toHaveLength(29);
  });
  it("goes by month for all time", () => {
    const series = salesSeries(
      [order({ createdAt: "2026-10-05T08:00:00Z" }), order()],
      "all",
      TODAY,
    );
    expect(series.map((p) => [p.key, p.total])).toEqual([
      ["2026-10", 1000],
      ["2026-11", 0],
      ["2026-12", 1000],
    ]);
    expect(series[0].label).toBe("ოქტომბერი 2026");
  });
});

describe("salesCsv", () => {
  it("writes one row per order line", () => {
    const csv = salesCsv([order({ customerName: 'შპს "ტესტი", თბილისი' })]);
    const [head, row, rest] = csv.replace("\ufeff", "").split("\r\n");
    expect(head.startsWith("შეკვეთა,თარიღი,სტატუსი")).toBe(true);
    expect(row).toBe(
      'K-1,2026-12-10,გადახდილი,"შპს ""ტესტი"", თბილისი",Beko A,1,1000,1000,800,200,საბანკო გადარიცხვა,0,0,1000',
    );
    expect(rest).toBe("");
  });
  it("defuses names that a spreadsheet would run as a formula", () => {
    const csv = salesCsv([
      order({ customerName: "=HYPERLINK(1)" }),
      order({ customerName: "+995" }),
    ]);
    expect(csv).toContain(",'=HYPERLINK(1),");
    expect(csv).toContain(",'+995,");
  });
  it("leaves cost and profit empty when the cost is unknown", () => {
    const csv = salesCsv([order({ items: [{ name: "X", qty: 2, price: 50, cost: null }] })]);
    expect(csv).toContain(",X,2,50,100,,,");
  });
});
