import type { Metadata } from "next";
import { Link } from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDeliverySettings } from "@/lib/data/catalog";
import { INFO_PAGES, infoPath, isInfoSlug } from "@/lib/info";
import { STORE } from "@/lib/store";
import { InfoContent } from "./content";

type Props = PageProps<"/[lang]/page/[slug]">;

export function generateStaticParams() {
  return INFO_PAGES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = INFO_PAGES.find((p) => p.slug === slug);
  if (!page) return {};
  return {
    title: page.title,
    description: `${page.title} — ${STORE.name}, ${STORE.tagline}.`,
    alternates: { canonical: infoPath(page.slug) },
  };
}

async function InfoBody({ params }: Props) {
  const { slug } = await params;
  if (!isInfoSlug(slug)) notFound();
  const page = INFO_PAGES.find((p) => p.slug === slug)!;
  // Cached, so the fee figures are part of the prerendered page.
  const delivery = await getDeliverySettings();

  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
      <nav aria-label="ინფორმაცია" className="min-w-0">
        <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
          {INFO_PAGES.map((item) => (
            <li key={item.slug} className="shrink-0">
              <Link
                href={infoPath(item.slug)}
                aria-current={item.slug === slug ? "page" : undefined}
                className={`block rounded-xl px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                  item.slug === slug
                    ? "bg-ink text-white"
                    : "text-muted hover:bg-surface hover:text-ink"
                }`}
              >
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <article className="max-w-prose text-[15px] leading-relaxed [&_b]:font-semibold [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:tracking-tight [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:marker:text-faint">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{page.title}</h1>
        <InfoContent slug={slug} delivery={delivery} />
      </article>
    </div>
  );
}

export default function InfoPage(props: Props) {
  return (
    <div className="container-page py-6 sm:py-10">
      <Suspense
        fallback={
          <div aria-hidden="true" className="max-w-prose animate-shimmer space-y-4">
            <div className="h-10 w-2/3 rounded-lg bg-surface" />
            <div className="h-64 rounded-2xl bg-surface" />
          </div>
        }
      >
        <InfoBody {...props} />
      </Suspense>
    </div>
  );
}
