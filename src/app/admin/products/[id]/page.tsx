import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { productToFields } from "@/lib/admin-products";
import { productName, productPath } from "@/lib/catalog";
import { getAdminProduct, getProductVocabulary } from "@/lib/data/admin-products";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "პროდუქტის რედაქტირება" };

type Props = PageProps<"/admin/products/[id]">;

const NOTICES: Record<string, { text: string; tone: string }> = {
  new: { text: "პროდუქტი დაემატა.", tone: "bg-ok-soft text-ok" },
  partial: {
    text: "პროდუქტი დაემატა, მაგრამ თვითღირებულება ან მომწოდებლის ფასი ვერ შეინახა — შეავსეთ და შეინახეთ თავიდან.",
    tone: "bg-wait-soft text-wait",
  },
};

async function Editor({ params, searchParams }: Props) {
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  const id = /^\d{1,12}$/.test(rawId) ? Number(rawId) : 0;
  const [product, vocabulary] = await Promise.all([
    id > 0 ? getAdminProduct(id) : null,
    getProductVocabulary(),
  ]);
  if (!product) notFound();

  const notice = typeof query.saved === "string" ? NOTICES[query.saved] : undefined;

  return (
    <>
      <div className="mt-2 mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight break-words sm:text-3xl">
          {productName(product)}
        </h1>
        <p className="text-sm text-muted">
          №{product.id}
          {" · "}
          {product.active ? (
            <Link href={productPath(product)} className="font-semibold text-brand hover:underline">
              საიტზე ნახვა →
            </Link>
          ) : (
            "დამალულია, საიტზე არ ჩანს"
          )}
        </p>
      </div>
      {notice && (
        <p
          role="status"
          className={`mb-5 rounded-xl px-3.5 py-3 text-sm font-semibold ${notice.tone}`}
        >
          {notice.text}
        </p>
      )}
      <ProductForm
        productId={product.id}
        initial={productToFields(product)}
        subs={vocabulary.subs}
        brands={vocabulary.brands}
      />
    </>
  );
}

export default function EditProductPage(props: Props) {
  return (
    <>
      <Link href="/admin/products" className="text-sm font-semibold text-brand hover:underline">
        ← პროდუქტები
      </Link>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer mt-3 space-y-5">
            <div className="h-9 w-72 max-w-full rounded-lg bg-surface" />
            <div className="h-[40rem] rounded-2xl bg-surface" />
          </div>
        }
      >
        <Editor {...props} />
      </Suspense>
    </>
  );
}
