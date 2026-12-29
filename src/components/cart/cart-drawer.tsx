"use client";

import { Link } from "@/components/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  freeDeliveryProgress,
  linesCount,
  linesSubtotal,
  orderableLines,
  removeFromCart,
  setQuantity,
  type CartLine,
  type DeliveryRates,
} from "@/lib/cart";
import { productName, productPath } from "@/lib/catalog";
import { formatGel } from "@/lib/format";
import { fmt } from "@/lib/i18n/format";
import { noteText, subName } from "@/lib/i18n/terms";
import { useLocale, useUi } from "../locale";
import { ApplianceIcon } from "../appliance-icon";
import { CartIcon, CheckIcon, CloseIcon, TrashIcon } from "../icons";
import { ProductImage } from "../product-image";
import { Quantity } from "./quantity";
import { setCartOpen, updateCart, useCart, useCartOpen, useCartView } from "./store";
import { Message } from "@/components/message";

function FreeDeliveryBar({ subtotal, rates }: { subtotal: number; rates: DeliveryRates }) {
  const { remaining, percent } = freeDeliveryProgress(subtotal, rates);
  const ui = useUi();
  if (remaining === 0) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-ok-soft px-3.5 py-2.5 text-sm font-semibold text-ok">
        <CheckIcon className="size-4" />
        {ui.freeDelivery}
      </p>
    );
  }
  return (
    <div className="rounded-xl bg-surface px-3.5 py-3">
      <p className="text-sm text-muted">
        {ui.toFreeDelivery}{" "}
        <span className="font-semibold text-ink tabular-nums">{formatGel(remaining)}</span>
      </p>
      <div
        role="progressbar"
        aria-label={ui.toFreeDeliveryLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
      >
        <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function Line({ line, onNavigate }: { line: CartLine; onNavigate: () => void }) {
  const { product, qty } = line;
  const name = productName(product);
  const ui = useUi();
  const locale = useLocale();

  return (
    <li data-testid="cart-line" className="flex gap-3 py-4">
      <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-line bg-surface">
        <ApplianceIcon name={product.icon} className="absolute inset-0 m-auto size-1/3 text-line" />
        <ProductImage src={product.image_url} alt="" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={productPath(product)}
            onClick={onNavigate}
            className="text-sm leading-snug font-semibold break-words hover:text-brand"
          >
            {name}
          </Link>
          <button
            type="button"
            onClick={() => updateCart((cart) => removeFromCart(cart, product.id))}
            aria-label={fmt(ui.remove, { name })}
            className="-mt-1.5 -mr-1.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-faint transition-colors hover:bg-surface hover:text-accent-strong"
          >
            <TrashIcon className="size-4.5" />
          </button>
        </div>
        <p className="truncate text-[13px] text-muted">
          {subName(product.sub, locale)}
          {product.note && ` · ${noteText(product.note, locale)}`}
        </p>

        {line.unavailable ? (
          <p className="mt-auto pt-2 text-[13px] font-semibold text-accent-strong">
            {ui.soldOutSkipped}
          </p>
        ) : (
          <div className="mt-auto flex items-center justify-between gap-2 pt-2">
            <Quantity
              value={qty}
              label={name}
              onChange={(value) => updateCart((cart) => setQuantity(cart, product.id, value))}
            />
            <span className="text-[15px] font-bold tabular-nums">{formatGel(line.total)}</span>
          </div>
        )}
      </div>
    </li>
  );
}

/** Slide-in cart panel. A native modal dialog, so focus and Escape are handled by the browser. */
export function CartDrawer() {
  const open = useCartOpen();
  const dialog = useRef<HTMLDialogElement>(null);
  const cart = useCart();
  const view = useCartView(cart, open);
  const pathname = usePathname();
  const ui = useUi();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  // Following a link inside the panel should not leave it covering the new page.
  useEffect(() => setCartOpen(false), [pathname]);

  const close = () => setCartOpen(false);
  const orderable = orderableLines(view.lines);
  const subtotal = linesSubtotal(orderable);
  const empty = Object.keys(cart).length === 0;

  return (
    <dialog
      ref={dialog}
      onClose={close}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === event.currentTarget) close();
      }}
      aria-labelledby="cart-title"
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-[27rem] bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/45 open:animate-slide-in"
    >
      <div className="flex h-full flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <h2 id="cart-title" className="text-lg font-extrabold tracking-tight">
            {ui.cart}
            {!empty && !view.loading && (
              <span className="ml-2 text-sm font-semibold text-faint tabular-nums">
                {linesCount(view.lines)}
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label={ui.close}
            className="-mr-2 flex size-10 cursor-pointer items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        {empty ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-surface text-faint">
              <CartIcon className="size-7" />
            </span>
            <p className="mt-4 text-base font-bold">{ui.cartEmpty}</p>
            <p className="mt-1 text-sm text-muted">{ui.cartEmptyHint}</p>
            <button
              type="button"
              onClick={close}
              className="mt-6 inline-flex h-11 cursor-pointer items-center rounded-xl bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
            >
              {ui.keepShopping}
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {view.failed && <Message tone="error">{ui.cartFailed}</Message>}
              {view.delivery && view.lines.length > 0 && (
                <FreeDeliveryBar subtotal={subtotal} rates={view.delivery} />
              )}
              {view.loading && view.lines.length === 0 ? (
                <div aria-hidden="true" className="animate-shimmer space-y-4 py-4">
                  {Object.keys(cart).map((id) => (
                    <div key={id} className="flex gap-3">
                      <div className="size-20 rounded-xl bg-surface" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-4 w-4/5 rounded bg-surface" />
                        <div className="h-3 w-1/2 rounded bg-surface" />
                        <div className="h-7 w-24 rounded-lg bg-surface" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {view.lines.map((line) => (
                    <Line key={line.product.id} line={line} onNavigate={close} />
                  ))}
                </ul>
              )}
            </div>

            <footer
              className="shrink-0 border-t border-line px-5 pt-4"
              style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
            >
              <p className="flex items-baseline justify-between">
                <span className="text-sm text-muted">{ui.products}</span>
                <span data-testid="cart-subtotal" className="text-xl font-extrabold tabular-nums">
                  {formatGel(subtotal)}
                </span>
              </p>
              {view.delivery && freeDeliveryProgress(subtotal, view.delivery).remaining > 0 && (
                <p className="mt-0.5 text-[13px] text-faint">{ui.deliveryAtCheckout}</p>
              )}
              {orderable.length > 0 ? (
                <Link
                  href="/checkout"
                  onClick={close}
                  className="mt-3.5 flex h-13 items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark"
                >
                  {ui.checkout}
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="mt-3.5 flex h-13 items-center justify-center rounded-xl bg-surface text-[15px] font-semibold text-faint"
                >
                  {ui.checkout}
                </span>
              )}
              <button
                type="button"
                onClick={close}
                className="mt-1.5 h-11 w-full cursor-pointer rounded-xl text-sm font-semibold text-muted transition-colors hover:text-ink"
              >
                {ui.keepShopping}
              </button>
              <p className="pb-1 text-center text-[13px] text-muted">
                {ui.bulkLead}{" "}
                <Link
                  href="/request?from=cart"
                  onClick={close}
                  className="font-semibold text-brand hover:underline"
                >
                  {ui.bulkLink}
                </Link>
              </p>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
