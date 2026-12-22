import { describe, expect, it } from "vitest";
import { formatGel } from "./format";

describe("formatGel", () => {
  it("separates thousands with a space", () => {
    expect(formatGel(1249)).toBe("1 249 ₾");
    expect(formatGel(1234567)).toBe("1 234 567 ₾");
  });

  it("keeps at most two decimals and drops trailing zeros", () => {
    expect(formatGel(15.5)).toBe("15.5 ₾");
    expect(formatGel(15.456)).toBe("15.46 ₾");
    expect(formatGel(500)).toBe("500 ₾");
  });

  it("accepts numeric strings as returned by Postgres numeric columns", () => {
    expect(formatGel("579.00")).toBe("579 ₾");
  });

  it("falls back to zero for missing or invalid input", () => {
    expect(formatGel(null)).toBe("0 ₾");
    expect(formatGel(undefined)).toBe("0 ₾");
    expect(formatGel("abc")).toBe("0 ₾");
  });
});
