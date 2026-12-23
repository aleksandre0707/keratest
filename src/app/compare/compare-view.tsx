"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ApplianceIcon } from "@/components/appliance-icon";
import { setCartOpen, updateCart, useHydrated } from "@/components/cart/store";
import { CartIcon, CloseIcon, CompareIcon } from "@/components/icons";
import { clearCompare, forget, toggleCompare, useCompare } from "@/components/lists/store";
import { useListProducts } from "@/components/lists/use-products";
import { ProductImage } from "@/components/product-image";
import { addToCart } from "@/lib/cart";
import { discountPercent, productName, productPath } from "@/lib/catalog";
import { formatGel } from "@/lib/format";
import { COMPARE_STORAGE_KEY, compareRows, MAX_COMPARE, type CompareProduct } from "@/lib/lists";

const LABEL_CELL =
  "sticky left-0 z-10 w-28 min-w-28 border-r border-line bg-white px-3 py-3 text-left align-top text-[13px] font-semibold text-muted sm:w-44 sm:min-w-44 sm:px-4";
const VALUE_CELL = "min-w-40 px-3 py-3 align-top text-sm break-words sm:min-w-52 sm:px-4";

export function CompareView() {
  const hydrated = useHydrated();
  const ids = useCompare();
  const { products, failed } = useListProducts<CompareProduct>("/api/compare", ids);

  useEffect(() => {
    if (!products) return;
    const found = new Set(products.map((product) => product.id));
    forget(
      COMPARE_STORAGE_KEY,
      ids.filter((id) => !found.has(id)),
    );
  }, [products, ids]);

  if (failed) {
    return (
      <p role="alert" className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
        შედარება ვერ ჩაიტვირთა. გადატვირთეთ გვერდი.
      </p>
    );
  }
  if (!hydrated || !products) {
    return <div aria-hidden="true" className="h-96 animate-shimmer rounded-2xl bg-surface" />;
  }

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-white text-faint">
          <CompareIcon className="size-7" />
        </span>
        <p className="mt-4 text-lg font-bold">შესადარებელი პროდუქტი არ არის</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
          პროდუქტის ბარათზე დააჭირეთ შედარების ღილაკს — ერთდროულად {MAX_COMPARE} პროდუქტამდე
          შეგიძლიათ შეადაროთ.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          კატალოგში გადასვლა
        </Link>
      </div>
    );
  }

  const rows = compareRows(products);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {products.length > 1
            ? "განსხვავებული მნიშვნელობები გამოყოფილია ფერით."
            : "დაამატეთ კიდევ ერთი პროდუქტი, რომ შეადაროთ."}
        </p>
        <button
          type="button"
          onClick={clearCompare}
          className="h-10 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold transition-colors hover:border-faint/70"
        >
          სიის გასუფთავება
        </button>
      </div>

      {/* Scrolls sideways inside its own box on phones; the label column stays put. */}
      <div
        tabIndex={0}
        role="region"
        aria-label="შედარების ცხრილი"
        className="overflow-x-auto rounded-2xl border border-line outline-none focus-visible:border-brand"
      >
        <table data-testid="compare-table" className="w-full border-collapse">
          <thead>
            <tr className="border-b border-line">
              <td className={LABEL_CELL} />
              {products.map((product) => {
                const name = productName(product);
                const discount = discountPercent(product);
                return (
                  <th
                    key={product.id}
                    scope="col"
                    data-testid="compare-product"
                    className={`${VALUE_CELL} text-left font-normal`}
                  >
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => toggleCompare(product.id)}
                        aria-label={`ამოღება: ${name}`}
                        className="absolute -top-1 -right-1 z-10 flex size-8 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-faint transition-colors hover:text-accent-strong"
                      >
                        <CloseIcon className="size-4" />
                      </button>
                      <div className="relative aspect-square w-24 overflow-hidden rounded-xl bg-surface sm:w-32">
                        <ApplianceIcon
                          name={product.icon}
                          className="absolute inset-0 m-auto size-1/3 text-line"
                        />
                        <ProductImage src={product.image_url} alt="" />
                      </div>
                      <Link
                        href={productPath(product)}
                        className="mt-2.5 block text-[15px] leading-snug font-bold hover:text-brand"
                      >
                        {name}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
                        <span
                          className={`text-lg font-extrabold ${discount > 0 ? "text-accent-strong" : ""}`}
                        >
                          {formatGel(product.price)}
                        </span>
                        {discount > 0 && product.old_price && (
                          <s className="text-[13px] text-faint">{formatGel(product.old_price)}</s>
                        )}
                      </p>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.label}
                data-differs={row.differs}
                className="border-b border-line last:border-b-0"
              >
                <th scope="row" className={LABEL_CELL}>
                  {row.label}
                </th>
                {row.values.map((value, index) => (
                  <td
                    key={products[index].id}
                    className={`${VALUE_CELL} ${row.differs ? "bg-brand-soft/60 font-semibold" : ""}`}
                  >
                    {value}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td className={LABEL_CELL} />
              {products.map((product) => (
                <td key={product.id} className={VALUE_CELL}>
                  {product.stock_status === "out" ? (
                    <Link
                      href={`/request?p=${product.id}`}
                      className="text-sm font-semibold text-brand hover:underline"
                    >
                      მოითხოვეთ მოძიება
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        updateCart((cart) => addToCart(cart, product.id));
                        setCartOpen(true);
                      }}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
                    >
                      <CartIcon className="size-4.5" />
                      კალათაში
                    </button>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
