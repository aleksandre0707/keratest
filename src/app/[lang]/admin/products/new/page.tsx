import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EMPTY_PRODUCT } from "@/lib/admin-products";
import { getProductVocabulary } from "@/lib/data/admin-products";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "ახალი პროდუქტი" };

async function NewProduct() {
  const { subs, brands } = await getProductVocabulary();
  return <ProductForm productId={null} initial={EMPTY_PRODUCT} subs={subs} brands={brands} />;
}

export default function NewProductPage() {
  return (
    <>
      <Link href="/admin/products" className="text-sm font-semibold text-brand hover:underline">
        ← პროდუქტები
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        ახალი პროდუქტი
      </h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer h-[40rem] rounded-2xl bg-surface" />
        }
      >
        <NewProduct />
      </Suspense>
    </>
  );
}
