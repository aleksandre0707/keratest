import { describe, expect, it } from "vitest";
import { CATEGORIES, CATEGORY_IDS, STORE, telUrl, whatsappUrl } from "./store";

describe("store config", () => {
  it("lists every category id exactly once", () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([...CATEGORY_IDS]);
  });

  it("keeps the WhatsApp number digits-only", () => {
    expect(STORE.whatsapp).toMatch(/^\d+$/);
  });

  it("builds WhatsApp links, encoding the message", () => {
    expect(whatsappUrl()).toBe("https://wa.me/995598079696");
    expect(whatsappUrl("გამარჯობა კერა")).toBe(
      `https://wa.me/995598079696?text=${encodeURIComponent("გამარჯობა კერა")}`,
    );
  });

  it("builds a tel: link without spaces", () => {
    expect(telUrl()).toBe("tel:+995598079696");
  });
});
