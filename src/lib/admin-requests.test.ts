import { describe, expect, it } from "vitest";
import {
  addDays,
  EMPTY_OFFER,
  filterRequests,
  isOfferId,
  offerDraft,
  offerId,
  offerMessage,
  offerState,
  parseRequestFilter,
  parseRequestItems,
  readRequestReply,
  tbilisiToday,
  validateOffer,
  type AdminRequest,
} from "./admin-requests";

const TODAY = "2026-12-23";

describe("requests", () => {
  it("reads stored items of both kinds and skips junk", () => {
    expect(
      parseRequestItems([
        { product_id: 4, name: "Beko B1 (მაცივარი)", qty: 3, price: 899 },
        { custom: " Bosch WAN28 ", qty: "2" },
        { name: "", qty: 1 },
        null,
        "x",
        { name: "უფასო", qty: 0, price: "abc" },
      ]),
    ).toEqual([
      { kind: "product", name: "Beko B1 (მაცივარი)", qty: 3, price: 899 },
      { kind: "custom", name: "Bosch WAN28", qty: 2 },
      { kind: "product", name: "უფასო", qty: 1, price: null },
    ]);
    expect(parseRequestItems("nope")).toEqual([]);
  });

  it("filters: open hides closed", () => {
    const list = [{ status: "new" }, { status: "answered" }, { status: "closed" }];
    expect(filterRequests(list, "open")).toHaveLength(2);
    expect(filterRequests(list, "all")).toHaveLength(3);
    expect(filterRequests(list, "closed")).toEqual([{ status: "closed" }]);
    expect(parseRequestFilter({})).toBe("open");
    expect(parseRequestFilter({ status: "answered" })).toBe("answered");
    expect(parseRequestFilter({ status: "x" })).toBe("open");
  });

  it("validates a reply", () => {
    const reply = (data: Record<string, string>) => readRequestReply((field) => data[field]);
    expect(reply({ id: "7", status: "answered", admin_note: "  გამოგიგზავნეთ  " })).toEqual({
      id: 7,
      status: "answered",
      adminNote: "გამოგიგზავნეთ",
    });
    expect(reply({ id: "7", status: "paid", admin_note: "" })).toHaveProperty("error");
    expect(reply({ id: "0", status: "new", admin_note: "" })).toHaveProperty("error");
    expect(reply({ id: "7", status: "new", admin_note: "ა".repeat(1001) })).toHaveProperty("error");
  });
});

describe("validateOffer", () => {
  const fields = { ...EMPTY_OFFER, name: "LG F2V5HS0W", price: "1 299,50" };

  it("builds the row with type label, icon and expiry", () => {
    expect(
      validateOffer({ ...fields, type: "wash", qty: "2", old_price: "1500", cost: "1000" }, TODAY),
    ).toEqual({
      row: {
        customer_name: "",
        phone: "",
        name: "LG F2V5HS0W",
        type: "სარეცხი მანქანა",
        icon: "wash",
        note: "",
        qty: 2,
        price: 1299.5,
        old_price: 1500,
        cost: 1000,
        expires_at: "2026-12-30",
      },
    });
  });

  it("rejects bad input field by field", () => {
    const errors = (over: Partial<typeof fields>) => {
      const result = validateOffer({ ...fields, ...over }, TODAY);
      return "errors" in result ? Object.keys(result.errors) : [];
    };
    expect(errors({ name: "" })).toEqual(["name"]);
    expect(errors({ price: "" })).toEqual(["price"]);
    expect(errors({ price: "0" })).toEqual(["price"]);
    expect(errors({ price: "-5" })).toEqual(["price"]);
    expect(errors({ price: "12abc" })).toEqual(["price"]);
    expect(errors({ old_price: "1000" })).toEqual(["old_price"]);
    expect(errors({ qty: "0" })).toEqual(["qty"]);
    expect(errors({ qty: "1.5" })).toEqual(["qty"]);
    expect(errors({ cost: "x" })).toEqual(["cost"]);
    expect(errors({ days: "365" })).toEqual(["days"]);
    expect(errors({ type: "rocket" })).toEqual(["type"]);
    expect(errors({})).toEqual([]);
  });
});

describe("offer helpers", () => {
  it("dates follow Tbilisi and roll over months", () => {
    expect(tbilisiToday(new Date("2026-12-23T21:30:00Z"))).toBe("2026-12-24");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });

  it("makes readable ids", () => {
    const id = offerId(TODAY, new Uint8Array([0, 31, 32, 255]));
    expect(id).toBe("K261223-A9A9");
    expect(isOfferId(id)).toBe(true);
    expect(isOfferId("x'; drop")).toBe(false);
  });

  it("an unused offer past its date is expired", () => {
    expect(offerState({ status: "active", expiresAt: TODAY }, TODAY)).toBe("active");
    expect(offerState({ status: "active", expiresAt: "2026-12-22" }, TODAY)).toBe("expired");
    expect(offerState({ status: "used", expiresAt: "2026-12-01" }, TODAY)).toBe("used");
    expect(offerState({ status: "cancelled", expiresAt: "2027-01-01" }, TODAY)).toBe("cancelled");
  });

  it("writes the customer message", () => {
    const text = offerMessage(
      {
        customerName: "ნინო",
        name: "LG F2",
        note: "8 კგ",
        price: 1200,
        qty: 2,
        expiresAt: "2026-12-30",
      },
      "https://kera.ge/offer/abc",
    );
    expect(text).toContain("გამარჯობა, ნინო!");
    expect(text).toContain("LG F2 (8 კგ)");
    expect(text).toContain("× 2");
    expect(text).toContain("30.12.2026");
    expect(text.endsWith("https://kera.ge/offer/abc")).toBe(true);
  });

  it("starts an offer from a request line", () => {
    const request = {
      customerName: "გიორგი",
      phone: "555123456",
      items: [
        { kind: "product", name: "Beko B1754FN (მაცივარი)", qty: 5, price: 899 },
        { kind: "custom", name: "Bosch WAN28", qty: 1 },
      ],
    } as AdminRequest;
    expect(offerDraft(request, 0)).toMatchObject({
      customer_name: "გიორგი",
      phone: "555123456",
      name: "Beko B1754FN",
      qty: "5",
      price: "",
    });
    expect(offerDraft(request, 1).name).toBe("Bosch WAN28");
    expect(offerDraft(request, 9).name).toBe("Beko B1754FN");
  });
});
