import { Link } from "@/components/link";
import {
  catalogHref,
  productCountLabel,
  sortOptions,
  type CatalogProduct,
  type CatalogQuery,
} from "@/lib/catalog";
import { fmt, type Dict } from "@/lib/i18n/dict";
import { getDict, getLocale } from "@/lib/i18n/server";
import { subName } from "@/lib/i18n/terms";
import { whatsappUrl } from "@/lib/store";
import { CheckIcon, WhatsAppIcon } from "./icons";
import { ProductGrid } from "./product-card";
import { SortSelect } from "./sort-select";

function Chip({
  href,
  active,
  children,
  count,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
        active
          ? "border-ink bg-ink text-white"
          : "border-line bg-white text-ink hover:border-faint/70 hover:bg-surface"
      }`}
    >
      {children}
      {count !== undefined && (
        <span className={`text-xs tabular-nums ${active ? "text-white/70" : "text-faint"}`}>
          {count}
        </span>
      )}
    </Link>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="hidden w-16 shrink-0 text-xs font-semibold tracking-wide text-faint uppercase sm:block">
        {label}
      </span>
      <div
        role="group"
        aria-label={label}
        className="scrollbar-none -mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {children}
      </div>
    </div>
  );
}

function EmptyState({ query, t }: { query: CatalogQuery; t: Dict }) {
  const text = query.q ? fmt(t.catalog.whatsappSearch, { q: query.q }) : t.catalog.whatsappEmpty;
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      <p className="text-lg font-bold">
        {query.q ? fmt(t.catalog.emptySearch, { q: query.q }) : t.catalog.emptyFilter}
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
        {t.catalog.emptyText}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        <Link
          href={query.q ? `/request?q=${encodeURIComponent(query.q)}` : "/request"}
          className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          {t.catalog.findForMe}
        </Link>
        <a
          href={whatsappUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-whatsapp px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          <WhatsAppIcon className="size-5" />
          {t.common.whatsappUs}
        </a>
      </div>
    </div>
  );
}

/**
 * Filters, toolbar and product grid. All state is in the URL: every control is
 * a link (or, for sorting, a select that navigates), so results are shareable
 * and work with the back button.
 */
export async function CatalogListing({
  basePath,
  query,
  products,
  subs = [],
  brands = [],
}: {
  basePath: string;
  query: CatalogQuery;
  products: CatalogProduct[];
  subs?: string[];
  brands?: { name: string; count: number }[];
}) {
  const href = (patch: Partial<CatalogQuery>) => catalogHref(basePath, query, patch);
  const [t, locale] = await Promise.all([getDict(), getLocale()]);

  return (
    <div className="space-y-5">
      {(subs.length > 1 || brands.length > 1) && (
        <div className="space-y-2.5">
          {subs.length > 1 && (
            <ChipRow label={t.catalog.type}>
              <Chip href={href({ sub: "", brand: "" })} active={!query.sub}>
                {t.catalog.all}
                <span className="sm:hidden">{t.catalog.allTypesSuffix}</span>
              </Chip>
              {subs.map((sub) => (
                // Changing the type resets the brand: it may not exist in the new type.
                <Chip key={sub} href={href({ sub, brand: "" })} active={query.sub === sub}>
                  {subName(sub, locale)}
                </Chip>
              ))}
            </ChipRow>
          )}
          {brands.length > 1 && (
            <ChipRow label={t.catalog.brand}>
              <Chip href={href({ brand: "" })} active={!query.brand}>
                {t.catalog.all}
                <span className="sm:hidden">{t.catalog.allBrandsSuffix}</span>
              </Chip>
              {brands.map((brand) => (
                <Chip
                  key={brand.name}
                  href={href({ brand: brand.name })}
                  active={query.brand === brand.name}
                  count={brand.count}
                >
                  {brand.name}
                </Chip>
              ))}
            </ChipRow>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-y border-line py-3">
        <p className="text-sm font-semibold text-muted tabular-nums" data-testid="result-count">
          {productCountLabel(products.length, locale)}
        </p>
        <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
          <Link
            href={href({ inStock: !query.inStock })}
            scroll={false}
            role="switch"
            aria-checked={query.inStock}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:border-faint/70"
          >
            <span
              className={`flex size-4.5 items-center justify-center rounded-[5px] border transition-colors ${
                query.inStock ? "border-brand bg-brand text-white" : "border-faint/70 bg-white"
              }`}
            >
              {query.inStock && <CheckIcon className="size-3.5" />}
            </span>
            {t.catalog.inStockOnly}
          </Link>
          <SortSelect
            value={query.sort}
            options={sortOptions(locale).map((option) => ({
              id: option.id,
              label: option.label,
              href: href({ sort: option.id }),
            }))}
          />
        </div>
      </div>

      {products.length > 0 ? (
        <ProductGrid products={products} heading="h2" locale={locale} />
      ) : (
        <EmptyState query={query} t={t} />
      )}
    </div>
  );
}

export function CatalogListingSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-5">
      <div className="flex gap-2">
        {[72, 96, 120, 88].map((width) => (
          <div
            key={width}
            className="h-9 animate-shimmer rounded-full bg-surface"
            style={{ width }}
          />
        ))}
      </div>
      <div className="h-16 border-y border-line" />
    </div>
  );
}
