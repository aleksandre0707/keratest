import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import {
  CardIcon,
  ChevronRightIcon,
  PhoneIcon,
  ShieldIcon,
  TruckIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { AddToCart } from "@/components/cart/add-to-cart";
import { ProductListButtons } from "@/components/lists/buttons";
import { ProductGrid } from "@/components/product-card";
import { ReviewBox } from "@/components/review-box";
import { ProductGallery } from "@/components/product-gallery";
import { Stars } from "@/components/stars";
import {
  catalogHref,
  categoryPath,
  DEFAULT_QUERY,
  discountPercent,
  isCategoryId,
  productName,
  productPath,
  type StockTone,
} from "@/lib/catalog";
import {
  getActiveProducts,
  getApprovedReviews,
  getDeliverySettings,
  getProduct,
} from "@/lib/data/catalog";
import { formatGel } from "@/lib/format";
import {
  availability,
  deliveryLine,
  jsonLdScript,
  parseProductParam,
  productGallery,
  productJsonLd,
  productMetaDescription,
  productSpecs,
  relatedProducts,
  reviewCountLabel,
  reviewSummary,
  savings,
  type Review,
} from "@/lib/product";
import { CATEGORIES, SITE_URL, STORE, telUrl, whatsappUrl } from "@/lib/store";

type Props = PageProps<"/p/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = parseProductParam((await params).slug);
  const product = id ? await getProduct(id) : null;
  if (!product) return { title: "პროდუქტი ვერ მოიძებნა", robots: { index: false } };

  const title = `${productName(product)} — ${product.sub}`;
  const description = productMetaDescription(product, await getDeliverySettings());
  const path = productPath(product);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      siteName: STORE.name,
      locale: "ka_GE",
      images: productGallery(product).slice(0, 1),
    },
  };
}

const STOCK_STYLES: Record<StockTone, string> = {
  ok: "bg-ok-soft text-ok",
  wait: "bg-wait-soft text-wait",
  out: "bg-surface text-muted",
};

const reviewDate = new Intl.DateTimeFormat("ka-GE", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Tbilisi",
});

function Fact({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3 py-3">
      <span className="mt-0.5 text-brand">{icon}</span>
      <p className="text-sm leading-relaxed">
        <span className="font-semibold">{title}:</span>{" "}
        <span className="text-muted">{children}</span>
      </p>
    </li>
  );
}

