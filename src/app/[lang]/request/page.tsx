import type { Metadata } from "next";
import { Suspense } from "react";
import { getProfile } from "@/lib/data/account";
import { getDict, getLocale } from "@/lib/i18n/server";
import { languageAlternates } from "@/lib/seo";
import { getSessionUser } from "@/lib/supabase/session";
import { RequestForm } from "./request-form";

export async function generateMetadata(): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDict(), getLocale()]);
  return {
    title: dict.request.title,
    description: dict.request.description,
    alternates: languageAlternates("/request", locale),
  };
}

async function RequestLoader() {
  const [user, dict] = await Promise.all([getSessionUser(), getDict()]);
  const t = { ...dict.request, linesError: dict.errors.requestLines };
  if (!user) return <RequestForm t={t} />;
  const profile = await getProfile(user.id);
  return (
    <RequestForm
      t={t}
      signedIn
      initial={{
        name: profile.full_name,
        phone: profile.phone,
        city: profile.city,
        company: profile.company,
        tax_id: profile.tax_id,
      }}
    />
  );
}

export default async function RequestPage() {
  const t = (await getDict()).request;
  return (
    <div className="container-page py-6 sm:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{t.title}</h1>
      <p className="mt-2 mb-6 max-w-2xl text-muted sm:mb-8">{t.lead}</p>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="grid animate-shimmer gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8"
          >
            <div className="h-64 rounded-2xl bg-surface" />
            <div className="h-96 rounded-2xl bg-surface" />
          </div>
        }
      >
        <RequestLoader />
      </Suspense>
    </div>
  );
}
