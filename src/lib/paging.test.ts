import { describe, expect, it } from "vitest";
import { pageCount, pageHref, pageRange, parsePage } from "./paging";

describe("parsePage", () => {
  it("reads a positive whole number", () => {
    expect(parsePage({ page: "3" })).toBe(3);
    expect(parsePage({ page: ["4", "9"] })).toBe(4);
  });
  it("falls back to the first page", () => {
    for (const page of [undefined, "", "0", "-2", "1.5", "abc", "2; drop", "9999999"]) {
      expect(parsePage({ page })).toBe(1);
    }
  });
});

describe("pageCount", () => {
  it("rounds up and never goes below one", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(20)).toBe(1);
    expect(pageCount(21)).toBe(2);
    expect(pageCount(294)).toBe(15);
    expect(pageCount(-5)).toBe(1);
  });
});

describe("pageRange", () => {
  it("gives inclusive row indexes", () => {
    expect(pageRange(1)).toEqual([0, 19]);
    expect(pageRange(3)).toEqual([40, 59]);
    expect(pageRange(0)).toEqual([0, 19]);
  });
});

describe("pageHref", () => {
  it("keeps other parameters and drops page 1", () => {
    expect(pageHref("/admin/requests", {}, 1)).toBe("/admin/requests");
    expect(pageHref("/admin/requests", { status: "closed" }, 2)).toBe(
      "/admin/requests?status=closed&page=2",
    );
    expect(pageHref("/admin/requests", { status: "all", page: "5" }, 1)).toBe(
      "/admin/requests?status=all",
    );
  });
});