function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className="scroll-mt-24">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`${id}-title`} className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function ReviewList({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) {
    return (
      <p className="rounded-2xl border border-line bg-surface px-5 py-6 text-sm text-muted">
        ამ პროდუქტზე ჯერ შეფასება არ არის.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line">
      {reviews.map((review) => (
        <li key={review.id} data-testid="review" className="px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Stars rating={review.rating} />
            <span className="text-sm font-semibold">{review.author}</span>
            <time dateTime={review.created_at} className="text-[13px] text-faint">
              {reviewDate.format(new Date(review.created_at))}
            </time>
          </div>
          {review.body && (
            <p className="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink/90">
              {review.body}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

async function ProductBody({ params }: { params: Props["params"] }) {
  const { slug } = await params;
  const id = parseProductParam(slug);
  const product = id ? await getProduct(id) : null;
  if (!product) notFound();

  // Old or hand-typed slugs still resolve by id; send them to the one real URL.
  const path = productPath(product);
  if (`/p/${slug}` !== path) permanentRedirect(path);

  const [delivery, all, reviews] = await Promise.all([
    getDeliverySettings(),
    getActiveProducts(),
    getApprovedReviews(product.id),
  ]);

  const name = productName(product);
  const category = CATEGORIES.find((c) => c.id === product.category);
  const images = productGallery(product);
  const discount = discountPercent(product);
  const saved = savings(product);
  const stock = availability(product);
  const soldOut = stock.tone === "out";
  const specs = productSpecs(product);
  const rating = reviewSummary(reviews);
  const related = relatedProducts(all, product);
  const url = new URL(path, SITE_URL).toString();

  const orderText = soldOut
    ? `გამარჯობა! ეს მოდელი ამოიწურა, შეგიძლიათ მომიძიოთ? ${name}\n${url}`
    : `გამარჯობა! მაინტერესებს: ${name} (${formatGel(product.price)})\n${url}`;
  const specsText = `გამარჯობა! გამომიგზავნეთ სრული მახასიათებლები: ${name}\n${url}`;

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { name: "მთავარი", path: "/" },
      ...(category ? [{ name: category.name, path: categoryPath(category.id) }] : []),
      { name, path },
    ].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(item.path, SITE_URL).toString(),
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([productJsonLd(product, SITE_URL, reviews), breadcrumbLd]),
        }}
      />

      <nav aria-label="ნავიგაციის ბილიკი" className="text-[13px] text-muted">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <li>
            <Link href="/" className="hover:text-brand">
              მთავარი
            </Link>
          </li>
          {category && isCategoryId(product.category) && (
            <>
              <li aria-hidden="true">
                <ChevronRightIcon className="size-3.5 text-faint" />
              </li>
              <li>
                <Link href={categoryPath(product.category)} className="hover:text-brand">
                  {category.name}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRightIcon className="size-3.5 text-faint" />
              </li>
              <li>
                <Link
                  href={catalogHref(categoryPath(product.category), DEFAULT_QUERY, {
                    sub: product.sub,
                  })}
                  className="hover:text-brand"
                >
                  {product.sub}
                </Link>
              </li>
            </>
          )}
        </ol>
      </nav>

      <div className="mt-4 grid gap-6 sm:mt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
        <ProductGallery
          images={images}
          alt={name}
          icon={product.icon}
          discount={discount}
          dimmed={soldOut}
        />

        <div className="min-w-0">
          <p className="flex items-baseline gap-2 text-[13px]">
            <span className="font-bold tracking-wide uppercase">{product.brand}</span>
            <span className="text-faint">{product.sub}</span>
          </p>
          <h1 className="mt-1.5 text-2xl leading-tight font-extrabold tracking-tight break-words sm:text-[2rem]">
            {name}
          </h1>
          {product.note && <p className="mt-2 text-base text-muted">{product.note}</p>}

          {rating.count > 0 && (
            <a
              href="#reviews"
              className="mt-3 inline-flex items-center gap-2 text-sm text-muted hover:text-brand"
            >
              <Stars rating={rating.average} />
              <span className="font-semibold text-ink tabular-nums">{rating.average}</span>
              <span>· {reviewCountLabel(rating.count)}</span>
            </a>
          )}

          <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
            <span
              data-testid="product-price"
              className={`text-[2rem] leading-none font-extrabold tracking-tight sm:text-4xl ${saved > 0 ? "text-accent-strong" : "text-ink"}`}
            >
              {formatGel(product.price)}
            </span>
            {saved > 0 && product.old_price && (
              <>
                <s className="text-lg text-faint">{formatGel(product.old_price)}</s>
                <span className="rounded-lg bg-accent-soft px-2 py-1 text-[13px] font-semibold text-accent-strong">
                  დანაზოგი {formatGel(saved)}
                </span>
              </>
            )}
          </div>

          <p className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm">
            <span
              data-testid="product-stock"
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-semibold ${STOCK_STYLES[stock.tone]}`}
            >
              {stock.label}
            </span>
            <span className="text-muted">{stock.detail}</span>
          </p>

          <div className="mt-6">
            {soldOut ? (
              <a
                href={whatsappUrl(orderText)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-13 items-center justify-center gap-2.5 rounded-xl bg-whatsapp px-6 text-[15px] font-semibold text-white transition-[filter] hover:brightness-95"
              >
                <WhatsAppIcon className="size-5" />
                მოითხოვეთ — მოვიძიებთ
              </a>
            ) : (
              <AddToCart productId={product.id} name={name} />
            )}
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {!soldOut && (
                <a
                  href={whatsappUrl(orderText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:border-faint/70"
                >
                  <WhatsAppIcon className="size-4.5 text-whatsapp" />
                  WhatsApp
                </a>
              )}
              <a
                href={telUrl()}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:border-faint/70 ${soldOut ? "col-span-2" : ""}`}
              >
                <PhoneIcon className="size-4 text-brand" />
                {STORE.phone}
              </a>
            </div>
            <ProductListButtons productId={product.id} />
            <p className="mt-3 text-sm text-muted">
              {soldOut ? "გჭირდებათ ეს მოდელი? " : "გჭირდებათ რამდენიმე ცალი ან საბითუმო ფასი? "}
              <Link
                href={`/request?p=${product.id}`}
                data-testid="request-price"
                className="font-semibold text-brand hover:underline"
              >
                {soldOut ? "მოითხოვეთ მოძიება" : "საბითუმო ფასის მოთხოვნა"}
              </Link>
            </p>
          </div>

          <ul className="mt-6 divide-y divide-line border-y border-line">
            <Fact icon={<TruckIcon className="size-5" />} title="მიწოდება">
              {deliveryLine(product.price, delivery)}
            </Fact>
            {product.warranty && (
              <Fact icon={<ShieldIcon className="size-5" />} title="გარანტია">
                {product.warranty}, ოფიციალური
              </Fact>
            )}
            <Fact icon={<CardIcon className="size-5" />} title="გადახდა">
              გადარიცხვა ინვოისით · განვადება · ნაწილ-ნაწილ
            </Fact>
          </ul>
        </div>
      </div>

      <div className="mt-12 grid gap-12 sm:mt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="space-y-12">
          {product.description && (
            <Section id="description" title="აღწერა">
              <p className="max-w-prose text-[15px] leading-relaxed break-words whitespace-pre-line text-ink/90">
                {product.description}
              </p>
            </Section>
          )}

          <Section id="specs" title="მახასიათებლები">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-line border-y border-line">
                {specs.rows.map((row) => (
                  <tr key={row.label}>
                    <th
                      scope="row"
                      className="w-2/5 py-3 pr-4 text-left align-top font-normal text-muted"
                    >
                      {row.label}
                    </th>
                    <td className="py-3 font-semibold break-words">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!specs.full && (
              <p className="mt-3 text-[13px] text-muted">
                სრული მახასიათებლები გჭირდებათ?{" "}
                <a
                  href={whatsappUrl(specsText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-brand hover:underline"
                >
                  მოგვწერეთ — გამოგიგზავნით
                </a>
                .
              </p>
            )}
          </Section>
        </div>

        <Section
          id="reviews"
          title="შეფასებები"
          aside={
            rating.count > 0 && (
              <span className="text-sm text-muted tabular-nums">
                {rating.average} / 5 · {reviewCountLabel(rating.count)}
              </span>
            )
          }
        >
          <ReviewList reviews={reviews} />
          <div className="mt-5 border-t border-line pt-5">
            <Suspense fallback={<div className="h-6" />}>
              <ReviewBox productId={product.id} path={productPath(product)} />
            </Suspense>
          </div>
        </Section>
      </div>

      {related.length > 0 && (
        <div className="mt-12 sm:mt-16">
          <Section id="related" title="მსგავსი პროდუქტები">
            <ProductGrid products={related} />
          </Section>
        </div>
      )}
    </>
  );
}

function PageSkeleton() {
  return (
    <div aria-hidden="true" className="animate-shimmer">
      <div className="h-4 w-56 max-w-full rounded bg-surface" />
      <div className="mt-4 grid gap-6 sm:mt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
        <div className="aspect-square rounded-3xl bg-surface" />
        <div className="space-y-4">
          <div className="h-4 w-32 rounded bg-surface" />
          <div className="h-9 w-4/5 rounded-lg bg-surface" />
          <div className="h-5 w-1/2 rounded bg-surface" />
          <div className="h-10 w-44 rounded-lg bg-surface" />
          <div className="h-13 rounded-xl bg-surface" />
          <div className="h-36 rounded-xl bg-surface" />
        </div>
      </div>
    </div>
  );
}

export default function ProductPage({ params }: Props) {
  return (
    <div className="container-page py-6 sm:py-10">
      <Suspense fallback={<PageSkeleton />}>
        <ProductBody params={params} />
      </Suspense>
    </div>
  );
}
