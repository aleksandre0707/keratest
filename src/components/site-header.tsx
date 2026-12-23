import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { formatGel } from "@/lib/format";
import { getDeliverySettings } from "@/lib/data/catalog";
import { STORE, telUrl } from "@/lib/store";
import { CartButton } from "./cart/cart-button";
import { WishlistLink } from "./lists/buttons";
import { CategoryNav } from "./category-nav";
import { PhoneIcon, TruckIcon, UserIcon } from "./icons";
import { Logo } from "./logo";
import { SearchBox } from "./search-box";

const FALLBACK_NOTICE = "მიწოდება მთელ საქართველოში";

async function DeliveryNotice() {
  // Live setting, so it is resolved per request rather than baked into the build.
  await connection();
  const { freeDeliveryFrom } = await getDeliverySettings();
  return <>უფასო მიწოდება {formatGel(freeDeliveryFrom)}-დან</>;
}

/**
 * Three bands: an announcement strip and the category bar scroll away with the
 * page; only the compact logo + search row stays pinned, so the sticky area
 * costs a single row of height on phones.
 */
export function SiteHeader() {
  return (
    <>
      <aside aria-label="მაღაზიის ინფორმაცია" className="bg-ink text-white">
        <div className="container-page flex h-9 items-center justify-between gap-4 text-[13px]">
          <p className="flex min-w-0 items-center gap-2 font-medium">
            <TruckIcon className="size-4 shrink-0 text-white/70" />
            <span className="truncate">
              <Suspense fallback={FALLBACK_NOTICE}>
                <DeliveryNotice />
              </Suspense>
            </span>
          </p>
          <p className="hidden shrink-0 text-white/70 sm:block">{STORE.hours}</p>
        </div>
      </aside>

      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="container-page flex h-16 items-center gap-2 sm:h-[72px] sm:gap-4">
          <Logo />
          <div className="min-w-0 flex-1">
            <SearchBox />
          </div>
          <a
            href={telUrl()}
            aria-label={`დაგვირეკეთ: ${STORE.phone}`}
            className="hidden size-11 shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap text-ink transition-colors hover:bg-surface sm:flex lg:w-auto lg:px-3"
          >
            <PhoneIcon className="size-5 text-brand" />
            <span className="hidden lg:inline">{STORE.phone}</span>
          </a>
          {/* Signed-out visitors are sent on to the sign-in page by the proxy. */}
          <Link
            href="/account"
            prefetch={false}
            aria-label="ჩემი ანგარიში"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink transition-colors hover:bg-surface"
          >
            <UserIcon className="size-6" />
          </Link>
          <WishlistLink />
          <CartButton />
        </div>
      </header>

      <div className="border-b border-line bg-white">
        <div className="container-page py-2">
          <Suspense fallback={<div className="h-10" />}>
            <CategoryNav />
          </Suspense>
        </div>
      </div>
    </>
  );
}
