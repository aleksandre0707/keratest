"use client";

import Link from "next/link";
import { CompareIcon, HeartIcon } from "../icons";
import { toggleCompare, toggleWish, useCompare, useWishlist } from "./store";

type Props = { productId: number; name: string };

/** Round icon buttons in the corner of a product card's photo. */
export function CardListButtons({ productId, name }: Props) {
  const wished = useWishlist().includes(productId);
  const compared = useCompare().includes(productId);
  // Above the card's stretched link, so the buttons get their own clicks.
  const base =
    "relative z-10 flex size-9 cursor-pointer items-center justify-center rounded-full border bg-white/95 shadow-sm backdrop-blur transition-colors";

  return (
    <div className="absolute top-2 right-2 flex flex-col gap-1.5">
      <button
        type="button"
        data-testid="wish-toggle"
        aria-pressed={wished}
        aria-label={`სასურველებში: ${name}`}
        onClick={() => toggleWish(productId)}
        className={`${base} ${wished ? "border-accent/30 text-accent-strong" : "border-line text-muted hover:text-accent-strong"}`}
      >
        <HeartIcon filled={wished} className="size-4.5" />
      </button>
      <button
        type="button"
        data-testid="compare-toggle"
        aria-pressed={compared}
        aria-label={`შედარება: ${name}`}
        onClick={() => toggleCompare(productId)}
        className={`${base} ${compared ? "border-brand bg-brand! text-white" : "border-line text-muted hover:text-brand"}`}
      >
        <CompareIcon className="size-4.5" />
      </button>
    </div>
  );
}

/** Labelled buttons on the product page. */
export function ProductListButtons({ productId }: { productId: number }) {
  const wished = useWishlist().includes(productId);
  const compared = useCompare().includes(productId);
  const base =
    "flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors";

  return (
    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
      <button
        type="button"
        data-testid="product-wish"
        aria-pressed={wished}
        onClick={() => toggleWish(productId)}
        className={`${base} ${wished ? "border-accent/40 bg-accent-strong/5 text-accent-strong" : "border-line bg-white hover:border-faint/70"}`}
      >
        <HeartIcon filled={wished} className="size-4.5 shrink-0" />
        <span className="truncate">{wished ? "სასურველებშია" : "სასურველებში"}</span>
      </button>
      <button
        type="button"
        data-testid="product-compare"
        aria-pressed={compared}
        onClick={() => toggleCompare(productId)}
        className={`${base} ${compared ? "border-brand bg-brand-soft text-brand" : "border-line bg-white hover:border-faint/70"}`}
      >
        <CompareIcon className="size-4.5 shrink-0" />
        <span className="truncate">{compared ? "შედარებაშია" : "შედარება"}</span>
      </button>
    </div>
  );
}

/** Header link to the wishlist with a count. On phones it appears once something is saved. */
export function WishlistLink() {
  const count = useWishlist().length;
  return (
    <Link
      href="/wishlist"
      data-testid="wishlist-link"
      aria-label={count > 0 ? `სასურველები, ${count} პროდუქტი` : "სასურველები"}
      className={`relative size-11 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface ${
        count > 0 ? "flex" : "hidden sm:flex"
      }`}
    >
      <HeartIcon className="size-6" />
      {count > 0 && (
        <span
          data-testid="wishlist-count"
          className="absolute top-0.5 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] leading-none font-bold text-white tabular-nums"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
