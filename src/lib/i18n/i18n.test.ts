import { describe, expect, it } from "vitest";
import { productCountLabel, searchProducts, stockInfo, type CatalogProduct } from "../catalog";
import { languageAlternates } from "../seo";
import { dictFor, fmt, plural } from "./dict";
import {
  isKnownRoute,
  isLocale,
  localePath,
  localizeHref,
  splitLocale,
  switchLocalePath,
} from "./locale";
import { noteText, subName, warrantyText } from "./terms";

describe("addresses", () => {
  it("reads the language from the address", () => {
    expect(splitLocale("/c/big")).toEqual({ locale: "ka", path: "/c/big", prefixed: false });
    expect(splitLocale("/en/c/big")).toEqual({ locale: "en", path: "/c/big", prefixed: true });
    expect(splitLocale("/en")).toEqual({ locale: "en", path: "/", prefixed: true });
    expect(splitLocale("/ka/p/1-x")).toEqual({ locale: "ka", path: "/p/1-x", prefixed: true });
    // A word that merely starts with a language code is not a language.
    expect(splitLocale("/english")).toEqual({ locale: "ka", path: "/english", prefixed: false });
  });

  it("builds the address of a page in a language", () => {
    expect(localePath("ka", "/c/big")).toBe("/c/big");
    expect(localePath("en", "/c/big")).toBe("/en/c/big");
    expect(localePath("en", "/")).toBe("/en");
    expect(localePath("en", "/?q=1")).toBe("/en?q=1");
  });

  it("localizes only store links", () => {
    expect(localizeHref("en", "/search?q=beko")).toBe("/en/search?q=beko");
    expect(localizeHref("en", "/en/c/big")).toBe("/en/c/big");
    expect(localizeHref("ka", "/en/c/big")).toBe("/c/big");
    expect(localizeHref("en", "/admin/orders")).toBe("/admin/orders");
    expect(localizeHref("en", "/api/cart")).toBe("/api/cart");
    expect(localizeHref("en", "https://wa.me/1")).toBe("https://wa.me/1");
    expect(localizeHref("en", "//evil.example")).toBe("//evil.example");
    expect(localizeHref("en", "#reviews")).toBe("#reviews");
  });

  it("switches the language of the current page", () => {
    expect(switchLocalePath("/c/big", "?sort=asc", "en")).toBe("/en/c/big?sort=asc");
    expect(switchLocalePath("/en/c/big", "", "ka")).toBe("/c/big");
    expect(switchLocalePath("/en", "", "ka")).toBe("/");
  });

  it("knows which addresses can be pages", () => {
    for (const path of ["/", "/c/big", "/p/1-x", "/order/K1/invoice", "/admin/orders/K1/invoice"]) {
      expect(isKnownRoute(path), path).toBe(true);
    }
    for (const path of ["/xyz", "/c", "/c/big/extra", "/order/K1/other", "/en", "/search/x"]) {
      expect(isKnownRoute(path), path).toBe(false);
    }
  });

  it("accepts only the two languages", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("ru")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("names both versions of a page for search engines", () => {
    expect(languageAlternates("/c/big", "en")).toEqual({
      canonical: "/en/c/big",
      languages: { ka: "/c/big", en: "/en/c/big", "x-default": "/c/big" },
    });
  });
});

describe("dictionaries", () => {
  // Every text must exist in both languages, with the same placeholders.
  const flatten = (value: unknown, prefix = ""): [string, string][] =>
    typeof value === "string"
      ? [[prefix, value]]
      : Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) =>
          flatten(inner, prefix ? `${prefix}.${key}` : key),
        );
  const ka = new Map(flatten(dictFor("ka")));
  const en = new Map(flatten(dictFor("en")));
  const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

  it("have the same keys", () => {
    expect([...en.keys()].sort()).toEqual([...ka.keys()].sort());
  });

  it("use the same placeholders", () => {
    for (const [key, text] of ka) {
      expect(placeholders(en.get(key) ?? ""), key).toEqual(placeholders(text));
    }
  });

  it("leave no Georgian in the English text and no empty text", () => {
    for (const [key, text] of en) {
      expect(text, key).not.toMatch(/[\u10D0-\u10FF]/);
      expect(text.length, key).toBeGreaterThan(0);
    }
  });

  it("fill placeholders and choose plurals", () => {
    expect(fmt("Cart, {n} items", { n: 3 })).toBe("Cart, 3 items");
    expect(fmt("{a} {missing}", { a: "x" })).toBe("x {missing}");
    expect(plural(1, "{n} product", "{n} products")).toBe("1 product");
    expect(plural(5, "{n} product", "{n} products")).toBe("5 products");
  });
});

describe("catalogue words", () => {
  it("translates types, notes and warranties, leaving unknown text as entered", () => {
    expect(subName("მაცივარი", "en")).toBe("Refrigerator");
    expect(subName("მაცივარი", "ka")).toBe("მაცივარი");
    expect(subName("უცნობი ტიპი", "en")).toBe("უცნობი ტიპი");
    expect(noteText("1400 ბრუნი · 8 კგ", "en")).toBe("1400 rpm · 8 kg");
    expect(noteText("4 გაზი · ელ. ღუმელი", "en")).toBe("4 gas burners · Electric oven");
    expect(noteText("80–100 მ² · თეთრი", "en")).toBe("80–100 m² · White");
    expect(noteText("ინვერტორი · Wi-Fi", "en")).toBe("Inverter · Wi-Fi");
    expect(noteText("1400 ბრუნი", "ka")).toBe("1400 ბრუნი");
    expect(warrantyText("2 წელი", "en")).toBe("2 years");
    expect(warrantyText("1 წელი", "en")).toBe("1 year");
    expect(warrantyText("მწარმოებლის", "en")).toBe("მწარმოებლის");
  });

  it("labels stock and counts in the page's language", () => {
    expect(stockInfo({ stock_status: "out", lead_days: null }, "en").label).toBe("Sold out");
    expect(stockInfo({ stock_status: "order", lead_days: 5 }, "en").label).toBe(
      "On order · 5 days",
    );
    expect(stockInfo({ stock_status: "order", lead_days: 5 }).label).toBe("შეკვეთით · 5 დღე");
    expect(productCountLabel(1, "en")).toBe("1 product");
    expect(productCountLabel(3, "en")).toBe("3 products");
    expect(productCountLabel(3)).toBe("3 პროდუქტი");
  });

  it("finds products by the English name of their type", () => {
    const product = {
      id: 1,
      brand: "Beko",
      model: "X1",
      sub: "მაცივარი",
      note: "საყინულე",
    } as CatalogProduct;
    expect(searchProducts([product], "refrigerator")).toHaveLength(1);
    expect(searchProducts([product], "freezer")).toHaveLength(1);
    expect(searchProducts([product], "მაცივ")).toHaveLength(1);
    expect(searchProducts([product], "oven")).toHaveLength(0);
  });
});
