import type { Metadata } from "next";
import { Suspense } from "react";
import { productName } from "@/lib/catalog";
import { getAdminProducts } from "@/lib/data/admin-products";
import { ImportForm } from "./import-form";
import { MarkupForm, type PricedProduct } from "./markup-form";

export const metadata: Metadata = { title: "ფასები და იმპორტი" };

async function Markup() {
  const products = await getAdminProducts();
  const priced: PricedProduct[] = products.flatMap((product) =>
    product.supplierPrice === null
      ? []
      : [
          {
            id: product.id,
            name: productName(product),
            category: product.category,
            price: product.price,
            supplierPrice: product.supplierPrice,
          },
        ],
  );
  // Keyed by the stored prices so the preview starts from fresh figures after an update.
  const version = priced.reduce((sum, product) => sum + product.price, priced.length);
  return <MarkupForm key={version} products={priced} total={products.length} />;
}

export default function AdminPricingPage() {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">ფასები და იმპორტი</h1>
      <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-8">
        <section
          aria-labelledby="markup-title"
          className="min-w-0 rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="markup-title" className="mb-3 text-lg font-extrabold tracking-tight">
            ფასნამატი მომწოდებლის ფასზე
          </h2>
          <Suspense
            fallback={
              <div aria-hidden="true" className="animate-shimmer h-96 rounded-xl bg-surface" />
            }
          >
            <Markup />
          </Suspense>
        </section>
        <section
          aria-labelledby="import-title"
          className="min-w-0 rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="import-title" className="mb-3 text-lg font-extrabold tracking-tight">
            იმპორტი Excel-იდან (CSV)
          </h2>
          <ImportForm />
        </section>
      </div>
    </>
  );
}
