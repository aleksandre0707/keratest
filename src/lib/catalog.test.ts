import { describe, expect, it } from "vitest";
import {
  buildCategoryView,
  catalogHref,
  DEFAULT_QUERY,
  discountPercent,
  filterProducts,
  isCategoryId,
  listBrands,
  listSubs,
  parseCatalogQuery,
  productPath,
  searchProducts,
  slugify,
  sortProducts,
  stockInfo,
  topDiscounts,
  type CatalogProduct,
} from "./catalog";

function product(overrides: Partial<CatalogProduct> & { id: number }): CatalogProduct {
  return {
    category: "big",
    sub: "მაცივარი",
    brand: "Beko",
    model: `M-${overrides.id}`,
    note: "",
    price: 1000,
    old_price: null,
    image_url: "",
    icon: "fridge",
    slug: "",
    stock_status: "in_stock",
    lead_days: null,
    ...overrides,
  };
}

const products: CatalogProduct[] = [
  product({ id: 1, brand: "Beko", price: 900, old_price: 1000 }),
  product({ id: 2, brand: "VOX", price: 500, old_price: 1000 }),
  product({ id: 3, brand: "Beko", sub: "სარეცხი მანქანა", price: 700, stock_status: "order" }),
  product({ id: 4, brand: "Indesit", price: 1200, old_price: 1500, stock_status: "out" }),
  product({ id: 5, category: "clim", sub: "კონდიციონერი", brand: "Beko", note: "ინვერტორი" }),
];

describe("parseCatalogQuery", () => {
  it("returns defaults for empty params", () => {
    expect(parseCatalogQuery({})).toEqual(DEFAULT_QUERY);
  });

  it("reads known params and trims them", () => {
    expect(
      parseCatalogQuery({ sub: " მაცივარი ", brand: "Beko", sort: "asc", stock: "1", q: " wsre " }),
    ).toEqual({ sub: "მაცივარი", brand: "Beko", sort: "asc", inStock: true, q: "wsre" });
  });

  it("falls back on an unknown sort and ignores stock values other than 1", () => {
    const query = parseCatalogQuery({ sort: "drop table", stock: "yes" });
    expect(query.sort).toBe("pop");
    expect(query.inStock).toBe(false);
  });

  it("takes the first value of a repeated param and caps the search length", () => {
    const query = parseCatalogQuery({ brand: ["Beko", "VOX"], q: "x".repeat(200) });
    expect(query.brand).toBe("Beko");
    expect(query.q).toHaveLength(80);
  });
});

describe("catalogHref", () => {
  it("omits defaults", () => {
    expect(catalogHref("/c/big", DEFAULT_QUERY)).toBe("/c/big");
  });

  it("applies a patch on top of the current query", () => {
    const query = { ...DEFAULT_QUERY, sub: "მაცივარი", sort: "asc" as const };
    const href = catalogHref("/c/big", query, { brand: "Beko", inStock: true });
    const params = new URL(href, "http://x").searchParams;
    expect(Object.fromEntries(params)).toEqual({
      sub: "მაცივარი",
      brand: "Beko",
      sort: "asc",
      stock: "1",
    });
  });

  it("round-trips through parseCatalogQuery", () => {
    const query = { sub: "ქურა", brand: "VOX", q: "", sort: "disc" as const, inStock: true };
    const params = new URL(catalogHref("/c/bi", query), "http://x").searchParams;
    expect(parseCatalogQuery(Object.fromEntries(params))).toEqual(query);
  });
});

describe("discountPercent", () => {
  it("rounds to a whole percent", () => {
    expect(discountPercent({ price: 579, old_price: 949 })).toBe(39);
  });

  it("is zero without an old price or when the old price is not higher", () => {
    expect(discountPercent({ price: 100, old_price: null })).toBe(0);
    expect(discountPercent({ price: 100, old_price: 100 })).toBe(0);
    expect(discountPercent({ price: 100, old_price: 80 })).toBe(0);
  });
});

describe("paths", () => {
  it("slugifies latin text and trims separators", () => {
    expect(slugify("Beko-RDSO 32/X!")).toBe("beko-rdso-32-x");
  });

  it("uses the stored slug, or derives one from brand and model", () => {
    expect(productPath({ id: 7, slug: "beko-b1", brand: "Beko", model: "B1" })).toBe(
      "/p/7-beko-b1",
    );
    expect(productPath({ id: 7, slug: "", brand: "Beko", model: "B 1" })).toBe("/p/7-beko-b-1");
  });

  it("recognises category ids", () => {
    expect(isCategoryId("clim")).toBe(true);
    expect(isCategoryId("admin")).toBe(false);
  });
});

