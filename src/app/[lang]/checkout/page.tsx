import type { Metadata } from "next";
import { Link } from "@/components/link";
import { getDict } from "@/lib/i18n/server";
import { Suspense } from "react";
import { ChevronRightIcon } from "@/components/icons";
import { getProfile } from "@/lib/data/account";
import { getSessionUser } from "@/lib/supabase/session";
import { CheckoutForm } from "./checkout-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).checkout.title, robots: { index: false, follow: false } };
}

/** Signed-in customers get the form filled in from their profile. */
async function CheckoutLoader() {
  const [user, dict] = await Promise.all([getSessionUser(), getDict()]);
  const { name, phone, address, email, payment, agree } = dict.errors;
  // Only the wording the form itself needs travels to the browser.
  const text = { t: dict.checkout, messages: { name, phone, address, email, payment, agree } };
  if (!user) return <CheckoutForm {...text} />;
  const profile = await getProfile(user.id);
  return (
    <CheckoutForm
      {...text}
      signedIn
      initial={{
        name: profile.full_name,
        phone: profile.phone,
        city: profile.city,
        address: profile.address,
        company: profile.company,
        tax_id: profile.tax_id,
        email: user.email,
      }}
    />
  );
}

export default async function CheckoutPage() {
  const t = await getDict();
  return (
    <div className="container-page py-6 sm:py-10">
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
            {t.checkout.title}
          </li>
        </ol>
      </nav>
      <h1 className="mt-3 mb-6 text-2xl font-extrabold tracking-tight sm:mb-8 sm:text-4xl">
        {t.checkout.title}
      </h1>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="grid animate-shimmer gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10"
          >
            <div className="h-96 rounded-2xl bg-surface" />
            <div className="h-80 rounded-2xl bg-surface" />
          </div>
        }
      >
        <CheckoutLoader />
      </Suspense>
    </div>
  );
}
