import { describe, expect, it } from "vitest";
import {
  EMPTY_PROMO,
  isPromoCode,
  promoDiscount,
  promoState,
  promoTerms,
  readPromoFields,
  validatePromo,
  type PromoFields,
} from "./admin-promos";

const TODAY = "2026-12-23";
const fields = (over: Partial<PromoFields>): PromoFields => ({ ...EMPTY_PROMO, ...over });

describe("readPromoFields", () => {
  it("stores the code the way checkout looks it up", () => {
    const form: Record<string, unknown> = { code: "  kera 10 ", percent: " 10 ", amount: null };
    expect(readPromoFields((field) => form[field])).toEqual(
      fields({ code: "KERA10", percent: "10" }),
    );
  });
});

describe("isPromoCode", () => {
  it("accepts Latin letters, digits, dash and underscore", () => {
    expect(isPromoCode("KERA10")).toBe(true);
    expect(isPromoCode("NEW-YEAR_26")).toBe(true);
  });
  it("refuses short, long, lower-case and non-Latin codes", () => {
    for (const code of ["AB", "kera10", "კერა10", "-KERA", "A".repeat(25), "KERA 10", "KERA%"]) {
      expect(isPromoCode(code), code).toBe(false);
    }
  });
});

describe("validatePromo", () => {
  it("builds a percent code with defaults", () => {
    expect(validatePromo(fields({ code: "KERA10", percent: "10" }), TODAY)).toEqual({
      row: {
        code: "KERA10",
        percent: 10,
        amount: null,
        min_total: 0,
        max_uses: null,
        expires_at: null,
      },
    });
  });

  it("builds a fixed code with every condition", () => {
    expect(
      validatePromo(
        fields({
          code: "GIFT50",
          amount: "50",
          min_total: "1 000",
          max_uses: "20",
          expires_at: "2026-12-31",
        }),
        TODAY,
      ),
    ).toEqual({
      row: {
        code: "GIFT50",
        percent: null,
        amount: 50,
        min_total: 1000,
        max_uses: 20,
        expires_at: "2026-12-31",
      },
    });
  });

  const errorsOf = (over: Partial<PromoFields>) => {
    const result = validatePromo(fields({ code: "KERA10", percent: "10", ...over }), TODAY);
    return "errors" in result ? result.errors : {};
  };

  it("wants exactly one kind of discount", () => {
    expect(errorsOf({ percent: "" })).toHaveProperty("percent");
    expect(errorsOf({ amount: "50" })).toHaveProperty("percent");
  });

  it("keeps the percent within what the database allows", () => {
    expect(errorsOf({ percent: "0" })).toHaveProperty("percent");
    expect(errorsOf({ percent: "91" })).toHaveProperty("percent");
    expect(errorsOf({ percent: "abc" })).toHaveProperty("percent");
    expect(errorsOf({ percent: "90" })).toEqual({});
    expect(errorsOf({ percent: "7,5" })).toEqual({});
  });

  it("refuses a fixed discount that could make an order free", () => {
    expect(errorsOf({ percent: "", amount: "50" })).toHaveProperty("min_total");
    expect(errorsOf({ percent: "", amount: "50", min_total: "50" })).toHaveProperty("min_total");
    expect(errorsOf({ percent: "", amount: "50", min_total: "51" })).toEqual({});
  });

  it("checks the limit and the date", () => {
    expect(errorsOf({ max_uses: "0" })).toHaveProperty("max_uses");
    expect(errorsOf({ max_uses: "1.5" })).toHaveProperty("max_uses");
    expect(errorsOf({ expires_at: "2026-12-22" })).toHaveProperty("expires_at");
    expect(errorsOf({ expires_at: "2026-02-31" })).toHaveProperty("expires_at");
    expect(errorsOf({ expires_at: TODAY })).toEqual({});
  });

  it("refuses a bad code", () => {
    expect(errorsOf({ code: "კოდი" })).toHaveProperty("code");
  });
});

describe("promoState", () => {
  const promo = { active: true, expiresAt: null, maxUses: null, used: 0 };
  it("follows the database's checks", () => {
    expect(promoState(promo, TODAY)).toBe("active");
    expect(promoState({ ...promo, active: false }, TODAY)).toBe("off");
    expect(promoState({ ...promo, expiresAt: TODAY }, TODAY)).toBe("active");
    expect(promoState({ ...promo, expiresAt: "2026-12-22" }, TODAY)).toBe("expired");
    expect(promoState({ ...promo, maxUses: 3, used: 3 }, TODAY)).toBe("used_up");
    expect(promoState({ ...promo, maxUses: 3, used: 2 }, TODAY)).toBe("active");
  });
});

describe("describing a code", () => {
  it("names the discount", () => {
    expect(promoDiscount({ percent: 10, amount: null })).toBe("−10%");
    expect(promoDiscount({ percent: null, amount: 50 })).toBe("−50 ₾");
  });
  it("lists the conditions", () => {
    expect(promoTerms({ minTotal: 0, maxUses: null, used: 2, expiresAt: null })).toBe(
      "გამოყენებულია 2",
    );
    expect(promoTerms({ minTotal: 1000, maxUses: 20, used: 2, expiresAt: "2026-12-31" })).toBe(
      "1 000 ₾-დან · გამოყენებულია 2 / 20 · 31.12.2026-ის ჩათვლით",
    );
  });
});
