import type { Metadata } from "next";
import { Link } from "@/components/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ApplianceIcon } from "@/components/appliance-icon";
import { HomeSlider, type Slide } from "@/components/home-slider";
import { CardIcon, ChevronRightIcon, ShieldIcon, TruckIcon } from "@/components/icons";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-card";
import {
  categoryPath,
  discountPercent,
  productName,
  productPath,
  topDiscounts,
  type CatalogProduct,
} from "@/lib/catalog";
import { MAX_ACTIVE_SLIDES } from "@/lib/admin-slides";
import { getActiveProducts, getActiveSlides } from "@/lib/data/catalog";
import { formatGel } from "@/lib/format";
import { jsonLdScript } from "@/lib/product";
import { languageAlternates, storeJsonLd, websiteJsonLd } from "@/lib/seo";
import type { Dict } from "@/lib/i18n/dict";
import type { Locale } from "@/lib/i18n/locale";
import { getDict, getLocale } from "@/lib/i18n/server";
import { noteText, subName } from "@/lib/i18n/terms";
import { CATEGORIES, SITE_URL, categoryText } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: languageAlternates("/", await getLocale()) };
}

const perks = (t: Dict) => [
  { icon: ShieldIcon, text: t.home.perkWarranty },
  { icon: TruckIcon, text: t.home.perkDelivery },
  { icon: CardIcon, text: t.home.perkPayment },
];

const SLIDE_COUNT = 3;
const POPULAR_COUNT = 6;
/** Same box as the slider, so nothing moves when the offers arrive. */
const SLIDER_BOX = "h-[25.5rem] rounded-2xl bg-surface lg:h-[21.5rem]";

/** The offers are real products: the deepest discounts, or simply what is in stock. */
function pickSlides(products: readonly CatalogProduct[], locale: Locale): Slide[] {
  const deals = topDiscounts(products, SLIDE_COUNT);
  const picked =
    deals.length > 0
      ? deals
      : products.filter((p) => p.stock_status !== "out").slice(0, SLIDE_COUNT);
  return picked.map((p) => {
    const discount = discountPercent(p);
    return {
      id: p.id,
      href: productPath(p),
      label: subName(p.sub, locale),
      title: productName(p),
      note: noteText(p.note, locale),
      price: formatGel(p.price),
      oldPrice: discount > 0 && p.old_price ? formatGel(p.old_price) : null,
      discount,
      image: p.image_url,
    };
  });
}

/** Sub-categories with the most products, each linked to its filtered listing. */
function popularSubs(products: readonly CatalogProduct[]) {
  const subs = new Map<string, { sub: string; category: string; icon: string; count: number }>();
  for (const p of products) {
    if (!p.sub) continue;
    const key = `${p.category}/${p.sub}`;
    const entry = subs.get(key);
    if (entry) entry.count += 1;
    else subs.set(key, { sub: p.sub, category: p.category, icon: p.icon, count: 1 });
  }
  return [...subs.values()].sort((a, b) => b.count - a.count).slice(0, POPULAR_COUNT);
}

async function CategoryMenu() {
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  return (
    <nav
      aria-label={t.home.categoryList}
      className="hidden flex-col overflow-hidden rounded-2xl border border-line lg:flex"
    >
      <p className="px-5 py-3.5 text-xs font-semibold tracking-[0.08em] text-muted">
        {t.common.categories}
      </p>
      {CATEGORIES.map((category) => (
        <Link
          key={category.id}
          href={categoryPath(category.id)}
          className="group flex flex-1 items-center gap-3 border-t border-line px-5 text-[15px] font-medium transition-colors hover:bg-brand-soft"
        >
          <ApplianceIcon name={category.icon} className="size-5 shrink-0 text-brand" />
          <span className="flex-1">{categoryText(category, locale).name}</span>
          <ChevronRightIcon className="size-4 text-brand transition-transform group-hover:translate-x-0.5" />
        </Link>
      ))}
    </nav>
  );
}

