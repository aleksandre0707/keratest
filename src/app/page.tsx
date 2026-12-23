import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ApplianceIcon } from "@/components/appliance-icon";
import { CardIcon, ChevronRightIcon, ShieldIcon, TruckIcon } from "@/components/icons";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-card";
import { categoryPath, topDiscounts } from "@/lib/catalog";
import { getActiveProducts } from "@/lib/data/catalog";
import { jsonLdScript } from "@/lib/product";
import { storeJsonLd, websiteJsonLd } from "@/lib/seo";
import { CATEGORIES, SITE_URL } from "@/lib/store";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const PERKS = [
  { icon: ShieldIcon, title: "ოფიციალური გარანტია", text: "ყველა პროდუქტზე" },
  { icon: TruckIcon, title: "მიწოდება", text: "მთელ საქართველოში" },
  { icon: CardIcon, title: "მოქნილი გადახდა", text: "გადარიცხვა · განვადება · ნაწილ-ნაწილ" },
];

const HERO_ICONS = [
  { icon: "fridge", style: "bg-brand text-white" },
  { icon: "wash", style: "bg-white text-brand border border-line" },
  { icon: "oven", style: "bg-brand-soft text-brand" },
  { icon: "hob", style: "bg-white text-brand border border-line" },
  { icon: "ac", style: "bg-accent-strong text-white" },
  { icon: "micro", style: "bg-white text-brand border border-line" },
];

function CategoryTiles({ counts }: { counts?: Map<string, number> }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {CATEGORIES.map((category) => (
        <li key={category.id}>
          <Link
            href={categoryPath(category.id)}
            className="group flex h-full flex-col rounded-2xl border border-line bg-white p-4 transition-all duration-200 hover:border-brand/40 hover:shadow-card sm:p-5"
          >
            <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-brand transition-colors group-hover:bg-brand group-hover:text-white">
              <ApplianceIcon name={category.icon} className="size-6" />
            </span>
            <span className="mt-4 text-[15px] leading-snug font-bold sm:text-base">
              {category.name}
            </span>
            <span className="mt-1 hidden text-[13px] leading-snug text-muted sm:block">
              {category.blurb}
            </span>
            <span className="mt-auto flex items-center justify-between pt-3 text-[13px] font-semibold text-brand">
              <span className="tabular-nums">
                {counts ? `${counts.get(category.id) ?? 0} პროდუქტი` : "ნახვა"}
              </span>
              <ChevronRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-xl font-extrabold tracking-tight sm:text-2xl">
      {children}
    </h2>
  );
}

async function HomeCatalog() {
  // Prices and stock are live data: resolved per request, not at build time.
  await connection();
  const products = await getActiveProducts();
  const counts = new Map<string, number>();
  for (const p of products) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  const deals = topDiscounts(products, 8);

  return (
    <>
      <section aria-labelledby="categories-title">
        <SectionHeading id="categories-title">კატეგორიები</SectionHeading>
        <div className="mt-5">
          <CategoryTiles counts={counts} />
        </div>
      </section>

      {deals.length > 0 && (
        <section aria-labelledby="deals-title" className="mt-12 sm:mt-16">
          <SectionHeading id="deals-title">ყველაზე დიდი ფასდაკლებები</SectionHeading>
          <div className="mt-5">
            <ProductGrid products={deals} />
          </div>
        </section>
      )}
    </>
  );
}

function HomeCatalogFallback() {
  return (
    <>
      <section aria-labelledby="categories-title">
        <SectionHeading id="categories-title">კატეგორიები</SectionHeading>
        <div className="mt-5">
          <CategoryTiles />
        </div>
      </section>
      <div className="mt-12 sm:mt-16">
        <div className="mb-5 h-8 w-64 animate-shimmer rounded-lg bg-surface" />
        <ProductGridSkeleton count={4} />
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([storeJsonLd(SITE_URL), websiteJsonLd(SITE_URL)]),
        }}
      />
      <section className="border-b border-line bg-gradient-to-b from-brand-soft to-white">
        <div className="container-page py-10 sm:py-16">
          <div className="flex items-center justify-between gap-12">
            <div>
              <h1 className="text-[2rem] leading-[1.12] font-extrabold tracking-tight sm:text-5xl lg:text-[3.5rem]">
                ტექნიკა სახლისთვის
                <br />
                <span className="text-accent-strong">ფასდაკლებით</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                მაცივრები, სარეცხი მანქანები, ჩასაშენებელი ტექნიკა და კონდიციონერები — ოფიციალური
                გარანტიით.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#deals-title"
                  className="inline-flex h-12 items-center justify-center rounded-xl bg-brand px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark"
                >
                  ფასდაკლებების ნახვა
                </a>
                <a
                  href="#categories-title"
                  className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-white px-6 text-[15px] font-semibold text-ink transition-colors hover:border-faint/70"
                >
                  კატეგორიები
                </a>
              </div>
            </div>

            {/* Decorative icon mosaic; the shop has no photography of its own yet. */}
            <div aria-hidden="true" className="hidden shrink-0 grid-cols-3 gap-3 lg:grid">
              {HERO_ICONS.map((tile) => (
                <span
                  key={tile.icon}
                  className={`flex size-24 items-center justify-center rounded-3xl ${tile.style}`}
                >
                  <ApplianceIcon name={tile.icon} className="size-11" />
                </span>
              ))}
            </div>
          </div>

          <ul className="mt-10 grid gap-3 sm:grid-cols-3 sm:gap-4">
            {PERKS.map((perk) => (
              <li
                key={perk.title}
                className="flex items-center gap-3 rounded-2xl border border-line bg-white/80 px-4 py-3.5"
              >
                <perk.icon className="size-6 shrink-0 text-brand" />
                <span className="leading-tight">
                  <span className="block text-sm font-bold">{perk.title}</span>
                  <span className="block text-[13px] text-muted">{perk.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="container-page py-10 sm:py-14">
        <Suspense fallback={<HomeCatalogFallback />}>
          <HomeCatalog />
        </Suspense>
      </div>
    </>
  );
}
