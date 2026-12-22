import { describe, expect, it } from "vitest";
import {
  addToCart,
  cartCount,
  cartLines,
  EMPTY_CART,
  estimateDelivery,
  freeDeliveryProgress,
  linesCount,
  linesSubtotal,
  MAX_LINES,
  MAX_QTY,
  orderableLines,
  parseCart,
  parseOrderItems,
  removeFromCart,
  serializeCart,
  setQuantity,
  toOrderItems,
} from "./cart";
import type { CatalogProduct } from "./catalog";

const rates = { freeDeliveryFrom: 500, feeTbilisi: 15, feeRegions: 30 };

function product(id: number, price: number, stock = "in_stock"): CatalogProduct {
  return {
    id,
    category: "big",
    sub: "მაცივარი",
    brand: "Test",
    model: `M${id}`,
    note: "",
    price,
    old_price: null,
    image_url: "",
    icon: "fridge",
    slug: `test-m${id}`,
    stock_status: stock,
    lead_days: null,
  };
}

describe("parseCart", () => {
  it("round-trips a valid cart", () => {
    const cart = { "4": 2, "12": 1 };
    expect(parseCart(serializeCart(cart))).toEqual(cart);
  });

  it("returns an empty cart for missing or broken storage", () => {
    for (const raw of [null, undefined, "", "{", "null", "[]", '"x"', "5"]) {
      expect(parseCart(raw)).toEqual(EMPTY_CART);
    }
  });

  it("drops bad ids and quantities, and clamps large ones", () => {
    const raw = JSON.stringify({
      "4": 2,
      "0": 1,
      "-3": 1,
      abc: 1,
      "5": 0,
      "6": -2,
      "7": "x",
      "8": 2.9,
      "9": 5000,
      "1e3": 1,
    });
    expect(parseCart(raw)).toEqual({ "4": 2, "8": 2, "9": MAX_QTY });
  });
});

describe("cart updates", () => {
  it("adds, increments and never mutates the original", () => {
    const first = addToCart(EMPTY_CART, 4);
    const second = addToCart(first, 4, 2);
    expect(first).toEqual({ "4": 1 });
    expect(second).toEqual({ "4": 3 });
    expect(EMPTY_CART).toEqual({});
  });

  it("caps quantity and the number of lines", () => {
    expect(addToCart({ "4": MAX_QTY }, 4)).toEqual({ "4": MAX_QTY });
    let cart = EMPTY_CART;
    for (let id = 1; id <= MAX_LINES + 5; id++) cart = addToCart(cart, id);
    expect(Object.keys(cart)).toHaveLength(MAX_LINES);
  });

  it("treats a non-positive add as one", () => {
    expect(addToCart(EMPTY_CART, 4, 0)).toEqual({ "4": 1 });
  });

  it("sets and removes", () => {
    const cart = { "4": 2, "5": 1 };
    expect(setQuantity(cart, 4, 7)).toEqual({ "4": 7, "5": 1 });
    expect(setQuantity(cart, 4, 0)).toEqual({ "5": 1 });
    expect(removeFromCart(cart, 5)).toEqual({ "4": 2 });
    expect(cartCount(cart)).toBe(3);
  });
});

describe("cartLines", () => {
  const products = [product(4, 100), product(5, 250, "out"), product(6, 40)];

  it("joins with current prices and reports vanished products", () => {
    const { lines, missing } = cartLines({ "6": 3, "99": 1, "4": 1 }, products);
    expect(lines.map((l) => [l.product.id, l.qty, l.total])).toEqual([
      [4, 1, 100],
      [6, 3, 120],
    ]);
    expect(missing).toEqual([99]);
  });

  it("keeps sold-out products visible but not orderable", () => {
    const { lines } = cartLines({ "4": 2, "5": 1 }, products);
    expect(lines.map((l) => l.unavailable)).toEqual([false, true]);
    const orderable = orderableLines(lines);
    expect(linesSubtotal(orderable)).toBe(200);
    expect(linesCount(orderable)).toBe(2);
    expect(toOrderItems(orderable)).toEqual([{ product_id: 4, qty: 2 }]);
  });
});

describe("estimateDelivery", () => {
  it("is free from the threshold, inclusive", () => {
    expect(estimateDelivery(500, "ბათუმი", rates)).toBe(0);
    expect(estimateDelivery(499.99, "ბათუმი", rates)).toBe(30);
  });

  it("uses the Tbilisi fee for Tbilisi in either script and for an empty city", () => {
    for (const city of ["თბილისი", "ქ. თბილისი, ვაკე", "Tbilisi", "tbilisi ", "", "  "]) {
      expect(estimateDelivery(100, city, rates), city).toBe(15);
    }
  });

  it("uses the regional fee elsewhere", () => {
    expect(estimateDelivery(100, "ქუთაისი", rates)).toBe(30);
  });
});

describe("freeDeliveryProgress", () => {
  it("reports what is left", () => {
    expect(freeDeliveryProgress(125, rates)).toEqual({ remaining: 375, percent: 25 });
  });

  it("is complete at and above the threshold", () => {
    expect(freeDeliveryProgress(500, rates)).toEqual({ remaining: 0, percent: 100 });
    expect(freeDeliveryProgress(900, rates)).toEqual({ remaining: 0, percent: 100 });
  });

  it("never shows 100% while something is still left", () => {
    expect(freeDeliveryProgress(499, rates).percent).toBeLessThanOrEqual(100);
    expect(freeDeliveryProgress(499, rates).remaining).toBe(1);
  });
});

describe("parseOrderItems", () => {
  it("accepts a JSON string or an array", () => {
    const items = [
      { product_id: 4, qty: 2 },
      { product_id: 6, qty: 1 },
    ];
    expect(parseOrderItems(JSON.stringify(items))).toEqual(items);
    expect(parseOrderItems(items)).toEqual(items);
  });

  it("ignores extra properties such as a client-supplied price", () => {
    expect(parseOrderItems([{ product_id: 4, qty: 1, price: 1 }])).toEqual([
      { product_id: 4, qty: 1 },
    ]);
  });

  it("rejects anything malformed", () => {
    const bad: unknown[] = [
      "",
      "{",
      "[]",
      [],
      {},
      null,
      [null],
      [{ product_id: "4", qty: 1 }],
      [{ product_id: 4, qty: 0 }],
      [{ product_id: 4, qty: 1.5 }],
      [{ product_id: 4, qty: MAX_QTY + 1 }],
      [{ product_id: -4, qty: 1 }],
      [{ product_id: 4.5, qty: 1 }],
      [
        { product_id: 4, qty: 1 },
        { product_id: 4, qty: 2 },
      ],
      Array.from({ length: MAX_LINES + 1 }, (_, i) => ({ product_id: i + 1, qty: 1 })),
    ];
    for (const input of bad) expect(parseOrderItems(input), JSON.stringify(input)).toBeNull();
  });
});
