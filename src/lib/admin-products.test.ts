import { describe, expect, it } from "vitest";
import {
  EMPTY_PRODUCT,
  filterProducts,
  isImageUrl,
  margin,
  parseMoney,
  parseProductQuery,
  productListHref,
  productToFields,
  readQuickEdit,
  readSpecs,
  specsToText,
  textToSpecs,
  validateProduct,
  type AdminProduct,
} from "./admin-products";

const product = (over: Partial<AdminProduct>): AdminProduct => ({
  sourceUrl: "",
  id: 1,
  category: "big",
  sub: "მაცივარი",
  brand: "Beko",
  model: "B1754FN",
  note: "",
  price: 899,
  oldPrice: null,
  imageUrl: "",
  icon: "fridge",
  active: true,
  sort: 0,
  slug: "beko-b1754fn",
  description: "",
  specs: [],
  images: [],
  warranty: "",
  stockStatus: "in_stock",
  leadDays: null,
  cost: null,
  supplierPrice: null,
  ...over,
});

describe("list", () => {
  const list = [
    product({ id: 1, cost: 700, description: "აღწერა", specs: [["ა", "ბ"]] }),
    product({ id: 2, brand: "LG", model: "F2V5", sub: "სარეცხი მანქანა", active: false }),
    product({ id: 3, brand: "Bosch", model: "PKE6", category: "bi", stockStatus: "out" }),
  ];
  const ids = (query: Record<string, string>) =>
    filterProducts(list, parseProductQuery(query)).map((p) => p.id);

  it("searches every word and filters by category and view", () => {
    expect(ids({})).toEqual([1, 2, 3]);
    expect(ids({ q: "lg სარეცხი" })).toEqual([2]);
    expect(ids({ q: "lg მაცივარი" })).toEqual([]);
    expect(ids({ cat: "bi" })).toEqual([3]);
    expect(ids({ cat: "nonsense" })).toEqual([1, 2, 3]);
    expect(ids({ view: "hidden" })).toEqual([2]);
    expect(ids({ view: "out" })).toEqual([3]);
    expect(ids({ view: "nocost" })).toEqual([2, 3]);
    expect(ids({ view: "bare" })).toEqual([2, 3]);
  });

  it("builds list addresses", () => {
    expect(productListHref({})).toBe("/admin/products");
    expect(productListHref({ category: "bi", view: "out", q: "x" })).toBe(
      "/admin/products?cat=bi&view=out&q=x",
    );
  });

  it("computes margin only with a cost", () => {
    expect(margin(1000, 750)).toEqual({ gel: 250, percent: 25 });
    expect(margin(1000, null)).toBeNull();
  });
});

describe("specs and images", () => {
  it("round-trips specs through text", () => {
    const { specs, bad } = textToSpecs("მოცულობა: 350 ლ\n\n ზომა : 60×65×185 სმ \nდრო: 10:30");
    expect(specs).toEqual([
      ["მოცულობა", "350 ლ"],
      ["ზომა", "60×65×185 სმ"],
      ["დრო", "10:30"],
    ]);
    expect(bad).toEqual([]);
    expect(textToSpecs(specsToText(specs)).specs).toEqual(specs);
  });

  it("reports lines it cannot read", () => {
    expect(textToSpecs("უბრალოდ ტექსტი\n: მნიშვნელობა\nსახელი:").bad).toHaveLength(3);
  });

  it("reads stored specs defensively", () => {
    expect(readSpecs([["a", "b"], ["x"], "junk", [1, 2], ["", "v"]])).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(readSpecs(null)).toEqual([]);
  });

  it("accepts only https picture links", () => {
    expect(isImageUrl("https://example.com/a.jpg")).toBe(true);
    expect(isImageUrl("http://example.com/a.jpg")).toBe(false);
    expect(isImageUrl("javascript:alert(1)")).toBe(false);
    expect(isImageUrl("https://example.com/a b.jpg")).toBe(false);
    expect(isImageUrl("a.jpg")).toBe(false);
    // The shop's own bucket on a local stack is plain http.
    const bucket = "http://127.0.0.1:44321/storage/v1/object/public/product-images";
    expect(isImageUrl(`${bucket}/products/a.webp`, bucket)).toBe(true);
    expect(isImageUrl(`${bucket}-evil/a.webp`, bucket)).toBe(false);
    expect(isImageUrl(`${bucket}/products/a.webp`)).toBe(false);
  });
});

