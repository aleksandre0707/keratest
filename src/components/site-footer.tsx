import Link from "next/link";
import { INFO_PAGES, infoPath } from "@/lib/info";
import { Suspense } from "react";
import { connection } from "next/server";
import { categoryPath } from "@/lib/catalog";
import { getDeliverySettings } from "@/lib/data/catalog";
import { formatGel } from "@/lib/format";
import { CATEGORIES, STORE, telUrl, whatsappUrl } from "@/lib/store";
import { LogoMark } from "./logo";

async function DeliveryTerms() {
  await connection();
  const s = await getDeliverySettings();
  return (
    <>
      მიწოდება უფასოა {formatGel(s.freeDeliveryFrom)}-დან. მის ქვემოთ: თბილისში{" "}
      {formatGel(s.feeTbilisi)}, რეგიონებში {formatGel(s.feeRegions)}.
    </>
  );
}

function FooterHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-bold tracking-wide text-ink">{children}</h2>;
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_1.3fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-9" />
            <span className="text-lg font-extrabold tracking-tight">{STORE.name}</span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            საოჯახო ტექნიკა ოფიციალური გარანტიით და მიწოდებით მთელ საქართველოში.
          </p>
        </div>

        <nav aria-label="კატეგორიები ძირში">
          <FooterHeading>კატეგორიები</FooterHeading>
          <ul className="mt-3 space-y-2 text-sm">
            {CATEGORIES.map((category) => (
              <li key={category.id}>
                <Link
                  href={categoryPath(category.id)}
                  className="text-muted transition-colors hover:text-brand"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="ინფორმაცია ძირში">
          <FooterHeading>ინფორმაცია</FooterHeading>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/track" className="text-muted transition-colors hover:text-brand">
                შეკვეთის სტატუსი
              </Link>
            </li>
            <li>
              <Link href="/request" className="text-muted transition-colors hover:text-brand">
                ფასის მოთხოვნა · მოგვიძიეთ
              </Link>
            </li>
            <li>
              <Link href="/wishlist" className="text-muted transition-colors hover:text-brand">
                სასურველები
              </Link>
            </li>
            <li>
              <Link href="/compare" className="text-muted transition-colors hover:text-brand">
                შედარება
              </Link>
            </li>
            {INFO_PAGES.map((page) => (
              <li key={page.slug}>
                <Link
                  href={infoPath(page.slug)}
                  className="text-muted transition-colors hover:text-brand"
                >
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <FooterHeading>კონტაქტი</FooterHeading>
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
            <li>{STORE.hours}</li>
          </ul>
        </div>

        <div>
          <FooterHeading>მიწოდება და გადახდა</FooterHeading>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
            <p>
              <Suspense fallback="მიწოდება მთელ საქართველოში.">
                <DeliveryTerms />
              </Suspense>
            </p>
            <p>საბანკო გადარიცხვა ინვოისით, წინასწარ. ადგილზე გადახდა არ ხდება.</p>
            <p>
              განვადება: საქართველოს ბანკი, კრედო ბანკი, თიბისი, კრისტალი. ნაწილ-ნაწილ: საქართველოს
              ბანკი, თიბისი.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page py-5 text-xs text-faint">© {STORE.name} · kera.ge</div>
      </div>
    </footer>
  );
}
