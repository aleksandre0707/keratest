import type { Metadata, Viewport } from "next";
import { Noto_Sans_Georgian } from "next/font/google";
import { Suspense } from "react";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { CompareBar } from "@/components/lists/compare-bar";
import { SiteFooter } from "@/components/site-footer";
import { Notice } from "@/components/notice";
import { SiteHeader } from "@/components/site-header";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { isIndexable } from "@/lib/seo";
import { SITE_URL, STORE } from "@/lib/store";
import "./globals.css";

const georgian = Noto_Sans_Georgian({
  variable: "--font-georgian",
  subsets: ["georgian", "latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${STORE.name} — ${STORE.tagline}`,
    template: `%s — ${STORE.name}`,
  },
  description:
    "კერა — საოჯახო ტექნიკის ონლაინ მაღაზია: მაცივრები, სარეცხი მანქანები, ჩასაშენებელი ტექნიკა, კონდიციონერები. მიწოდება მთელ საქართველოში, განვადება.",
  applicationName: STORE.name,
  // Page titles and descriptions are filled in per page; these are the shared parts.
  openGraph: { type: "website", siteName: STORE.name, locale: "ka_GE" },
  twitter: { card: "summary_large_image" },
  // Phone numbers are already real links; stop iOS from guessing at other digits.
  formatDetection: { telephone: false },
  // Previews, staging and local copies stay out of search engines.
  ...(isIndexable(process.env) ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = {
  themeColor: "#1D4FD6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ka" className={`${georgian.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          მთავარ შინაარსზე გადასვლა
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
        {/* Reads the current path to close itself on navigation, hence the boundary. */}
        <Suspense fallback={null}>
          <CartDrawer />
        </Suspense>
        {/* Reads the current path to hide itself on the comparison page. */}
        <Suspense fallback={null}>
          <CompareBar />
        </Suspense>
      </body>
    </html>
  );
}
