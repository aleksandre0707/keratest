import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogListing, CatalogListingSkeleton } from "@/components/catalog-listing";
import { ProductGridSkeleton } from "@/components/product-card";
import { filterProducts, parseCatalogQuery, searchProducts, sortProducts } from "@/lib/catalog";
import { getActiveProducts } from "@/lib/data/catalog";

type Props = PageProps<"/search">;

export const metadata: Metadata = {
  title: "ძებნა",
  // Result pages are infinite URL variations of the same catalogue.
  robots: { index: false, follow: true },
};

async function SearchResults({ searchParams }: { searchParams: Props["searchParams"] }) {
  // Search covers the whole catalogue, so type and brand filters do not apply.
  const query = { ...parseCatalogQuery(await searchParams), sub: "", brand: "" };

  if (!query.q) {
    return (
      <>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">ძებნა</h1>
        <p className="mt-3 text-muted">
          ჩაწერეთ ბრენდი, მოდელი ან ტექნიკის ტიპი ზედა საძიებო ველში — მაგალითად „მაცივარი“ ან
          „Beko“.
        </p>
      </>
    );
  }

  const matches = searchProducts(await getActiveProducts(), query.q);
  const products = sortProducts(filterProducts(matches, { inStock: query.inStock }), query.sort);

  return (
    <>
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight break-words sm:mb-8 sm:text-4xl">
        <span className="text-muted">ძებნა:</span> „{query.q}“
      </h1>
      <CatalogListing basePath="/search" query={query} products={products} />
    </>
  );
}

export default function SearchPage({ searchParams }: Props) {
  return (
    <div className="container-page py-6 sm:py-10">
      <Suspense
        fallback={
          <div className="space-y-5">
            <div className="h-10 w-72 max-w-full animate-shimmer rounded-lg bg-surface" />
            <CatalogListingSkeleton />
            <ProductGridSkeleton />
          </div>
        }
      >
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
