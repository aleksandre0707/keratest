import { describe, expect, it } from "vitest";
import {
  compareRows,
  MAX_COMPARE,
  parseIds,
  parseIdsParam,
  toggleId,
  type CompareProduct,
} from "./lists";

const product = (over: Partial<CompareProduct>): CompareProduct => ({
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
  warranty: "",
  specs: null,
  ...over,
});

describe("parseIds", () => {
  it("reads the stored array and keeps its order", () => {
    expect(parseIds("[5,2,9]", 10)).toEqual([5, 2, 9]);
  });

  it("drops duplicates and anything that is not a product id", () => {
    expect(parseIds('[3,3,"4",0,-1,1.5,null,7]', 10)).toEqual([3, 7]);
  });

  it("is empty for missing or broken storage", () => {
    for (const raw of [null, undefined, "", "{", "{}", '"x"'])
      expect(parseIds(raw, 10)).toEqual([]);
  });

  it("keeps at most the allowed number", () => {
    expect(parseIds("[1,2,3,4,5,6]", MAX_COMPARE)).toEqual([1, 2, 3, 4]);
  });
});

describe("toggleId", () => {
  it("adds and removes", () => {
    expect(toggleId([1], 2, 4)).toEqual({ ids: [1, 2], full: false });
    expect(toggleId([1, 2], 1, 4)).toEqual({ ids: [2], full: false });
  });

  it("refuses to grow past the limit but can still remove", () => {
    expect(toggleId([1, 2, 3, 4], 5, 4)).toEqual({ ids: [1, 2, 3, 4], full: true });
    expect(toggleId([1, 2, 3, 4], 4, 4)).toEqual({ ids: [1, 2, 3], full: false });
  });
});

describe("parseIdsParam", () => {
  it("accepts only plain ids, once each, up to the limit", () => {
    expect(parseIdsParam("4,4,x,0,12,-3,7,9,11", 4)).toEqual([4, 12, 7, 9]);
    expect(parseIdsParam(null, 4)).toEqual([]);
  });
});

describe("compareRows", () => {
  it("lists common facts and the union of specifications", () => {
    const rows = compareRows([
      product({
        id: 1,
        warranty: "2 წელი",
        specs: [
          ["მოცულობა", "350 ლ"],
          ["ხმაური", "39 dB"],
        ],
      }),
      product({ id: 2, warranty: "2 წელი", sub: "საყინულე", specs: [["მოცულობა", "200 ლ"]] }),
    ]);
    expect(rows).toEqual([
      { label: "ტიპი", values: ["მაცივარი", "საყინულე"], differs: true },
      { label: "მარაგი", values: ["მარაგშია", "მარაგშია"], differs: false },
      { label: "გარანტია", values: ["2 წელი", "2 წელი"], differs: false },
      { label: "მოცულობა", values: ["350 ლ", "200 ლ"], differs: true },
      { label: "ხმაური", values: ["39 dB", "—"], differs: true },
    ]);
  });

  it("leaves out rows nobody has a value for and ignores malformed specs", () => {
    const rows = compareRows([
      product({ specs: "oops" }),
      product({ id: 2, specs: [["", "x"], 5] }),
    ]);
    expect(rows.map((row) => row.label)).toEqual(["ტიპი", "მარაგი"]);
  });

  it("marks nothing as different for a single product", () => {
    expect(compareRows([product({})]).every((row) => !row.differs)).toBe(true);
  });
});
