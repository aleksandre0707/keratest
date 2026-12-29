"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { margin, parseMoney, STOCK_OPTIONS } from "@/lib/admin-products";
import { formatGel } from "@/lib/format";
import { quickSaveProduct, type QuickState } from "./actions";
import { Message } from "@/components/message";

export type QuickProduct = {
  id: number;
  name: string;
  detail: string;
  price: number;
  oldPrice: number | null;
  cost: number | null;
  stockStatus: string;
  active: boolean;
  flags: string[];
};

const INPUT =
  "h-10 w-full min-w-0 rounded-lg border border-line bg-white px-2.5 text-sm tabular-nums outline-none focus:border-brand";

/** One product in the list: open it, or change the everyday figures in place. */
export function QuickRow({ product }: { product: QuickProduct }) {
  const [state, action, pending] = useActionState<QuickState, FormData>(quickSaveProduct, {});
  const [price, setPrice] = useState(String(product.price));
  const [cost, setCost] = useState(product.cost === null ? "" : String(product.cost));
  const [dirty, setDirty] = useState(false);

  const earned = margin(
    parseMoney(price.trim()) ?? 0,
    cost.trim() ? parseMoney(cost.trim()) : null,
  );
  const label = (text: string) => `${text}: ${product.name}`;
  const justSaved = !!state.saved && !dirty && !pending;

  return (
    <li data-testid="admin-product" data-active={product.active} className="px-4 py-3.5 sm:px-5">
      <form
        action={action}
        onChange={() => setDirty(true)}
        onSubmit={() => setDirty(false)}
        className="grid gap-x-3 gap-y-2.5 lg:grid-cols-[minmax(0,1fr)_7rem_7rem_9rem_5.5rem_6.5rem] lg:items-center"
      >
        <input type="hidden" name="id" value={product.id} />
        <div className="min-w-0">
          <Link
            href={`/admin/products/${product.id}`}
            className="font-semibold break-words hover:text-brand hover:underline"
          >
            {product.name}
          </Link>
          <p className="text-[13px] break-words text-muted">
            {product.detail}
            {product.oldPrice !== null && ` · ძველი ${formatGel(product.oldPrice)}`}
            {earned && (
              <span
                data-testid="product-margin"
                className={earned.gel < 0 ? "text-accent-strong" : "text-ok"}
              >
                {" · "}მოგება {formatGel(earned.gel)} ({earned.percent}%)
              </span>
            )}
          </p>
          {product.flags.length > 0 && (
            <p className="mt-1 flex flex-wrap gap-1.5">
              {product.flags.map((flag) => (
                <span
                  key={flag}
                  className="rounded bg-wait-soft px-1.5 py-0.5 text-[11px] font-bold text-wait"
                >
                  {flag}
                </span>
              ))}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 lg:contents">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-faint lg:sr-only">
              ფასი, ₾
            </span>
            <input
              name="price"
              inputMode="decimal"
              autoComplete="off"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              aria-label={label("ფასი")}
              className={INPUT}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-faint lg:sr-only">
              თვითღირებულება, ₾
            </span>
            <input
              name="cost"
              inputMode="decimal"
              autoComplete="off"
              value={cost}
              onChange={(event) => setCost(event.target.value)}
              placeholder="—"
              aria-label={label("თვითღირებულება")}
              className={INPUT}
            />
          </label>
        </div>

        <div className="flex items-center gap-2.5 lg:contents">
          <select
            name="stock_status"
            defaultValue={product.stockStatus}
            aria-label={label("მარაგი")}
            className={`${INPUT} flex-1 lg:flex-none`}
          >
            {STOCK_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              name="active"
              defaultChecked={product.active}
              aria-label={label("ჩანს საიტზე")}
              className="size-4.5 accent-brand"
            />
            ჩანს
          </label>
          <button
            type="submit"
            disabled={pending || !dirty}
            aria-label={label(justSaved ? "შენახულია" : "შენახვა")}
            className="h-10 shrink-0 cursor-pointer rounded-lg bg-brand px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-surface disabled:text-faint"
          >
            {pending ? "…" : justSaved ? "✓ შენახულია" : "შენახვა"}
          </button>
        </div>
        {state.error && !pending && (
          <Message tone="error" variant="inline" className="lg:col-span-full">
            {state.error}
          </Message>
        )}
      </form>
    </li>
  );
}
