// Review moderation in the admin panel.

export type AdminReview = {
  id: number;
  productId: number;
  /** Null when the product is gone; the review goes with it, so this is only a safeguard. */
  product: { name: string; path: string; active: boolean } | null;
  author: string;
  rating: number;
  body: string;
  approved: boolean;
  createdAt: string;
};

export const REVIEW_FILTERS: readonly { id: string; label: string }[] = [
  { id: "pending", label: "მოლოდინში" },
  { id: "approved", label: "გამოქვეყნებული" },
  { id: "all", label: "ყველა" },
];

type RawParams = Record<string, string | string[] | undefined>;

export function parseReviewFilter(params: RawParams): string {
  const raw = params.status;
  const status = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  return REVIEW_FILTERS.some((filter) => filter.id === status) ? status : "pending";
}

export function filterReviews<T extends Pick<AdminReview, "approved">>(
  reviews: readonly T[],
  filter: string,
): T[] {
  if (filter === "all") return [...reviews];
  return reviews.filter((review) => review.approved === (filter === "approved"));
}

export const REVIEW_INTENTS = ["approve", "hide", "delete"] as const;
export type ReviewIntent = (typeof REVIEW_INTENTS)[number];

export function isReviewIntent(value: string): value is ReviewIntent {
  return (REVIEW_INTENTS as readonly string[]).includes(value);
}