describe("validateProduct", () => {
  const fields = {
    ...EMPTY_PRODUCT,
    sub: "მაცივარი",
    brand: "Beko",
    model: "B1754 FN",
    price: "899",
  };
  const errors = (over: Partial<typeof fields>) => {
    const result = validateProduct({ ...fields, ...over });
    return "errors" in result ? Object.keys(result.errors) : [];
  };

  it("builds a row, deriving the slug", () => {
    const result = validateProduct({
      ...fields,
      old_price: "1 099,90",
      cost: "700",
      supplier_price: "650.5",
      specs: "მოცულობა: 350 ლ",
      images: "https://example.com/1.jpg\nhttps://example.com/2.jpg",
      stock_status: "order",
      lead_days: "5",
    });
    expect(result).toMatchObject({
      cost: 700,
      supplierPrice: 650.5,
      row: {
        price: 899,
        old_price: 1099.9,
        slug: "beko-b1754-fn",
        specs: [["მოცულობა", "350 ლ"]],
        images: ["https://example.com/1.jpg", "https://example.com/2.jpg"],
        lead_days: 5,
        active: true,
      },
    });
  });

  it("drops the lead time unless the product is brought to order", () => {
    const result = validateProduct({ ...fields, lead_days: "5" });
    expect("row" in result && result.row.lead_days).toBeNull();
  });

  it("rejects bad input field by field", () => {
    expect(errors({})).toEqual([]);
    expect(errors({ brand: "" })).toEqual(["brand"]);
    expect(errors({ price: "0" })).toEqual(["price"]);
    expect(errors({ price: "abc" })).toEqual(["price"]);
    expect(errors({ old_price: "500" })).toEqual(["old_price"]);
    expect(errors({ cost: "-1" })).toEqual(["cost"]);
    expect(errors({ category: "toys" })).toEqual(["category"]);
    expect(errors({ stock_status: "maybe" })).toEqual(["stock_status"]);
    expect(errors({ image_url: "http://example.com/a.jpg" })).toEqual(["image_url"]);
    expect(errors({ images: "https://ok.example/a.jpg\nnot a link" })).toEqual(["images"]);
    expect(errors({ specs: "ხაზი ორწერტილის გარეშე" })).toEqual(["specs"]);
    expect(errors({ slug: "ქართული" })).toEqual(["slug"]);
    expect(errors({ sort: "1.5" })).toEqual(["sort"]);
    expect(errors({ lead_days: "soon" })).toEqual(["lead_days"]);
  });

  it("an existing product survives a round trip through the form", () => {
    const stored = product({
      oldPrice: 999,
      cost: 700,
      supplierPrice: 650,
      specs: [["მოცულობა", "350 ლ"]],
      images: ["https://example.com/1.jpg"],
      stockStatus: "order",
      leadDays: 3,
    });
    const result = validateProduct(productToFields(stored));
    expect(result).toMatchObject({
      cost: 700,
      supplierPrice: 650,
      row: { price: 899, old_price: 999, lead_days: 3, slug: "beko-b1754fn" },
    });
  });
});

describe("quick edit", () => {
  const read = (data: Record<string, string>) => readQuickEdit((field) => data[field]);

  it("reads a row", () => {
    expect(read({ id: "4", price: "1 249", cost: "", stock_status: "out" })).toEqual({
      id: 4,
      price: 1249,
      cost: null,
      stock_status: "out",
      active: false,
    });
    expect(
      read({ id: "4", price: "1249", cost: "900,5", stock_status: "in_stock", active: "on" }),
    ).toMatchObject({
      cost: 900.5,
      active: true,
    });
  });

  it("refuses nonsense", () => {
    expect(read({ id: "4", price: "", stock_status: "out" })).toHaveProperty("error");
    expect(read({ id: "x", price: "5", stock_status: "out" })).toHaveProperty("error");
    expect(read({ id: "4", price: "5", cost: "abc", stock_status: "out" })).toHaveProperty("error");
    expect(read({ id: "4", price: "5", stock_status: "gone" })).toHaveProperty("error");
    expect(parseMoney("2000000")).toBeNull();
  });
});

describe("source link", () => {
  const base = { ...productToFields(product({})), brand: "Bosch", model: "KGN36", price: "999" };
  it("accepts a page of the two shops and nothing else", () => {
    const ok = validateProduct({ ...base, source_url: "https://ee.ge/macivari/bosch-p1" }, "");
    expect("errors" in ok ? ok.errors : ok.sourceUrl).toBe("https://ee.ge/macivari/bosch-p1");
    const bad = validateProduct({ ...base, source_url: "https://example.com/x" }, "");
    expect("errors" in bad && bad.errors.source_url).toBeTruthy();
  });
  it("is optional", () => {
    const none = validateProduct({ ...base, source_url: "" }, "");
    expect("errors" in none ? none.errors : none.sourceUrl).toBe("");
  });
});
