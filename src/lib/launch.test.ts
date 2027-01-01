import { describe, expect, it } from "vitest";
import {
  isPlaceholderLink,
  isPublicHttps,
  launchChecks,
  launchSummary,
  productionProblems,
  type LaunchFacts,
} from "./launch";

const ready: LaunchFacts = {
  siteUrl: "https://kera.ge",
  siteSecret: true,
  databaseGate: true,
  captcha: true,
  mail: true,
  monitoring: true,
  telegramToken: true,
  telegramChat: true,
  priceSync: { key: true, sources: 270 },
  assistant: true,
  requisites: {
    company: "შპს კერა",
    taxId: "400000000",
    address: "თბილისი",
    bank: "თიბისი",
    iban: "GE00TB0000000000000000",
  },
  legalReviewed: true,
  bankLinks: ["https://bank.example/apply?shop=kera"],
  products: { active: 63, withoutPhoto: 0, supplierPhotos: 0 },
};
const check = (facts: LaunchFacts, id: string) => launchChecks(facts).find((c) => c.id === id)!;

describe("launchChecks", () => {
  it("has nothing open when everything is in place", () => {
    const checks = launchChecks(ready);
    expect(checks.every((c) => c.ok)).toBe(true);
    expect(launchSummary(checks)).toEqual({ required: 0, advised: 0 });
  });

  it("counts what is open today, required apart from advised", () => {
    const today: LaunchFacts = {
      ...ready,
      siteUrl: "http://localhost:3000",
      databaseGate: true,
      captcha: false,
      monitoring: false,
      telegramToken: false,
      telegramChat: false,
      requisites: { company: "", taxId: "", address: "", bank: "", iban: "" },
      legalReviewed: false,
      bankLinks: ["https://bankofgeorgia.ge", "https://tbcbank.ge/"],
      products: { active: 63, withoutPhoto: 2, supplierPhotos: 61 },
    };
    expect(launchSummary(launchChecks(today))).toEqual({ required: 5, advised: 3 });
    expect(check(today, "protection").detail).toContain("3-დან 2");
    expect(check(today, "requisites").detail).toContain(
      "კომპანიის სახელი, ს/კ, მისამართი, ბანკი, IBAN",
    );
    expect(check(today, "telegram").detail).toContain("ბოტის ტოკენი, Chat ID");
    expect(check(today, "bank-links").detail).toContain("2-დან 2");
    expect(check(today, "products").detail).toContain("2 ფოტოს გარეშე");
    expect(check(today, "products").detail).toContain("61-ის ფოტო სხვა მაღაზიის საიტიდან");
  });

  it("names exactly the requisites that are missing", () => {
    const facts = { ...ready, requisites: { ...ready.requisites, taxId: " ", iban: "" } };
    expect(check(facts, "requisites").ok).toBe(false);
    expect(check(facts, "requisites").detail).toContain("აკლია: ს/კ, IBAN.");
  });

  it("supplier photos alone do not block, an empty or uncounted catalogue does", () => {
    expect(
      check({ ...ready, products: { active: 5, withoutPhoto: 0, supplierPhotos: 5 } }, "products")
        .ok,
    ).toBe(true);
    expect(
      check({ ...ready, products: { active: 0, withoutPhoto: 0, supplierPhotos: 0 } }, "products")
        .ok,
    ).toBe(false);
    expect(check({ ...ready, products: null }, "products").ok).toBe(false);
  });

  it("never prints a secret: details only say whether something is set", () => {
    const text = JSON.stringify(launchChecks(ready));
    expect(text).not.toContain("GE00TB");
  });
});

describe("links and addresses", () => {
  it("tells a bank's front page from an application link", () => {
    expect(isPlaceholderLink("https://tbcbank.ge")).toBe(true);
    expect(isPlaceholderLink("https://tbcbank.ge/")).toBe(true);
    expect(isPlaceholderLink("not a link")).toBe(true);
    expect(isPlaceholderLink("https://tbcbank.ge/installment?merchant=1")).toBe(false);
  });
  it("accepts only a public https address", () => {
    expect(isPublicHttps("https://kera.ge")).toBe(true);
    for (const bad of ["", "http://kera.ge", "https://localhost:3000", "http://127.0.0.1:44321"]) {
      expect(isPublicHttps(bad), bad).toBe(false);
    }
  });
});

describe("productionProblems", () => {
  const live = {
    VERCEL_ENV: "production",
    NEXT_PUBLIC_SITE_URL: "https://kera.ge",
    NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
    SITE_GATE_SECRET: "x".repeat(40),
  };
  it("says nothing outside production, whatever is missing", () => {
    expect(productionProblems({})).toEqual([]);
    expect(productionProblems({ VERCEL_ENV: "preview" })).toEqual([]);
  });
  it("passes a complete production environment", () => {
    expect(productionProblems(live)).toEqual([]);
  });
  it("stops a production build with a local address, database or secret", () => {
    expect(productionProblems({ VERCEL_ENV: "production" })).toHaveLength(3);
    expect(
      productionProblems({ ...live, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }),
    ).toHaveLength(1);
    expect(
      productionProblems({ ...live, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:44321" }),
    ).toHaveLength(1);
    expect(
      productionProblems({ ...live, SITE_GATE_SECRET: "local-site-gate-not-a-secret" }),
    ).toHaveLength(1);
    expect(productionProblems({ ...live, SITE_GATE_SECRET: "short" })).toHaveLength(1);
  });
});

describe("price sync check", () => {
  const find = (facts: LaunchFacts) =>
    launchChecks(facts).find((check) => check.id === "price-sync")!;
  it("is fine when prices are kept by hand", () => {
    expect(find({ ...ready, priceSync: { key: false, sources: 0 } }).ok).toBe(true);
  });
  it("flags sources without the secret", () => {
    expect(find({ ...ready, priceSync: { key: false, sources: 12 } }).ok).toBe(false);
    expect(
      launchChecks({ ...ready, assistant: false }).find((c) => c.id === "assistant"),
    ).toMatchObject({
      ok: false,
      level: "advised",
    });
    expect(find(ready).ok).toBe(true);
  });
});
