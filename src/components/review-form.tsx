"use client";

import { useActionState, useState } from "react";
import { REVIEW_MAX } from "@/lib/auth";
import { submitReview, type ReviewState } from "@/lib/auth-actions";
import { FormError } from "./auth/fields";

const STAR = "M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z";
const LABELS = ["ძალიან ცუდი", "ცუდი", "საშუალო", "კარგი", "ძალიან კარგი"];

export function ReviewForm({ productId }: { productId: number }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, {});
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);

  if (state.sent) {
    return (
      <p role="status" className="rounded-xl bg-ok-soft px-3.5 py-3 text-sm font-semibold text-ok">
        მადლობა! შეფასება გამოჩნდება შემოწმების შემდეგ.
      </p>
    );
  }

  const shown = hover || rating;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="product_id" value={productId} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">თქვენი შეფასება</legend>
        <div className="flex items-center gap-3">
          {/* Radios keep this usable with a keyboard and a screen reader. */}
          <div className="flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <label
                key={value}
                onMouseEnter={() => setHover(value)}
                className="cursor-pointer rounded-md p-1 has-focus-visible:outline-2 has-focus-visible:outline-brand"
              >
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  className="sr-only"
                />
                <span className="sr-only">
                  {value} — {LABELS[value - 1]}
                </span>
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className={`size-8 transition-colors ${value <= shown ? "fill-amber-400" : "fill-line"}`}
                >
                  <path d={STAR} />
                </svg>
              </label>
            ))}
          </div>
          <span aria-hidden="true" className="text-sm text-muted">
            {shown > 0 && LABELS[shown - 1]}
          </span>
        </div>
      </fieldset>
      <div>
        <label htmlFor="review-body" className="mb-1.5 block text-sm font-semibold">
          კომენტარი <span className="ml-1 font-normal text-faint">არასავალდებულო</span>
        </label>
        <textarea
          id="review-body"
          name="body"
          rows={3}
          maxLength={REVIEW_MAX}
          placeholder="რა მოგეწონათ ან არ მოგეწონათ?"
          className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-[15px] leading-relaxed transition-colors outline-none placeholder:text-faint focus:border-brand"
        />
      </div>
      <FormError>{state.error}</FormError>
      <button
        type="submit"
        disabled={pending || rating === 0}
        className="h-11 cursor-pointer rounded-xl bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "იგზავნება…" : "შეფასების გაგზავნა"}
      </button>
    </form>
  );
}
