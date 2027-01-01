import { describe, expect, it } from "vitest";
import { entryDetail, syncHealth, syncTime } from "./admin-price-sync";

const now = new Date("2027-01-02T12:00:00Z");

describe("syncHealth", () => {
  it("is idle while no product follows a source", () => {
    expect(syncHealth({ key: false, sources: 0, lastRun: null }, now)).toBe("idle");
  });
  it("is off without the secret", () => {
    expect(syncHealth({ key: false, sources: 5, lastRun: null }, now)).toBe("off");
  });
  it("has never run", () => {
    expect(syncHealth({ key: true, sources: 5, lastRun: null }, now)).toBe("never");
  });
  it("is late after a missed run and a half", () => {
    expect(syncHealth({ key: true, sources: 5, lastRun: "2027-01-01T22:00:00Z" }, now)).toBe(
      "late",
    );
    expect(syncHealth({ key: true, sources: 5, lastRun: "2027-01-02T02:23:00Z" }, now)).toBe("ok");
  });
});

describe("entryDetail", () => {
  it("shows both prices and the change", () => {
    expect(entryDetail({ oldPrice: 1000, newPrice: 899.99, note: "" })).toBe(
      "1 000 ₾ → 899,99 ₾ (−10%)",
    );
    expect(entryDetail({ oldPrice: 500, newPrice: 600, note: "" })).toBe("500 ₾ → 600 ₾ (+20%)");
  });
  it("falls back to the note", () => {
    expect(entryDetail({ oldPrice: null, newPrice: null, note: "HTTP 503" })).toBe("HTTP 503");
  });
});

describe("syncTime", () => {
  it("is Tbilisi time", () => {
    expect(syncTime("2027-01-02T08:23:00Z")).toMatch(/02\.01.*12:23/);
  });
});
