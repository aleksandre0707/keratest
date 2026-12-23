"use client";

import { useActionState, useState } from "react";
import { markupPrice } from "@/lib/admin-import";
import { formatGel } from "@/lib/format";
import { CATEGORIES } from "@/lib/store";
import { applyMarkup, type MarkupState } from "./actions";

export type PricedProduct = {
  id: number;
  name: string;
  category: string;
  price: number;
  supplierPrice: number;
};

const CONTROL =
  "h-12 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none focus:border-brand";
const PREVIEW_ROWS = 50;

const number = (text: string) => {
  const value = Number(text.trim().replace(",", "."));
  return Number.isFinite(value) ? value : 0;
};

export function MarkupForm({ products, total }: { products: PricedProduct[]; total: number }) {
  const [state, action, pending] = useActionState<MarkupState, FormData>(applyMarkup, {});
  const [category, setCategory] = useState("");
  const [percent, setPercent] = useState("0");
  const [fixed, setFixed] = useState("0");
  const [round9, setRound9] = useState(true);
  const [confirmed, setConfirmed] = useState(false);

  const markup = { percent: number(percent), fixed: number(fixed), round9 };
  const affected = products
    .filter((product) => !category || product.category === category)
    .map((product) => ({ ...product, next: markupPrice(product.supplierPrice, markup) }));
  const changing = affected.filter((product) => product.next !== product.price).length;

  return (
    <form action={action} onChange={() => setConfirmed(false)} className="space-y-4">
      <p className="text-[13px] leading-relaxed text-muted">
        საიტის ფასი = მომწოდებლის ფასი + % + ფიქსირებული ₾. ეხება მხოლოდ პროდუქტებს, რომლებსაც
        მომწოდებლის ფასი აქვთ ({products.length} / {total}).
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="markup-category" className="mb-1.5 block text-sm font-semibold">
            კატეგორია
          </label>
          <select
            id="markup-category"
            name="category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={CONTROL}
          >
            <option value="">ყველა</option>
            {CATEGORIES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="markup-percent" className="mb-1.5 block text-sm font-semibold">
            ნამატი, %
          </label>
          <input
            id="markup-percent"
            name="percent"
            inputMode="decimal"
            autoComplete="off"
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
            className={CONTROL}
          />
        </div>
        <div>
          <label htmlFor="markup-fixed" className="mb-1.5 block text-sm font-semibold">
            + ფიქსირებული, ₾
          </label>
          <input
            id="markup-fixed"
            name="fixed"
            inputMode="decimal"
            autoComplete="off"
            value={fixed}
            onChange={(event) => setFixed(event.target.value)}
            className={CONTROL}
          />
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-2.5 text-[15px]">
        <input
          type="checkbox"
          name="round9"
          checked={round9}
          onChange={(event) => setRound9(event.target.checked)}
          className="size-5 accent-brand"
        />
        დამრგვალება …9-ზე (მაგ.: 579)
      </label>

      {affected.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-center text-sm text-muted">
          ამ კატეგორიაში მომწოდებლის ფასი არცერთ პროდუქტს არ აქვს.
        </p>
      ) : (
        <>
          <div
            role="region"
            aria-label="ახალი ფასების ცხრილი"
            tabIndex={0}
            className="max-h-80 overflow-auto rounded-xl border border-line"
          >
            <table className="w-full table-fixed text-[13px] tabular-nums sm:text-sm">
              <thead className="sticky top-0 bg-surface text-left text-[11px] font-bold tracking-wide text-faint uppercase">
                <tr>
                  <th className="px-2 py-2 sm:px-3">პროდუქტი</th>
                  <th className="w-[4.6rem] px-2 py-2 text-right sm:w-24 sm:px-3">მომწ.</th>
                  <th className="w-[4.6rem] px-2 py-2 text-right sm:w-24 sm:px-3">ახლა</th>
                  <th className="w-[4.6rem] px-2 py-2 text-right sm:w-24 sm:px-3">ახალი</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {affected.slice(0, PREVIEW_ROWS).map((product) => (
                  <tr key={product.id} data-testid="markup-row">
                    <td className="px-2 py-2 break-words sm:px-3">{product.name}</td>
                    <td className="px-2 py-2 text-right sm:px-3 whitespace-nowrap text-muted">
                      {formatGel(product.supplierPrice)}
                    </td>
                    <td className="px-2 py-2 text-right sm:px-3 whitespace-nowrap">
                      {formatGel(product.price)}
                    </td>
                    <td
                      className={`px-2 py-2 text-right sm:px-3 font-bold whitespace-nowrap ${
                        product.next > product.price
                          ? "text-ok"
                          : product.next < product.price
                            ? "text-accent-strong"
                            : "text-muted"
                      }`}
                    >
                      {formatGel(product.next)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted" data-testid="markup-summary">
            ფასი შეიცვლება {changing} პროდუქტზე ({affected.length}-დან)
            {affected.length > PREVIEW_ROWS && ` · ნაჩვენებია პირველი ${PREVIEW_ROWS}`}.
          </p>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-wait-soft p-3.5 text-sm">
            <input
              type="checkbox"
              name="confirm"
              checked={confirmed}
              onChange={(event) => {
                // Not a change to the numbers: keep the tick the form-level handler would clear.
                event.stopPropagation();
                setConfirmed(event.target.checked);
              }}
              className="mt-0.5 size-5 shrink-0 accent-brand"
            />
            <span>
              ვადასტურებ: მაღაზიის ფასები ამ გამოთვლით შეიცვლება. ძველი ფასების აღდგენა ღილაკით ვერ
              მოხდება.
            </span>
          </label>
          <button
            type="submit"
            disabled={pending || !confirmed}
            className="h-12 cursor-pointer rounded-xl bg-brand px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "ახლდება…" : "ფასების განახლება"}
          </button>
        </>
      )}

      {state.error && !pending && (
        <p role="alert" className="text-sm text-accent-strong">
          {state.error}
        </p>
      )}
      {state.changed !== undefined && !pending && (
        <p
          role="status"
          className="rounded-xl bg-ok-soft px-3.5 py-3 text-sm font-semibold text-ok"
        >
          განახლდა {state.changed} პროდუქტის ფასი.
        </p>
      )}
    </form>
  );
}
