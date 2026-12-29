"use client";

import { fmt } from "@/lib/i18n/format";
import { useUi } from "./locale";

const STAR = "M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z";

/** Five-star rating; filled to the nearest whole star, exact value in the label. */
export function Stars({ rating, className = "size-4" }: { rating: number; className?: string }) {
  const filled = Math.round(rating);
  const ui = useUi();
  return (
    <span role="img" aria-label={fmt(ui.rating, { rating })} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`${className} ${n <= filled ? "fill-amber-400" : "fill-line"}`}
        >
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
}
