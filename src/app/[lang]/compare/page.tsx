import type { Metadata } from "next";
import { getDict } from "@/lib/i18n/server";
import { CompareView } from "./compare-view";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getDict()).lists.compareTitle,
    // A personal list kept in the visitor's browser; nothing for search engines.
    robots: { index: false, follow: true },
  };
}

export default async function ComparePage() {
  const t = (await getDict()).lists;
  return (
    <div className="container-page py-6 sm:py-10">
      <h1 className="mb-4 text-2xl font-extrabold tracking-tight sm:mb-6 sm:text-4xl">
        {t.compareTitle}
      </h1>
      <CompareView t={t} />
    </div>
  );
}
