"use client";

import { cartCount } from "@/lib/cart";
import { fmt } from "@/lib/i18n/format";
import { CartIcon } from "../icons";
import { useUi } from "../locale";
import { setCartOpen, useCart } from "./store";

/** Header button that opens the cart panel and shows how many items it holds. */
export function CartButton() {
  const count = cartCount(useCart());
  const ui = useUi();

  return (
    <button
      type="button"
      onClick={() => setCartOpen(true)}
      aria-haspopup="dialog"
      aria-label={count > 0 ? fmt(ui.cartCount, { n: count }) : ui.cart}
      data-testid="cart-button"
      className="relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface"
    >
      <CartIcon className="size-6" />
      {count > 0 && (
        <span
          data-testid="cart-count"
          className="absolute top-0.5 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-strong px-1 text-[11px] leading-none font-bold text-white tabular-nums"
        >
          {count}
        </span>
      )}
    </button>
  );
}
