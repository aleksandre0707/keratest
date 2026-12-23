import { describe, expect, it } from "vitest";
import { buildInvoice, formatIban, invoiceState, type InvoiceOrder, type Seller } from "./invoice";

const seller: Seller = {
  name: "კერა",
  company: "შპს მაგალითი",
  taxId: "400000000",
  address: "თბილისი, მაგალითის ქ. 1",
  bank: "მაგალითი ბანკი",
  iban: "GE00XX0000000000000000",
  phone: "+995 598 07 96 96",
  email: "kera@kera.ge",
};
const bare: Seller = { ...seller, company: "", taxId: "", address: "", bank: "", iban: "" };

const order = (over: Partial<InvoiceOrder> = {}): InvoiceOrder => ({
  number: "K-1001",
  status: "awaiting_payment",
  invoiceNo: "INV-261222-1001",
  subtotal: 2598,
  discount: 100,
  deliveryFee: 0,
  promoCode: "KERA",
  total: 2498,
  // 23:30 on 30 December in Tbilisi.
  createdAt: "2026-12-30T19:30:00Z",
  customerName: "ნინო ბერიძე",
  phone: "555123456",
  city: "თბილისი",
  address: "რუსთაველის 1",
  company: "",
  taxId: "",
  items: [{ name: "Beko X", qty: 2, price: 1299 }],
  ...over,
});

describe("buildInvoice", () => {
  it("has no invoice for an order without an invoice number", () => {
    expect(buildInvoice(order({ invoiceNo: null }), seller)).toBeNull();
  });

  it("uses the stored amounts and adds up each line", () => {
    const invoice = buildInvoice(order(), seller)!;
    expect(invoice.lines).toEqual([{ name: "Beko X", qty: 2, price: 1299, sum: 2598 }]);
    expect(invoice).toMatchObject({ subtotal: 2598, discount: 100, deliveryFee: 0, total: 2498 });
    expect(invoice.purpose).toBe("ინვოისი № INV-261222-1001");
  });

  it("dates the invoice in Tbilisi time and gives three days to pay", () => {
    const invoice = buildInvoice(order(), seller)!;
    expect(invoice.issued).toContain("30");
    expect(invoice.issued).toContain("2026");
    expect(invoice.due).toContain("2027");
    expect(invoice.due).toMatch(/\b2\b/);
  });

  it("names a company buyer by the company, with the contact person below", () => {
    const invoice = buildInvoice(order({ company: "შპს მყიდველი", taxId: "123456789" }), seller)!;
    expect(invoice.buyer.name).toBe("შპს მყიდველი");
    expect(invoice.buyer.lines).toEqual([
      "ნინო ბერიძე",
      "ს/კ / პ/ნ 123456789",
      "555123456",
      "თბილისი, რუსთაველის 1",
    ]);
    expect(buildInvoice(order(), seller)!.buyer).toEqual({
      name: "ნინო ბერიძე",
      lines: ["555123456", "თბილისი, რუსთაველის 1"],
    });
  });

  it("prints bank details only when the seller has them, never placeholders", () => {
    expect(buildInvoice(order(), seller)!.transfer).toEqual({
      recipient: "შპს მაგალითი",
      bank: "მაგალითი ბანკი",
      iban: "GE00 XX00 0000 0000 0000 00",
    });
    const invoice = buildInvoice(order(), bare)!;
    expect(invoice.transfer).toBeNull();
    expect(invoice.seller).toEqual({ name: "კერა", lines: ["+995 598 07 96 96", "kera@kera.ge"] });
  });

  it("drops the due date once paid or cancelled", () => {
    expect(buildInvoice(order({ status: "paid" }), seller)).toMatchObject({
      state: "paid",
      due: "",
    });
    expect(buildInvoice(order({ status: "cancelled" }), seller)).toMatchObject({
      state: "cancelled",
      due: "",
    });
  });

  it("never carries the cost an admin order has on its items", () => {
    const withCost = order({
      items: [{ name: "Beko X", qty: 1, price: 1299, cost: 900 } as InvoiceOrder["items"][number]],
    });
    expect(JSON.stringify(buildInvoice(withCost, seller))).not.toContain("900");
  });
});

describe("invoiceState", () => {
  it("treats shipped and delivered orders as paid", () => {
    expect(
      ["new", "awaiting_payment", "paid", "shipped", "delivered", "cancelled"].map(invoiceState),
    ).toEqual(["due", "due", "paid", "paid", "paid", "cancelled"]);
  });
});

describe("formatIban", () => {
  it("groups in fours whatever spacing came in", () => {
    expect(formatIban("GE00 XX000000 0000000000")).toBe("GE00 XX00 0000 0000 0000 00");
    expect(formatIban("")).toBe("");
  });
});
