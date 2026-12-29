import { Link } from "@/components/link";
import {
  discountPercent,
  productName,
  productPath,
  stockInfo,
  type CatalogProduct,
  type StockTone,
} from "@/lib/catalog";
import { formatGel } from "@/lib/format";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locale";
import { noteText, subName } from "@/lib/i18n/terms";
import { ApplianceIcon } from "./appliance-icon";
import { QuickAdd } from "./cart/add-to-cart";
import { CardListButtons } from "./lists/buttons";
import { ProductImage } from "./product-image";

const STOCK_STYLES: Record<StockTone, string> = {
  ok: "bg-ok-soft text-ok",
  wait: "bg-wait-soft text-wait",
  out: "bg-surface text-muted",
};

export function ProductCard({
  product,
  heading: Heading = "h3",
  locale = DEFAULT_LOCALE,
}: {
  product: CatalogProduct;
  /** The page's language; the card is shared by server and client pages, so it is passed in. */
  locale?: Locale;
  /** h2 where the cards sit directly under the page title, h3 inside a titled section. */
  heading?: "h2" | "h3";
}) {
  const discount = discountPercent(product);
  const stock = stockInfo(product, locale);
  const name = productName(product);
  const soldOut = stock.tone === "out";

  return (
    <article
      data-testid="product-card"
      data-price={product.price}
      data-stock={product.stock_status}
      className="group relative flex h-full flex-col"
    >
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
        <ApplianceIcon name={product.icon} className="absolute inset-0 m-auto size-1/3 text-line" />
        <div className={`absolute inset-0 ${soldOut ? "grayscale" : ""}`}>
          <ProductImage src={product.image_url} alt={name} />
        </div>
        {/* Washes out a sold-out product without letting the placeholder show through. */}
        {soldOut && <span className="absolute inset-0 bg-white/50" />}
        {discount > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[13px] font-bold text-brand tabular-nums">
            −{discount}%
          </span>
        )}
        <CardListButtons productId={product.id} name={name} />
      </div>

      <div className="flex flex-1 flex-col gap-1 px-0.5 pt-3">
        <p className="flex items-baseline justify-between gap-2 text-xs">
          <span className="font-semibold text-ink">{product.brand}</span>
          <span className="truncate text-faint">{subName(product.sub, locale)}</span>
        </p>
        <Heading className="line-clamp-2 text-[15px] leading-snug font-medium break-words">
          {/* The link stretches over the whole card, so the card is one click target. */}
          <Link
            href={productPath(product)}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-logo"
          >
            <span className="sr-only">{product.brand} </span>
            {product.model}
          </Link>
        </Heading>
        {product.note && (
          <p className="line-clamp-1 text-[13px] text-muted">{noteText(product.note, locale)}</p>
        )}

        <div className="mt-auto pt-2.5">
          {/* In stock is the normal case and says nothing; only the exceptions are labelled. */}
          {stock.tone !== "ok" && (
            <span
              className={`mb-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STOCK_STYLES[stock.tone]}`}
            >
              {stock.label}
            </span>
          )}
          <div className="flex items-center justify-between gap-2">
            <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <span
                className={`text-lg font-bold tracking-tight ${discount > 0 ? "text-brand" : "text-ink"}`}
              >
                {formatGel(product.price)}
              </span>
              {discount > 0 && product.old_price && (
                <s className="text-[13px] text-ink">{formatGel(product.old_price)}</s>
              )}
            </p>
            {!soldOut && <QuickAdd productId={product.id} name={name} />}
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({
  products,
  heading,
  locale,
}: {
  products: CatalogProduct[];
  heading?: "h2" | "h3";
  locale?: Locale;
}) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} heading={heading} locale={locale} />
        </li>
      ))}
    </ul>
  );
}

/** Placeholder grid shown while products stream in; same geometry as the real cards. */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-shimmer">
          <div className="aspect-square rounded-2xl bg-surface" />
          <div className="space-y-2.5 px-0.5 pt-3">
            <div className="h-3 w-1/3 rounded bg-surface" />
            <div className="h-4 w-4/5 rounded bg-surface" />
            <div className="h-3 w-1/2 rounded bg-surface" />
            <div className="h-6 w-2/5 rounded bg-surface" />
          </div>
        </div>
      ))}
    </div>
  );
}
