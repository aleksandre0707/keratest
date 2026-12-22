import type { Metadata, Viewport } from "next";
import { Noto_Sans_Georgian } from "next/font/google";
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
    "კერა — საოჯახო ტექნიკის ონლაინ მაღაზია: მაცივრები, სარეცხი მანქანები, ჩასაშენებელი ტექნიკა, კონდიციონერები. მიწოდება მთელ საქართველოში.",
};

export const viewport: Viewport = {
  themeColor: "#1D4FD6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ka" className={`${georgian.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
