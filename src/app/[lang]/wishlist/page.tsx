import type { Metadata } from "next";
import { getDict } from "@/lib/i18n/server";
import { WishlistView } from "./wishlist-view";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getDict()).lists.wishTitle,
    // A personal list kept in the visitor's browser; nothing for search engines.
    robots: { index: false, follow: true },
  };
}

export default async function WishlistPage() {
  const t = (await getDict()).lists;
  return (
    <div className="container-page py-6 sm:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{t.wishTitle}</h1>
      <p className="mt-2 mb-6 text-muted sm:mb-8">{t.wishLead}</p>
      <WishlistView t={t} />
    </div>
  );
}
