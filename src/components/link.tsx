"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { localizeHref } from "@/lib/i18n/locale";
import { useLocale } from "./locale";

/**
 * next/link that keeps the visitor in their language: "/c/big" becomes
 * "/en/c/big" on the English site. Store pages use this one; the admin panel,
 * which has a single language, uses next/link directly.
 */
export function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const locale = useLocale();
  return (
    <NextLink href={typeof href === "string" ? localizeHref(locale, href) : href} {...props} />
  );
}
