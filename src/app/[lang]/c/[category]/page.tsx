import type { Metadata } from "next";
import { Link } from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogListing, CatalogListingSkeleton } from "@/components/catalog-listing";
import { ChevronRightIcon } from "@/components/icons";
import { ProductGridSkeleton } from "@/components/product-card";
import { buildCategoryView, categoryPath, isCategoryId, parseCatalogQuery } from "@/lib/catalog";
import { getActiveProducts } from "@/lib/data/catalog";
import { jsonLdScript } from "@/lib/product";
import { breadcrumbJsonLd, languageAlternates, productListJsonLd } from "@/lib/seo";
import { fmt } from "@/lib/i18n/format";
import { getDict, getLocale } from "@/lib/i18n/server";
import { CATEGORIES, CATEGORY_IDS, SITE_URL, categoryText, type CategoryId } from "@/lib/store";

type Props = PageProps<"/[lang]/c/[category]">;

export function generateStaticParams() {
  return CATEGORY_IDS.map((category) => ({ category }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: id } = await params;
  const category = CATEGORIES.find((c) => c.id === id);
  if (!category) return {};
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const text = categoryText(category, locale);
  return {
    title: text.name,
    description: fmt(t.catalog.categoryDescription, text),
    alternates: languageAlternates(categoryPath(category.id), locale),
  };
}

async function CategoryResults({
  category,
  searchParams,
}: {
  category: CategoryId;
  searchParams: Props["searchParams"];
}) {
  const rawQuery = parseCatalogQuery(await searchParams);
  const view = buildCategoryView(await getActiveProducts(), category, rawQuery);

  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const { name } = categoryText(
    CATEGORIES.find((c) => c.id === category)!,
    locale,
  );
  const structured = [
    breadcrumbJsonLd(
      [
        { name: t.common.home, path: "/" },
        { name, path: categoryPath(category) },
      ],
      SITE_URL,
    ),
    productListJsonLd(view.products, SITE_URL),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(structured) }}
      />
      <CatalogListing
        basePath={categoryPath(category)}
        query={view.query}
        products={view.products}
        subs={view.subs}
        brands={view.brands}
      />
    </>
  );
}

async function CategoryBody({ params, searchParams }: Props) {
  const { category: id } = await params;
  if (!isCategoryId(id)) notFound();
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const category = categoryText(
    CATEGORIES.find((c) => c.id === id)!,
    locale,
  );

  return (
    <>
      <nav aria-label={t.common.breadcrumb} className="text-[13px] text-muted">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-brand">
              {t.common.home}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRightIcon className="size-3.5 text-faint" />
          </li>
          <li aria-current="page" className="font-semibold text-ink">
            {category.name}
          </li>
        </ol>
      </nav>

      <header className="mt-3 mb-6 sm:mb-8">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{category.name}</h1>
        <p className="mt-1.5 text-sm text-muted sm:text-base">{category.blurb}</p>
      </header>

      <Suspense fallback={<ResultsSkeleton />}>
        <CategoryResults category={id} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function ResultsSkeleton() {
  return (
    <div className="space-y-5">
      <CatalogListingSkeleton />
      <ProductGridSkeleton />
    </div>
  );
}

function PageSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="h-4 w-40 rounded bg-surface" />
      <div className="mt-3 mb-6 sm:mb-8">
        <div className="h-8 w-64 rounded-lg bg-surface sm:h-10" />
        <div className="mt-2.5 h-4 w-72 max-w-full rounded bg-surface" />
      </div>
      <ResultsSkeleton />
    </div>
  );
}

export default function CategoryPage(props: Props) {
  // The four known categories are prerendered with their heading in the static
  // shell; the outer boundary only shows when the category is not known yet.
  return (
    <div className="container-page py-6 sm:py-10">
      <Suspense fallback={<PageSkeleton />}>
        <CategoryBody {...props} />
      </Suspense>
    </div>
  );
}
