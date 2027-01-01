import type { Metadata, Viewport } from "next";
import { Noto_Sans_Georgian } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { Assistant } from "@/components/assistant/assistant";
import { CompareBar } from "@/components/lists/compare-bar";
import { SiteFooter } from "@/components/site-footer";
import { Notice } from "@/components/notice";
import { SiteHeader } from "@/components/site-header";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { LocaleProvider } from "@/components/locale";
import { dictFor } from "@/lib/i18n/dict";
import { LOCALES, LOCALE_INFO, isLocale } from "@/lib/i18n/locale";
import { getLocale } from "@/lib/i18n/server";
import { isIndexable } from "@/lib/seo";
import { SITE_URL } from "@/lib/store";
import "../globals.css";

const georgian = Noto_Sans_Georgian({
  variable: "--font-georgian",
  subsets: ["georgian", "latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { store } = dictFor(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${store.name} — ${store.tagline}`,
      template: `%s — ${store.name}`,
    },
    description: store.description,
    applicationName: store.name,
    // Page titles and descriptions are filled in per page; these are the shared parts.
    openGraph: {
      type: "website",
      siteName: store.name,
      locale: LOCALE_INFO[locale].og,
      // The image file sits outside the [lang] segment, so it is named here.
      images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
    // Phone numbers are already real links; stop iOS from guessing at other digits.
    formatDetection: { telephone: false },
    // Previews, staging and local copies stay out of search engines.
    ...(isIndexable(process.env) ? {} : { robots: { index: false, follow: false } }),
  };
}

export const viewport: Viewport = {
  themeColor: "#1D4FD6",
};

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  // Only the proxy's two languages reach this segment; anything else is a stray file path.
  if (!isLocale(lang)) notFound();
  const t = dictFor(lang);
  return (
    <html lang={lang} className={`${georgian.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <LocaleProvider locale={lang} ui={t.ui}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
          >
            {t.common.skipToContent}
          </a>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          {/* Reads the current path to pick up a confirmation after a redirect. */}
          <Suspense fallback={null}>
            <Notice />
          </Suspense>
          <WhatsAppButton />
          <Assistant />
          {/* Reads the current path to close itself on navigation, hence the boundary. */}
          <Suspense fallback={null}>
            <CartDrawer />
          </Suspense>
          {/* Reads the current path to hide itself on the comparison page. */}
          <Suspense fallback={null}>
            <CompareBar />
          </Suspense>
        </LocaleProvider>
      </body>
    </html>
  );
}
