import { describe, expect, it } from "vitest";
import { filterReviews, isReviewIntent, parseReviewFilter } from "./admin-reviews";

describe("parseReviewFilter", () => {
  it("shows what waits for moderation unless asked otherwise", () => {
    expect(parseReviewFilter({})).toBe("pending");
    expect(parseReviewFilter({ status: "approved" })).toBe("approved");
    expect(parseReviewFilter({ status: ["all", "approved"] })).toBe("all");
    expect(parseReviewFilter({ status: "nonsense" })).toBe("pending");
  });
});

describe("filterReviews", () => {
  const reviews = [
    { id: 1, approved: false },
    { id: 2, approved: true },
    { id: 3, approved: false },
  ];
  it("splits pending from published", () => {
    expect(filterReviews(reviews, "pending").map((r) => r.id)).toEqual([1, 3]);
    expect(filterReviews(reviews, "approved").map((r) => r.id)).toEqual([2]);
    expect(filterReviews(reviews, "all")).toHaveLength(3);
  });
});

describe("isReviewIntent", () => {
  it("knows the three moderation actions", () => {
    expect(isReviewIntent("approve")).toBe(true);
    expect(isReviewIntent("hide")).toBe(true);
    expect(isReviewIntent("delete")).toBe(true);
    expect(isReviewIntent("publish")).toBe(false);
  });
});
