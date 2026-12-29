import { describe, expect, it } from "vitest";
import type { CatalogProduct } from "./catalog";
import {
  buildRequest,
  isUuid,
  MAX_REQUEST_LINES,
  parseRequestLines,
  readRequester,
  requestSummary,
  validateRequester,
} from "./request";
import { dictFor } from "./i18n/dict";

const product = (over: Partial<CatalogProduct>): CatalogProduct => ({
  id: 1,
  category: "big",
  sub: "მაცივარი",
  brand: "Beko",
  model: "B1",
  note: "",
  price: 669,
  old_price: null,
  image_url: "",
  icon: "fridge",
  slug: "beko-b1",
  stock_status: "in_stock",
  lead_days: null,
  ...over,
});

describe("parseRequestLines", () => {
  it("accepts product and free-text lines, also as JSON", () => {
    const lines = [
      { product_id: 4, qty: 20 },
      { custom: "  LG   სარეცხი 8 კგ ", qty: 2 },
    ];
    const expected = [
      { product_id: 4, qty: 20 },
      { custom: "LG სარეცხი 8 კგ", qty: 2 },
    ];
    expect(parseRequestLines(lines)).toEqual(expected);
    expect(parseRequestLines(JSON.stringify(lines))).toEqual(expected);
  });

  it("drops everything the form did not send", () => {
    expect(parseRequestLines([{ product_id: 4, qty: 1, price: 1, name: "x" }])).toEqual([
      { product_id: 4, qty: 1 },
    ]);
  });

  it("rejects malformed lists as a whole", () => {
    for (const bad of [
      null,
      "",
      "{",
      [],
      [{ product_id: 4, qty: 0 }],
      [{ product_id: 4, qty: 1.5 }],
      [{ product_id: 4, qty: 10000 }],
      [{ product_id: -1, qty: 1 }],
      [
        { product_id: 4, qty: 1 },
        { product_id: 4, qty: 2 },
      ],
      [{ custom: "   ", qty: 1 }],
      [{ custom: "x".repeat(201), qty: 1 }],
      [{ qty: 1 }],
      ["x"],
      Array.from({ length: MAX_REQUEST_LINES + 1 }, (_, i) => ({ product_id: i + 1, qty: 1 })),
    ]) {
      expect(parseRequestLines(bad)).toBeNull();
    }
  });
});

describe("buildRequest", () => {
  const products = [
    product({ id: 1 }),
    product({ id: 2, model: "B2", stock_status: "out", price: 999 }),
  ];

  it("takes names and prices from the catalogue", () => {
    expect(buildRequest([{ product_id: 1, qty: 10 }], products)).toEqual({
      kind: "wholesale",
      items: [{ product_id: 1, name: "Beko B1 (მაცივარი)", qty: 10, price: 669 }],
    });
  });

  it("is a sourcing request when something has to be found", () => {
    expect(buildRequest([{ product_id: 2, qty: 1 }], products)?.kind).toBe("find");
    expect(
      buildRequest(
        [
          { product_id: 1, qty: 1 },
          { custom: "LG სარეცხი", qty: 1 },
        ],
        products,
      )?.kind,
    ).toBe("find");
  });

  it("drops products that are no longer sold and refuses an empty result", () => {
    expect(
      buildRequest(
        [
          { product_id: 1, qty: 1 },
          { product_id: 77, qty: 1 },
        ],
        products,
      )?.items,
    ).toHaveLength(1);
    expect(buildRequest([{ product_id: 77, qty: 1 }], products)).toBeNull();
  });
});

describe("requester", () => {
  it("trims and limits the fields", () => {
    const requester = readRequester((field) => (field === "name" ? "  ნინო  " : "x".repeat(5000)));
    expect(requester.name).toBe("ნინო");
    expect(requester.note).toHaveLength(1000);
    expect(requester.city).toHaveLength(60);
  });

  it("needs a name and a phone", () => {
    const empty = readRequester(() => "");
    const messages = dictFor("ka").errors;
    expect(Object.keys(validateRequester(empty, messages))).toEqual(["name", "phone"]);
    expect(validateRequester({ ...empty, name: "ნინო", phone: "555 12 34 56" }, messages)).toEqual(
      {},
    );
  });
});

describe("display helpers", () => {
  it("summarises stored items", () => {
    expect(
      requestSummary([
        { product_id: 1, name: "Beko B1 (მაცივარი)", qty: 10, price: 669 },
        { custom: "LG სარეცხი", qty: 2 },
      ]),
    ).toBe("Beko B1 (მაცივარი) × 10, LG სარეცხი × 2");
    expect(requestSummary(null)).toBe("");
    expect(requestSummary([null, {}, "x"])).toBe("");
  });

  it("recognises offer tokens", () => {
    expect(isUuid("3f2b8c1e-9a4d-4e6f-8b1a-2c3d4e5f6a7b")).toBe(true);
    expect(isUuid("not-a-token")).toBe(false);
    expect(isUuid("3f2b8c1e9a4d4e6f8b1a2c3d4e5f6a7b")).toBe(false);
  });
});