async function HomeOffers() {
  // Prices and stock are live data: resolved per request, not at build time.
  await connection();
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  // The admin's own slides win; without any, the offers are picked from the catalogue.
  const own = await getActiveSlides(MAX_ACTIVE_SLIDES);
  const slides: Slide[] =
    own.length > 0
      ? own.map((slide) => ({
          id: slide.id,
          href: slide.href,
          label: slide.label,
          title: slide.title,
          note: slide.note,
          price: "",
          oldPrice: null,
          discount: 0,
          image: slide.image_url,
        }))
      : pickSlides(await getActiveProducts(), locale);
  if (slides.length === 0) {
    return (
      <div className={`flex flex-col items-start justify-center px-5 lg:px-12 ${SLIDER_BOX}`}>
        <p className="text-2xl font-bold tracking-tight lg:text-[2rem]">{t.store.tagline}</p>
        <p className="mt-2 text-muted">{t.home.soon}</p>
      </div>
    );
  }
  return <HomeSlider slides={slides} />;
}

async function HomeCatalog() {
  await connection();
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  const products = await getActiveProducts();
  const popular = popularSubs(products);
  const deals = topDiscounts(products, 8);

  return (
    <>
      {popular.length > 0 && (
        <section aria-labelledby="popular-title">
          <h2 id="popular-title" className="sr-only">
            {t.home.popular}
          </h2>
          <ul className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:grid-cols-6">
            {popular.map((item) => (
              <li key={`${item.category}/${item.sub}`}>
                <Link
                  href={`${categoryPath(item.category as (typeof CATEGORIES)[number]["id"])}?sub=${encodeURIComponent(item.sub)}`}
                  data-testid="popular-tile"
                  className="group flex h-28 flex-col items-center justify-center gap-2 rounded-xl border border-line px-1.5 text-center transition-colors hover:border-brand/45"
                >
                  {/* Pale at rest, stronger on hover — never a solid block. */}
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand/75 transition-colors group-hover:bg-brand/15 group-hover:text-brand">
                    <ApplianceIcon name={item.icon} className="size-6" />
                  </span>
                  <span className="line-clamp-2 text-xs leading-tight font-medium sm:text-[13px]">
                    {subName(item.sub, locale)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deals.length > 0 && (
        <section aria-labelledby="deals-title" className="mt-12 sm:mt-14">
          <h2
            id="deals-title"
            className="scroll-mt-24 text-xl font-bold tracking-tight sm:text-2xl"
          >
            {t.home.deals}
          </h2>
          <div className="mt-5">
            <ProductGrid products={deals} locale={locale} />
          </div>
        </section>
      )}
    </>
  );
}

function HomeCatalogFallback() {
  return (
    <div aria-hidden="true">
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:grid-cols-6">
        {Array.from({ length: POPULAR_COUNT }, (_, i) => (
          <div key={i} className="h-28 animate-shimmer rounded-xl bg-surface" />
        ))}
      </div>
      <div className="mt-12 sm:mt-14">
        <div className="mb-5 h-8 w-48 animate-shimmer rounded-lg bg-surface" />
        <ProductGridSkeleton count={4} />
      </div>
    </div>
  );
}

export default async function HomePage() {
  const t = await getDict();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([storeJsonLd(SITE_URL), websiteJsonLd(SITE_URL)]),
        }}
      />
      <div className="container-page pt-4 pb-12 sm:pt-6 sm:pb-16">
        <h1 className="sr-only">
          {t.store.name} — {t.store.tagline}
        </h1>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <CategoryMenu />
          <Suspense fallback={<div className={`animate-shimmer ${SLIDER_BOX}`} />}>
            <HomeOffers />
          </Suspense>
        </div>

        <ul className="flex flex-col gap-x-10 gap-y-2 py-5 text-[13px] font-medium text-muted sm:flex-row sm:flex-wrap sm:justify-center sm:py-6">
          {perks(t).map((perk) => (
            <li key={perk.text} className="flex items-center gap-2">
              <perk.icon className="size-4.5 shrink-0 text-brand" />
              {perk.text}
            </li>
          ))}
        </ul>

        <Suspense fallback={<HomeCatalogFallback />}>
          <HomeCatalog />
        </Suspense>
      </div>
    </>
  );
}
