import { Link } from "@/components/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { formatGel } from "@/lib/format";
import { getDeliverySettings } from "@/lib/data/catalog";
import { fmt } from "@/lib/i18n/format";
import { getDict } from "@/lib/i18n/server";
import { STORE, telUrl } from "@/lib/store";
import { LanguageSwitch } from "./language-switch";
import { CartButton } from "./cart/cart-button";
import { WishlistLink } from "./lists/buttons";
import { CategoryNav } from "./category-nav";
import { PhoneIcon, TruckIcon, UserIcon } from "./icons";
import { Logo } from "./logo";
import { SearchBox } from "./search-box";

async function DeliveryNotice() {
  // Live setting, so it is resolved per request rather than baked into the build.
  await connection();
  const [{ freeDeliveryFrom }, t] = await Promise.all([getDeliverySettings(), getDict()]);
  return <>{fmt(t.header.freeDeliveryFrom, { amount: formatGel(freeDeliveryFrom) })}</>;
}

/**
 * Three bands: an announcement strip and the category bar scroll away with the
 * page; only the compact logo + search row stays pinned, so the sticky area
 * costs a single row of height on phones.
 */
export async function SiteHeader() {
  const t = await getDict();
  return (
    <>
      <aside aria-label={t.header.storeInfo} className="border-b border-line bg-white text-muted">
        <div className="container-page flex h-9 items-center justify-between gap-4 text-[13px]">
          <p className="flex min-w-0 items-center gap-2 font-medium">
            <TruckIcon className="size-4 shrink-0 text-brand" />
            <span className="truncate">
              <Suspense fallback={t.header.deliveryFallback}>
                <DeliveryNotice />
              </Suspense>
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-4">
            <p className="hidden text-faint sm:block">{t.store.hours}</p>
            {/* Reads the current path to link to the same page in the other language. */}
            <Suspense fallback={<div className="h-7 w-23 rounded-full bg-brand-soft" />}>
              <LanguageSwitch />
            </Suspense>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="container-page flex h-16 items-center gap-2 sm:h-[72px] sm:gap-4">
          <Logo name={t.store.name} label={`${t.store.name} — ${t.common.homePage}`} />
          <div className="min-w-0 flex-1">
            <SearchBox />
          </div>
          <a
            href={telUrl()}
            aria-label={fmt(t.header.callUs, { phone: STORE.phone })}
            className="hidden size-11 shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap text-ink transition-colors hover:bg-surface sm:flex lg:w-auto lg:px-3"
          >
            <PhoneIcon className="size-5 text-brand" />
            <span className="hidden lg:inline">{STORE.phone}</span>
          </a>
          {/* Signed-out visitors are sent on to the sign-in page by the proxy. */}
          <Link
            href="/account"
            prefetch={false}
            aria-label={t.header.account}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface"
          >
            <UserIcon className="size-6" />
          </Link>
          <WishlistLink />
          <CartButton />
        </div>
      </header>

      <Suspense fallback={<div className="h-12 border-b border-line" />}>
        <CategoryNav />
      </Suspense>
    </>
  );
}
