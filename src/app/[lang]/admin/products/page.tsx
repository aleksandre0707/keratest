import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchIcon } from "@/components/icons";
import {
  filterProducts,
  parseProductQuery,
  PRODUCT_VIEWS,
  productListHref,
  type AdminProduct,
} from "@/lib/admin-products";
import { productName } from "@/lib/catalog";
import { getAdminProducts } from "@/lib/data/admin-products";
import { CATEGORIES } from "@/lib/store";
import { QuickRow, type QuickProduct } from "./quick-row";

export const metadata: Metadata = { title: "პროდუქტები" };

type Props = PageProps<"/[lang]/admin/products">;

const CHIP =
  "flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors";
const chip = (active: boolean) =>
  `${CHIP} ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-faint/70"}`;

const categoryName = (id: string) => CATEGORIES.find((category) => category.id === id)?.name ?? id;

function toQuick(product: AdminProduct): QuickProduct {
  const flags = [];
  if (!product.active) flags.push("დამალულია");
  if (!product.imageUrl) flags.push("ფოტოს გარეშე");
  if (!product.description) flags.push("აღწერის გარეშე");
  if (product.specs.length === 0) flags.push("მახასიათებლების გარეშე");
  return {
    id: product.id,
    name: productName(product),
    detail: `№${product.id} · ${categoryName(product.category)} · ${product.sub}`,
    price: product.price,
    oldPrice: product.oldPrice,
    cost: product.cost,
    stockStatus: product.stockStatus,
    active: product.active,
    flags,
  };
}

async function Products({ searchParams }: Pick<Props, "searchParams">) {
  const [products, params] = await Promise.all([getAdminProducts(), searchParams]);
  const query = parseProductQuery(params);
  const shown = filterProducts(products, query);

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <li className="shrink-0">
            <Link
              href={productListHref({ ...query, category: "" })}
              className={chip(!query.category)}
            >
              ყველა კატეგორია
            </Link>
          </li>
          {CATEGORIES.map((category) => (
            <li key={category.id} className="shrink-0">
              <Link
                href={productListHref({ ...query, category: category.id })}
                aria-current={query.category === category.id ? "true" : undefined}
                className={chip(query.category === category.id)}
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
        <form
          action="/admin/products"
          role="search"
          aria-label="პროდუქტების ძებნა ადმინში"
          className="relative lg:w-80"
        >
          {query.category && <input type="hidden" name="cat" value={query.category} />}
          {query.view !== "all" && <input type="hidden" name="view" value={query.view} />}
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-faint" />
          <input
            type="search"
            name="q"
            defaultValue={query.q}
            aria-label="პროდუქტის ძებნა"
            placeholder="ბრენდი, მოდელი, ტიპი"
            className="h-11 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-[15px] outline-none placeholder:text-faint focus:border-brand"
          />
        </form>
      </div>
      <ul className="scrollbar-none -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {PRODUCT_VIEWS.map((view) => (
          <li key={view.id} className="shrink-0">
            <Link
              href={productListHref({ ...query, view: view.id })}
              aria-current={query.view === view.id ? "true" : undefined}
              className={chip(query.view === view.id)}
            >
              {view.label}
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-sm text-muted" data-testid="admin-product-count">
        ნაჩვენებია {shown.length} / {products.length}
      </p>
      {shown.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
          ამ ფილტრით პროდუქტი არ არის.
        </p>
      ) : (
        <div className="mt-3 overflow-hidden rounded-2xl border border-line">
          <div
            aria-hidden="true"
            className="hidden gap-x-3 border-b border-line bg-surface px-5 py-2.5 text-[11px] font-bold tracking-wide text-faint uppercase lg:grid lg:grid-cols-[minmax(0,1fr)_7rem_7rem_9rem_5.5rem_6.5rem]"
          >
            <span>პროდუქტი</span>
            <span>ფასი, ₾</span>
            <span>თვითღირ., ₾</span>
            <span>მარაგი</span>
            <span>საიტზე</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {shown.map((product) => (
              <QuickRow key={product.id} product={toQuick(product)} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export default function AdminProductsPage({ searchParams }: Props) {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">პროდუქტები</h1>
        <Link
          href="/admin/products/new"
          className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          + ახალი პროდუქტი
        </Link>
      </div>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer space-y-3">
            <div className="h-9 w-80 max-w-full rounded-full bg-surface" />
            <div className="h-[32rem] rounded-2xl bg-surface" />
          </div>
        }
      >
        <Products searchParams={searchParams} />
      </Suspense>
    </>
  );
}
