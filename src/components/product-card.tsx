import {
  discountPercent,
  productName,
  stockInfo,
  type CatalogProduct,
  type StockTone,
} from "@/lib/catalog";
import { formatGel } from "@/lib/format";
import { ApplianceIcon } from "./appliance-icon";
import { ProductImage } from "./product-image";

const STOCK_STYLES: Record<StockTone, string> = {
  ok: "bg-ok-soft text-ok",
  wait: "bg-wait-soft text-wait",
  out: "bg-surface text-muted",
};

export function ProductCard({ product }: { product: CatalogProduct }) {
  const discount = discountPercent(product);
  const stock = stockInfo(product);
  const name = productName(product);
  const soldOut = stock.tone === "out";

  return (
    <article
      data-testid="product-card"
      data-price={product.price}
      data-stock={product.stock_status}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-shadow duration-200 hover:shadow-card"
    >
      <div className="relative aspect-square bg-surface">
        <ApplianceIcon name={product.icon} className="absolute inset-0 m-auto size-1/3 text-line" />
        <div className={soldOut ? "opacity-50 grayscale" : undefined}>
          <ProductImage src={product.image_url} alt={name} />
        </div>
        {discount > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-lg bg-accent px-2 py-1 text-xs font-bold text-white tabular-nums">
            −{discount}%
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5 sm:p-4">
        <p className="flex items-baseline justify-between gap-2 text-xs">
          <span className="font-bold tracking-wide text-ink uppercase">{product.brand}</span>
          <span className="truncate text-faint">{product.sub}</span>
        </p>
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold break-words">
          {product.model}
        </h3>
        {product.note && <p className="line-clamp-1 text-[13px] text-muted">{product.note}</p>}

        <div className="mt-auto pt-2.5">
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STOCK_STYLES[stock.tone]}`}
          >
            {stock.label}
          </span>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span
              className={`text-lg font-extrabold tracking-tight sm:text-xl ${discount > 0 ? "text-accent" : "text-ink"}`}
            >
              {formatGel(product.price)}
            </span>
            {discount > 0 && product.old_price && (
              <s className="text-[13px] text-faint">{formatGel(product.old_price)}</s>
            )}
          </p>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: CatalogProduct[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} />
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
      className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-shimmer overflow-hidden rounded-2xl border border-line">
          <div className="aspect-square bg-surface" />
          <div className="space-y-2.5 p-3.5 sm:p-4">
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
