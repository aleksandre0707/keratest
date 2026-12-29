import { describe, expect, it } from "vitest";
import {
  findPayment,
  isOrderNumber,
  isValidPhone,
  normalizeOrderNumber,
  parseOrder,
  PAYMENT_GROUPS,
  readCustomer,
  TRANSFER,
  validateCheckout,
  type Customer,
} from "./checkout";
import { dictFor } from "./i18n/dict";

function customer(patch: Partial<Customer> = {}): Customer {
  return {
    name: "ნინო ბერიძე",
    phone: "598 07 96 96",
    city: "თბილისი",
    address: "ჭავჭავაძის 1",
    company: "",
    tax_id: "",
    email: "",
    note: "",
    ...patch,
  };
}

describe("payment options", () => {
  it("offers transfer, four installment banks and two split banks", () => {
    expect(PAYMENT_GROUPS.map((g) => g.options.length)).toEqual([1, 4, 2]);
    expect(PAYMENT_GROUPS[0].options[0].value).toBe(TRANSFER);
  });

  it("has no pay-on-delivery option", () => {
    const all = PAYMENT_GROUPS.flatMap((g) => g.options.map((o) => o.value)).join(" ");
    expect(all).not.toMatch(/ადგილზე|ნაღდ|კურიერ/);
  });

  it("finds only known values", () => {
    expect(findPayment("განვადება — თიბისი")).toMatchObject({ kind: "installment" });
    expect(findPayment("ნაწილ-ნაწილ — თიბისი")?.url).toBeTruthy();
    expect(findPayment("ნაწილ-ნაწილ — კრისტალი")).toBeUndefined();
    expect(findPayment("ადგილზე გადახდა")).toBeUndefined();
    expect(findPayment("")).toBeUndefined();
  });
});

describe("isValidPhone", () => {
  it("needs nine to fifteen digits, in any formatting", () => {
    expect(isValidPhone("598079696")).toBe(true);
    expect(isValidPhone("+995 (598) 07-96-96")).toBe(true);
    expect(isValidPhone("59807969")).toBe(false);
    expect(isValidPhone("abc")).toBe(false);
    expect(isValidPhone("1".repeat(16))).toBe(false);
  });
});

describe("readCustomer", () => {
  it("trims, bounds length and ignores non-strings", () => {
    const raw: Record<string, unknown> = {
      name: "  ნინო  ",
      phone: 598079696,
      note: "x".repeat(900),
      address: null,
    };
    const result = readCustomer((field) => raw[field]);
    expect(result.name).toBe("ნინო");
    expect(result.phone).toBe("");
    expect(result.address).toBe("");
    expect(result.note).toHaveLength(500);
  });
});

describe("validateCheckout", () => {
  const messages = dictFor("ka").errors;
  it("passes a complete form", () => {
    expect(validateCheckout(customer(), TRANSFER, true, messages)).toEqual({});
  });

  it("reports each missing piece on its own field", () => {
    const errors = validateCheckout(
      customer({ name: "", phone: "123", address: "", email: "nope" }),
      "ადგილზე გადახდა",
      false,
      messages,
    );
    expect(Object.keys(errors).sort()).toEqual([
      "address",
      "agree",
      "email",
      "name",
      "payment",
      "phone",
    ]);
  });

  it("does not require city, company or email", () => {
    expect(
      validateCheckout(customer({ city: "" }), "განვადება — კრისტალი", true, messages),
    ).toEqual({});
  });
});

describe("order numbers", () => {
  it("recognises the K-<digits> format only", () => {
    expect(isOrderNumber("K-1001")).toBe(true);
    for (const bad of ["k-1001", "K-", "K-12a", "1001", "K-1001 ", "../x"]) {
      expect(isOrderNumber(bad), bad).toBe(false);
    }
  });

  it("normalises what people type", () => {
    expect(normalizeOrderNumber(" k-1001 ")).toBe("K-1001");
    expect(normalizeOrderNumber("1001")).toBe("K-1001");
    expect(normalizeOrderNumber("K - 1001")).toBe("K-1001");
    expect(normalizeOrderNumber("k1001")).toBe("K-1001");
    expect(normalizeOrderNumber("order 7")).toBe("ORDER7");
  });
});

describe("parseOrder", () => {
  const raw = {
    number: "K-1001",
    status: "awaiting_payment",
    payment: TRANSFER,
    invoice_no: "INV-261222-1001",
    subtotal: 200,
    discount: 20,
    delivery_fee: 15,
    promo_code: "TEN",
    total: 195,
    created_at: "2026-12-22T10:00:00Z",
    customer_name: "ნინო",
    phone: "598079696",
    city: "თბილისი",
    address: "ჭავჭავაძის 1",
    company: "",
    tax_id: "",
    items: [{ name: "Test M4 (მაცივარი)", qty: 2, price: 100 }],
  };

  it("maps the database JSON", () => {
    expect(parseOrder(raw)).toMatchObject({
      number: "K-1001",
      invoiceNo: "INV-261222-1001",
      deliveryFee: 15,
      total: 195,
      items: [{ name: "Test M4 (მაცივარი)", qty: 2, price: 100 }],
    });
  });

  it("falls back to the total when an old order has no subtotal", () => {
    expect(parseOrder({ ...raw, subtotal: null })?.subtotal).toBe(195);
  });

  it("returns null for anything that is not an order", () => {
    for (const bad of [null, undefined, "x", [], {}, { number: "nope" }]) {
      expect(parseOrder(bad)).toBeNull();
    }
  });
});
