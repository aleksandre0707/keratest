import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Stars } from "@/components/stars";
import {
  filterReviews,
  parseReviewFilter,
  REVIEW_FILTERS,
  type AdminReview,
} from "@/lib/admin-reviews";
import { getAdminReviews } from "@/lib/data/admin-reviews";
import { ConfirmSubmit } from "../confirm-submit";
import { moderateReview } from "./actions";

export const metadata: Metadata = { title: "შეფასებები" };

type Props = PageProps<"/[lang]/admin/reviews">;

const SMALL_BUTTON =
  "inline-flex h-10 cursor-pointer items-center rounded-xl border px-3.5 text-[13px] font-semibold transition-colors";

const reviewDate = new Intl.DateTimeFormat("ka-GE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Tbilisi",
});

function ReviewCard({ review }: { review: AdminReview }) {
  return (
    <li
      data-testid="admin-review"
      data-approved={review.approved}
      className="rounded-2xl border border-line p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <Stars rating={review.rating} />
        <p className="font-bold break-words">{review.author}</p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${
            review.approved ? "bg-ok-soft text-ok" : "bg-wait-soft text-wait"
          }`}
        >
          {review.approved ? "გამოქვეყნებული" : "მოლოდინში"}
        </span>
        <p className="ml-auto text-[13px] text-faint">
          <time dateTime={review.createdAt}>{reviewDate.format(new Date(review.createdAt))}</time>
        </p>
      </div>

      <p className="mt-1.5 text-[13px] text-muted">
        {review.product ? (
          <>
            <Link
              href={review.product.path}
              prefetch={false}
              className="font-semibold text-brand hover:underline"
            >
              {review.product.name}
            </Link>
            {!review.product.active && " · პროდუქტი დამალულია"}
          </>
        ) : (
          `პროდუქტი #${review.productId}`
        )}
      </p>

      {review.body ? (
        <p className="mt-3 text-[15px] leading-relaxed break-words whitespace-pre-line">
          {review.body}
        </p>
      ) : (
        <p className="mt-3 text-sm text-faint">ტექსტის გარეშე — მხოლოდ ვარსკვლავები.</p>
      )}

      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <form action={moderateReview}>
          <input type="hidden" name="id" value={review.id} />
          <input type="hidden" name="intent" value={review.approved ? "hide" : "approve"} />
          <button
            type="submit"
            className={`${SMALL_BUTTON} ${
              review.approved
                ? "border-line bg-white hover:border-faint/70"
                : "border-brand bg-brand text-white hover:bg-brand-dark"
            }`}
          >
            {review.approved ? "დამალვა" : "გამოქვეყნება"}
          </button>
        </form>
        <form action={moderateReview}>
          <input type="hidden" name="id" value={review.id} />
          <input type="hidden" name="intent" value="delete" />
          <ConfirmSubmit label="წაშლა" confirmLabel="დიახ, წაიშალოს" />
        </form>
      </div>
    </li>
  );
}

async function Reviews({ searchParams }: Pick<Props, "searchParams">) {
  const [reviews, params] = await Promise.all([getAdminReviews(), searchParams]);
  const filter = parseReviewFilter(params);
  const shown = filterReviews(reviews, filter);
  const pending = filterReviews(reviews, "pending").length;

  return (
    <>
      <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {REVIEW_FILTERS.map((entry) => {
          const active = entry.id === filter;
          return (
            <li key={entry.id} className="shrink-0">
              <Link
                href={
                  entry.id === "pending" ? "/admin/reviews" : `/admin/reviews?status=${entry.id}`
                }
                prefetch={false}
                aria-current={active ? "true" : undefined}
                className={`flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                  active
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-white hover:border-faint/70"
                }`}
              >
                {entry.label}
                {entry.id === "pending" && pending > 0 && ` (${pending})`}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm text-muted">ნაჩვენებია {shown.length}</p>
      {shown.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
          {filter === "pending" ? "შესამოწმებელი შეფასება არ არის." : "შეფასება არ არის."}
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {shown.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </ul>
      )}
    </>
  );
}

export default function AdminReviewsPage({ searchParams }: Props) {
  return (
    <>
      <h1 className="mb-2 text-2xl font-extrabold tracking-tight sm:text-3xl">შეფასებები</h1>
      <p className="mb-5 text-sm text-muted">
        შეფასება პროდუქტის გვერდზე ჩანს მხოლოდ გამოქვეყნების შემდეგ.
      </p>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer space-y-3">
            <div className="h-9 w-72 rounded-full bg-surface" />
            <div className="h-40 rounded-2xl bg-surface" />
            <div className="h-40 rounded-2xl bg-surface" />
          </div>
        }
      >
        <Reviews searchParams={searchParams} />
      </Suspense>
    </>
  );
}
