"use client";

import { Link } from "@/components/link";
import { useLocale } from "@/components/locale";
import { useEffect } from "react";
import { useHydrated } from "@/components/cart/store";
import { HeartIcon } from "@/components/icons";
import { forget, useWishlist } from "@/components/lists/store";
import { useListProducts } from "@/components/lists/use-products";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-card";
import type { CatalogProduct } from "@/lib/catalog";
import { WISH_STORAGE_KEY } from "@/lib/lists";
import { Message } from "@/components/message";

export function WishlistView() {
  const hydrated = useHydrated();
  const locale = useLocale();
  const ids = useWishlist();
  const { products, failed } = useListProducts<CatalogProduct>("/api/cart", ids);

  // Products that are no longer sold leave the stored list.
  useEffect(() => {
    if (!products) return;
    const found = new Set(products.map((product) => product.id));
    forget(
      WISH_STORAGE_KEY,
      ids.filter((id) => !found.has(id)),
    );
  }, [products, ids]);

  if (failed) {
    return <Message tone="error">სია ვერ ჩაიტვირთა. გადატვირთეთ გვერდი.</Message>;
  }
  if (!hydrated || !products) return <ProductGridSkeleton count={4} />;

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-white text-faint">
          <HeartIcon className="size-7" />
        </span>
        <p className="mt-4 text-lg font-bold">სია ცარიელია</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
          პროდუქტის ბარათზე დააჭირეთ გულს — პროდუქტი აქ შეინახება და მოგვიანებით ადვილად იპოვით.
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
  return <ProductGrid products={products} heading="h2" locale={locale} />;
}
