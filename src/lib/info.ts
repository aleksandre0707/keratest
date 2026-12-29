// Information pages (/page/<slug>). Kept apart from their content so the
// proxy can check slugs without loading any JSX.

import type { Locale } from "./i18n/locale";

export const INFO_PAGES = [
  { slug: "about", title: "ჩვენ შესახებ", titleEn: "About us" },
  { slug: "delivery", title: "მიწოდება", titleEn: "Delivery" },
  { slug: "returns", title: "დაბრუნება და გაცვლა", titleEn: "Returns and exchange" },
  { slug: "warranty", title: "გარანტია", titleEn: "Warranty" },
  { slug: "privacy", title: "კონფიდენციალურობა", titleEn: "Privacy" },
  { slug: "terms", title: "წესები და პირობები", titleEn: "Terms and conditions" },
] as const;

/** An information page's title in the given language. */
export function infoTitle(page: (typeof INFO_PAGES)[number], locale: Locale): string {
  return locale === "en" ? page.titleEn : page.title;
}

/**
 * The texts of these pages are samples until a lawyer has gone through them.
 * Set to true together with the reviewed texts (admin launch list reads it).
 */
export const LEGAL_REVIEWED = false;

export type InfoSlug = (typeof INFO_PAGES)[number]["slug"];

export function isInfoSlug(value: string): value is InfoSlug {
  return INFO_PAGES.some((page) => page.slug === value);
}

export function infoPath(slug: InfoSlug): string {
  return `/page/${slug}`;
}
