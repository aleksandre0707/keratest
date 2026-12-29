"use client";

import { useEffect, useState } from "react";
import { addToCart } from "@/lib/cart";
import { fmt } from "@/lib/i18n/format";
import { CartIcon, CheckIcon } from "../icons";
import { useUi } from "../locale";
import { Quantity } from "./quantity";
import { setCartOpen, updateCart } from "./store";

/** Product page: choose a quantity, add, and see the cart open as confirmation. */
export function AddToCart({ productId, name }: { productId: number; name: string }) {
  const [qty, setQty] = useState(1);
  const ui = useUi();

  return (
    <div className="flex gap-2.5">
      <Quantity value={qty} onChange={setQty} label={name} size="lg" />
      <button
        type="button"
        data-testid="add-to-cart"
        onClick={() => {
          updateCart((cart) => addToCart(cart, productId, qty));
          setQty(1);
          setCartOpen(true);
        }}
        className="inline-flex h-13 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-brand px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark"
      >
        <CartIcon className="size-5 shrink-0" />
        <span className="truncate">{ui.addToCart}</span>
      </button>
    </div>
  );
}

/**
 * Card button: adds one without leaving the listing. The header count updates
 * and the button confirms briefly, so browsing is not interrupted by the panel.
 */
export function QuickAdd({ productId, name }: { productId: number; name: string }) {
  const [added, setAdded] = useState(false);
  const ui = useUi();

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 1600);
    return () => window.clearTimeout(timer);
  }, [added]);

  return (
    <button
      type="button"
      data-testid="quick-add"
      onClick={() => {
        updateCart((cart) => addToCart(cart, productId));
        setAdded(true);
      }}
      aria-label={fmt(added ? ui.addedToCart : ui.addToCartNamed, { name })}
      aria-live="polite"
      // Above the card's stretched link, so it gets its own clicks.
      className={`relative z-10 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
        added
          ? "border-ok bg-ok text-white"
          : "border-line bg-white text-ink hover:border-brand hover:bg-brand hover:text-white"
      }`}
    >
      {added ? <CheckIcon className="size-5" /> : <CartIcon className="size-5" />}
    </button>
  );
}
