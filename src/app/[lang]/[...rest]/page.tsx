import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GONE_SEGMENT, MISSING_SEGMENT } from "@/lib/i18n/locale";
import NotFound from "../not-found";

// The 404 page as an ordinary prerendered page (/_missing), which
// src/proxy.ts serves with a 404 status: complete HTML in the visitor's
// language. Every other address here, /_gone included, is a plain notFound().
export function generateStaticParams() {
  return [{ rest: [MISSING_SEGMENT] }, { rest: [GONE_SEGMENT] }];
}

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Missing({ params }: PageProps<"/[lang]/[...rest]">) {
  const { rest } = await params;
  if (rest.length !== 1 || rest[0] !== MISSING_SEGMENT) notFound();
  return <NotFound />;
}
