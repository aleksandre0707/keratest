import { describe, expect, it } from "vitest";
import {
  availability,
  deliveryLine,
  jsonLdScript,
  parseProductParam,
  productGallery,
  productJsonLd,
  productMetaDescription,
  productSpecs,
  relatedProducts,
  reviewSummary,
  savings,
  type ProductDetail,
} from "./product";

const delivery = { freeDeliveryFrom: 500, feeTbilisi: 15, feeRegions: 30 };

function product(patch: Partial<ProductDetail> = {}): ProductDetail {
  return {
    id: 7,
    category: "big",
    sub: "მაცივარი",
    brand: "Beko",
    model: "RDSO32X",
    note: "ცალკე მდგომი",
    price: 699,
    old_price: 799,
    image_url: "https://img.test/a.png",
    icon: "fridge",
    slug: "beko-rdso32x",
    stock_status: "in_stock",
    lead_days: null,
    description: "",
    warranty: "2 წელი",
    specs: [],
    images: [],
    ...patch,
  };
}

describe("parseProductParam", () => {
  it("reads the leading id", () => {
    expect(parseProductParam("7-beko-rdso32x")).toBe(7);
    expect(parseProductParam("7")).toBe(7);
    expect(parseProductParam("120-x")).toBe(120);
  });

  it("rejects anything without a plain positive id", () => {
    for (const bad of ["", "beko", "-7", "0-x", "07-x", "7x", "7.5-x", "1e3-x", " 7-x"]) {
      expect(parseProductParam(bad), bad).toBeNull();
    }
  });
});

describe("productGallery", () => {
  it("puts the main photo first and drops duplicates", () => {
    const p = product({ images: ["https://img.test/b.png", "https://img.test/a.png"] });
    expect(productGallery(p)).toEqual(["https://img.test/a.png", "https://img.test/b.png"]);
  });

  it("ignores values that are not http(s) URLs", () => {
    const p = product({
      image_url: "",
      images: ["javascript:alert(1)", 5, null, "https://img.test/c.png", "/relative.png"],
    });
    expect(productGallery(p)).toEqual(["https://img.test/c.png"]);
  });

  it("copes with images that are not a list", () => {
    expect(productGallery(product({ images: "oops" }))).toEqual(["https://img.test/a.png"]);
    expect(productGallery(product({ image_url: "", images: null }))).toEqual([]);
  });
});

describe("productSpecs", () => {
  it("uses entered specs and skips malformed rows", () => {
    const p = product({
      specs: [["მოცულობა", "350 ლ"], ["სიმაღლე", 185], ["", "x"], ["ცარიელი", ""], "bad", null],
    });
    expect(productSpecs(p)).toEqual({
      rows: [
        { label: "მოცულობა", value: "350 ლ" },
        { label: "სიმაღლე", value: "185" },
      ],
      full: true,
    });
  });

  it("falls back to basic facts and leaves out empty ones", () => {
    const specs = productSpecs(product({ note: "", specs: null }));
    expect(specs.full).toBe(false);
    expect(specs.rows.map((r) => r.label)).toEqual(["ბრენდი", "მოდელი", "ტიპი", "გარანტია"]);
  });
});

describe("relatedProducts", () => {
  const all = [
    product({ id: 1 }),
    product({ id: 2, sub: "გაზქურა" }),
    product({ id: 3 }),
    product({ id: 4, category: "clim", sub: "კონდიციონერი" }),
    product({ id: 5, sub: "გაზქურა" }),
    product({ id: 6 }),
  ];

  it("prefers the same type, then fills from the category, never the product itself", () => {
    expect(relatedProducts(all, all[0]).map((p) => p.id)).toEqual([3, 6, 2, 5]);
  });

  it("respects the limit and never crosses categories", () => {
    expect(relatedProducts(all, all[0], 2).map((p) => p.id)).toEqual([3, 6]);
    expect(relatedProducts(all, all[3])).toEqual([]);
  });
});

describe("reviewSummary", () => {
  it("averages to one decimal", () => {
    expect(reviewSummary([{ rating: 5 }, { rating: 4 }, { rating: 4 }])).toEqual({
      count: 3,
      average: 4.3,
    });
  });

  it("is zero without reviews", () => {
    expect(reviewSummary([])).toEqual({ count: 0, average: 0 });
  });
});

describe("availability", () => {
  it("describes each stock state", () => {
    expect(availability({ stock_status: "in_stock", lead_days: null })).toMatchObject({
      tone: "ok",
      detail: "მიწოდება 1–3 სამუშაო დღეში",
    });
    expect(availability({ stock_status: "order", lead_days: 10 })).toMatchObject({
      tone: "wait",
      detail: "მოგაწვდით შეკვეთიდან 10 დღეში",
    });
    expect(availability({ stock_status: "order", lead_days: null }).detail).toBe(
      "მოგაწვდით რამდენიმე დღეში",
    );
    expect(availability({ stock_status: "out", lead_days: null }).tone).toBe("out");
  });
});

describe("deliveryLine", () => {
  it("is free from the threshold, inclusive", () => {
    expect(deliveryLine(500, delivery)).toBe("უფასო მთელ საქართველოში");
  });

  it("lists the fees below the threshold", () => {
    expect(deliveryLine(499, delivery)).toBe("თბილისში 15 ₾, რეგიონებში 30 ₾ · უფასო 500 ₾-დან");
  });
});

describe("savings", () => {
  it("is the difference only for a real discount", () => {
    expect(savings({ price: 699, old_price: 799 })).toBe(100);
    expect(savings({ price: 699, old_price: null })).toBe(0);
    expect(savings({ price: 699, old_price: 600 })).toBe(0);
  });
});

describe("productMetaDescription", () => {
  it("mentions type, name, price, warranty and delivery", () => {
    expect(productMetaDescription(product(), delivery)).toBe(
      "მაცივარი Beko RDSO32X: ცალკე მდგომი. ფასი 699 ₾. გარანტია 2 წელი. მიწოდება უფასოა 500 ₾-დან.",
    );
  });

  it("skips missing parts", () => {
    expect(productMetaDescription(product({ note: "", warranty: "" }), delivery)).toBe(
      "მაცივარი Beko RDSO32X. ფასი 699 ₾. მიწოდება უფასოა 500 ₾-დან.",
    );
  });
});

describe("productJsonLd", () => {
  it("describes the offer with an absolute URL", () => {
    const ld = productJsonLd(product(), "https://kera.ge");
    expect(ld).toMatchObject({
      "@type": "Product",
      name: "Beko RDSO32X",
      sku: "RDSO32X",
      image: ["https://img.test/a.png"],
      offers: {
        priceCurrency: "GEL",
        price: 699,
        url: "https://kera.ge/p/7-beko-rdso32x",
        availability: "https://schema.org/InStock",
      },
    });
    expect(ld).not.toHaveProperty("aggregateRating");
  });

  it("maps stock states and adds a rating when there are reviews", () => {
    const reviews = [{ id: 1, author: "ა", rating: 4, body: "", created_at: "2026-01-01" }];
    const ld = productJsonLd(product({ stock_status: "out" }), "https://kera.ge", reviews);
    expect(ld.offers).toMatchObject({ availability: "https://schema.org/OutOfStock" });
    expect(ld.aggregateRating).toMatchObject({ ratingValue: 4, reviewCount: 1 });
  });
});

describe("jsonLdScript", () => {
  it("cannot break out of a script tag", () => {
    const text = jsonLdScript({ name: "</script><script>alert(1)</script>" });
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});
