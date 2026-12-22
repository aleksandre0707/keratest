"use client";

import { useEffect } from "react";
import { EMPTY_CART } from "@/lib/cart";
import { updateCart } from "@/components/cart/store";

const LAST_ORDER_KEY = "kera-last-order";

/**
 * Empties the cart once, right after its order was placed. Remembering the
 * order number makes this safe to re-run: reloading or coming back to this
 * page later never wipes a cart the visitor has started since.
 */
export function ClearCartAfterOrder({ number }: { number: string }) {
  useEffect(() => {
    try {
      if (window.localStorage.getItem(LAST_ORDER_KEY) === number) return;
      window.localStorage.setItem(LAST_ORDER_KEY, number);
    } catch {
      return;
    }
    updateCart(() => EMPTY_CART);
  }, [number]);

  return null;
}
