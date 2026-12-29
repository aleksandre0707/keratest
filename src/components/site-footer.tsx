import { Link } from "@/components/link";
import { fmt } from "@/lib/i18n/format";
import { getDict, getLocale } from "@/lib/i18n/server";
import { INFO_PAGES, infoPath, infoTitle } from "@/lib/info";
import { Suspense } from "react";
import { connection } from "next/server";
import { categoryPath } from "@/lib/catalog";
import { getDeliverySettings } from "@/lib/data/catalog";
import { formatGel } from "@/lib/format";
import { CATEGORIES, STORE, categoryText, telUrl, whatsappUrl } from "@/lib/store";
import { LogoMark } from "./logo";

async function DeliveryTerms() {
  await connection();
  const [s, t] = await Promise.all([getDeliverySettings(), getDict()]);
  return (
    <>
      {fmt(t.footer.deliveryTerms, {
        free: formatGel(s.freeDeliveryFrom),
        tbilisi: formatGel(s.feeTbilisi),
        regions: formatGel(s.feeRegions),
      })}
    </>
  );
}

function FooterHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-bold tracking-wide text-ink">{children}</h2>;
}

export async function SiteFooter() {
  const [t, locale] = await Promise.all([getDict(), getLocale()]);
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_1.3fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-9" />
            <span className="text-lg font-extrabold tracking-tight">{t.store.name}</span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">{t.footer.about}</p>
        </div>

        <nav aria-label={t.footer.categoriesNav}>
          <FooterHeading>{t.common.categories}</FooterHeading>
          <ul className="mt-3 space-y-2 text-sm">
            {CATEGORIES.map((category) => (
              <li key={category.id}>
                <Link
                  href={categoryPath(category.id)}
                  className="text-muted transition-colors hover:text-brand"
                >
                  {categoryText(category, locale).name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t.footer.infoNav}>
          <FooterHeading>{t.footer.info}</FooterHeading>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/track" className="text-muted transition-colors hover:text-brand">
                {t.footer.orderStatus}
              </Link>
            </li>
            <li>
              <Link href="/request" className="text-muted transition-colors hover:text-brand">
                {t.footer.request}
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="text-muted transition-colors hover:text-brand">
                {t.footer.wishlist}
              </Link>
            </li>
            <li>
              <Link href="/compare" className="text-muted transition-colors hover:text-brand">
                {t.footer.compare}
              </Link>
            </li>
            {INFO_PAGES.map((page) => (
              <li key={page.slug}>
                <Link
                  href={infoPath(page.slug)}
                  className="text-muted transition-colors hover:text-brand"
                >
                  {infoTitle(page, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <FooterHeading>{t.footer.contact}</FooterHeading>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <a href={telUrl()} className="font-semibold text-ink hover:text-brand">
                {STORE.phone}
              </a>
            </li>
            <li>
              <a
                href={whatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-brand"
              >
                WhatsApp
              </a>
            </li>
            <li>
              <a href={`mailto:${STORE.email}`} className="hover:text-brand">
                {STORE.email}
              </a>
            </li>
            <li>{t.store.hours}</li>
          </ul>
        </div>

        <div>
          <FooterHeading>{t.footer.deliveryPayment}</FooterHeading>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
            <p>
              <Suspense fallback={t.footer.deliveryFallback}>
                <DeliveryTerms />
              </Suspense>
            </p>
            <p>{t.footer.payment}</p>
            <p>{t.footer.instalments}</p>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page py-5 text-xs text-faint">© {t.store.name} · kera.ge</div>
      </div>
    </footer>
  );
}