describe("stockInfo", () => {
  it("labels each status", () => {
    expect(stockInfo({ stock_status: "in_stock", lead_days: null })).toEqual({
      label: "მარაგშია",
      tone: "ok",
    });
    expect(stockInfo({ stock_status: "order", lead_days: 5 }).label).toBe("შეკვეთით · 5 დღე");
    expect(stockInfo({ stock_status: "order", lead_days: null }).label).toBe("შეკვეთით");
    expect(stockInfo({ stock_status: "out", lead_days: null }).tone).toBe("out");
  });
});

describe("searchProducts", () => {
  it("matches brand, model, subcategory and note, ignoring case", () => {
    expect(searchProducts(products, "beko").map((p) => p.id)).toEqual([1, 3, 5]);
    expect(searchProducts(products, "M-2").map((p) => p.id)).toEqual([2]);
    expect(searchProducts(products, "კონდიც").map((p) => p.id)).toEqual([5]);
    expect(searchProducts(products, "ინვერტორი").map((p) => p.id)).toEqual([5]);
  });

  it("returns nothing for a blank query", () => {
    expect(searchProducts(products, "   ")).toEqual([]);
  });
});

describe("filterProducts and sortProducts", () => {
  it("filters by category, sub, brand and stock", () => {
    expect(filterProducts(products, { category: "big" })).toHaveLength(4);
    expect(filterProducts(products, { category: "big", sub: "მაცივარი", brand: "Beko" })).toEqual([
      products[0],
    ]);
    expect(filterProducts(products, { inStock: true }).map((p) => p.id)).toEqual([1, 2, 5]);
  });

  it("sorts by price and by discount without mutating the input", () => {
    const before = products.map((p) => p.id);
    expect(sortProducts(products, "asc").map((p) => p.price)).toEqual([500, 700, 900, 1000, 1200]);
    expect(sortProducts(products, "desc")[0].id).toBe(4);
    expect(sortProducts(products, "disc").map((p) => p.id)).toEqual([2, 4, 1, 3, 5]);
    expect(sortProducts(products, "pop").map((p) => p.id)).toEqual(before);
    expect(products.map((p) => p.id)).toEqual(before);
  });
});

describe("listSubs and listBrands", () => {
  it("keeps first-seen order for subcategories", () => {
    expect(listSubs(products)).toEqual(["მაცივარი", "სარეცხი მანქანა", "კონდიციონერი"]);
  });

  it("counts brands and sorts them alphabetically", () => {
    expect(listBrands(products)).toEqual([
      { name: "Beko", count: 3 },
      { name: "Indesit", count: 1 },
      { name: "VOX", count: 1 },
    ]);
  });
});

describe("buildCategoryView", () => {
  it("shows the whole category by default", () => {
    const view = buildCategoryView(products, "big", DEFAULT_QUERY);
    expect(view.subs).toEqual(["მაცივარი", "სარეცხი მანქანა"]);
    expect(view.brands.map((b) => b.name)).toEqual(["Beko", "Indesit", "VOX"]);
    expect(view.products.map((p) => p.id)).toEqual([1, 2, 3, 4]);
  });

  it("narrows brands to the chosen subcategory", () => {
    const view = buildCategoryView(products, "big", { ...DEFAULT_QUERY, sub: "სარეცხი მანქანა" });
    expect(view.brands).toEqual([{ name: "Beko", count: 1 }]);
    expect(view.products.map((p) => p.id)).toEqual([3]);
  });

  it("drops a brand that does not exist in the chosen subcategory", () => {
    const view = buildCategoryView(products, "big", {
      ...DEFAULT_QUERY,
      sub: "სარეცხი მანქანა",
      brand: "VOX",
    });
    expect(view.query.brand).toBe("");
    expect(view.products.map((p) => p.id)).toEqual([3]);
  });

  it("ignores an unknown subcategory and any search text", () => {
    const view = buildCategoryView(products, "big", { ...DEFAULT_QUERY, sub: "nope", q: "beko" });
    expect(view.query.sub).toBe("");
    expect(view.query.q).toBe("");
    expect(view.products).toHaveLength(4);
  });

  it("applies stock filter and sort", () => {
    const view = buildCategoryView(products, "big", {
      ...DEFAULT_QUERY,
      inStock: true,
      sort: "asc",
    });
    expect(view.products.map((p) => p.id)).toEqual([2, 1]);
  });
});

describe("topDiscounts", () => {
  it("returns discounted, orderable products, biggest saving first", () => {
    expect(topDiscounts(products, 8).map((p) => p.id)).toEqual([2, 1]);
    expect(topDiscounts(products, 1).map((p) => p.id)).toEqual([2]);
  });
});
