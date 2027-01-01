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
import { findPayment, orderStatus, paymentGroups, paymentLabel, TRANSFER } from "../checkout";
import { buildInvoice } from "../invoice";
import { compareRows, type CompareProduct } from "../lists";
import { actionText, formLocale } from "./action";
import { dbMessage, noteText, subName, warrantyText } from "./terms";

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
    expect(subName("სარეცხი-საშრობი", "en")).toBe("Washer-dryer");
    expect(subName("გათბობის ქვაბი", "en")).toBe("Heating boiler");
    expect(subName("წყლის დისპენსერი", "en")).toBe("Water dispenser");
    expect(noteText("1400 ბრუნი · 8 კგ", "en")).toBe("1400 rpm · 8 kg");
    expect(noteText("4 გაზი · ელ. ღუმელი", "en")).toBe("4 gas burners · Electric oven");
    expect(noteText("80–100 მ² · თეთრი", "en")).toBe("80–100 m² · White");
    expect(noteText("ინვერტორი · Wi-Fi", "en")).toBe("Inverter · Wi-Fi");
    expect(noteText("ცალკე მდგომი · მშრალი ყინვა", "en")).toBe("Freestanding · No Frost");
    expect(noteText("ინდუქციური · 10/6 კგ · 12000 BTU", "en")).toBe(
      "Induction · 10/6 kg · 12000 BTU",
    );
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

describe("buying in English", () => {
  it("shows payment choices in English but stores the same values", () => {
    const ka = paymentGroups("ka").flatMap((group) => group.options.map((o) => o.value));
    const en = paymentGroups("en").flatMap((group) => group.options.map((o) => o.value));
    expect(en).toEqual(ka);
    expect(paymentGroups("en").map((group) => group.title)).toEqual([
      "Transfer",
      "Instalments",
      "Pay in parts",
    ]);
    expect(findPayment("განვადება — თიბისი", "en")?.label).toBe("TBC");
    expect(paymentLabel(TRANSFER, "en")).toBe("Bank transfer");
    expect(paymentLabel("ნაწილ-ნაწილ — საქართველოს ბანკი", "en")).toBe(
      "Pay in parts — Bank of Georgia",
    );
    expect(paymentLabel(TRANSFER, "ka")).toBe(TRANSFER);
    expect(paymentLabel("ძველი ფორმა", "en")).toBe("ძველი ფორმა");
  });

  it("names order statuses", () => {
    expect(orderStatus("awaiting_payment", "en")).toEqual({
      label: "Awaiting payment",
      tone: "wait",
    });
    expect(orderStatus("paid").label).toBe("გადახდილი");
    expect(orderStatus("mystery", "en")).toEqual({ label: "mystery", tone: "info" });
  });

  it("translates the messages the database writes for the customer", () => {
    expect(dbMessage("პრომო-კოდი არ მოქმედებს", "en")).toBe("This promo code is not valid");
    expect(dbMessage("პრომო-კოდი მოქმედებს 500 ₾-დან", "en")).toBe(
      "This promo code applies to orders from 500 ₾",
    );
    expect(dbMessage("Beko B1754FN ამოიწურა", "en")).toBe("Beko B1754FN is sold out");
    expect(dbMessage("შეთავაზების ვადა გავიდა", "en")).toBe("This offer has expired");
    expect(dbMessage("პრომო-კოდი არ მოქმედებს", "ka")).toBe("პრომო-კოდი არ მოქმედებს");
    // An unknown message is shown as it came rather than hidden.
    expect(dbMessage("რაღაც ახალი", "en")).toBe("რაღაც ახალი");
  });

  it("answers a form in the language it was shown in", () => {
    const form = new FormData();
    expect(formLocale(form)).toBe("ka");
    form.set("lang", "en");
    expect(formLocale(form)).toBe("en");
    form.set("lang", "ru");
    expect(formLocale(form)).toBe("ka");

    const en = actionText("en");
    expect(en.to("/order/K-1001?placed=1")).toBe("/en/order/K-1001?placed=1");
    expect(en.t.errors.name).toBe("Enter your full name.");
    expect(actionText(undefined).to("/order/K-1001")).toBe("/order/K-1001");
  });

  it("compares products in English", () => {
    const product = {
      id: 1,
      brand: "Beko",
      model: "X1",
      sub: "მაცივარი",
      note: "საყინულე",
      warranty: "2 წელი",
      stock_status: "in_stock",
      lead_days: null,
      specs: null,
    } as unknown as CompareProduct;
    const rows = compareRows([product], dictFor("en").lists, "en");
    expect(rows.map((row) => [row.label, row.values[0]])).toEqual([
      ["Type", "Refrigerator"],
      ["Availability", "In stock"],
      ["Warranty", "2 years"],
      ["In short", "Freezer"],
    ]);
    expect(compareRows([product]).map((row) => row.label)).toContain("გარანტია");
  });

  it("writes the invoice's own lines in English", () => {
    const invoice = buildInvoice(
      {
        number: "K-1001",
        status: "awaiting_payment",
        invoiceNo: "INV-1001",
        subtotal: 100,
        discount: 0,
        deliveryFee: 0,
        promoCode: null,
        total: 100,
        createdAt: "2026-03-10T08:00:00Z",
        customerName: "Nino",
        phone: "555123456",
        city: "Tbilisi",
        address: "Street 1",
        company: "",
        taxId: "01001000000",
        items: [{ name: "Beko X1", qty: 1, price: 100 }],
      },
      {
        name: "კერა",
        company: "",
        taxId: "",
        address: "",
        bank: "",
        iban: "",
        phone: "",
        email: "",
      },
      dictFor("en").invoice,
      "en",
    )!;
    expect(invoice.purpose).toBe("Invoice No. INV-1001");
    expect(invoice.buyer.lines).toContain("Company / personal ID 01001000000");
    expect(invoice.issued).toBe("10 March 2026");
    expect(invoice.due).toBe("13 March 2026");
  });
});
