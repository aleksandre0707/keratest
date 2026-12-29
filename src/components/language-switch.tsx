"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LANG_COOKIE,
  LOCALES,
  LOCALE_INFO,
  isUnlocalized,
  splitLocale,
  switchLocalePath,
  type Locale,
} from "@/lib/i18n/locale";
import { useLocale, useUi } from "./locale";

/**
 * Language capsule: two labels and a filled thumb that slides to the chosen
 * one. Each label is a real link to the same page in that language, so it
 * works without scripts; with them the thumb moves at once, the choice is
 * remembered and the query string is kept.
 */
export function LanguageSwitch() {
  const locale = useLocale();
  const ui = useUi();
  const pathname = usePathname();
  const router = useRouter();
  // Where the thumb is heading while the new page loads.
  const [target, setTarget] = useState<{ from: Locale; to: Locale } | null>(null);
  const shown = target && target.from === locale ? target.to : locale;

  // The panel has one language.
  if (isUnlocalized(splitLocale(pathname).path)) return null;

  return (
    <nav
      aria-label={ui.language}
      data-testid="language-switch"
      className="relative flex h-7 shrink-0 rounded-full bg-brand-soft p-0.5"
    >
      <span
        aria-hidden="true"
        className="absolute top-0.5 bottom-0.5 left-0.5 w-11 rounded-full bg-brand transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${LOCALES.indexOf(shown) * 100}%)` }}
      />
      {LOCALES.map((code) => {
        const info = LOCALE_INFO[code];
        const active = code === shown;
        return (
          <NextLink
            key={code}
            href={switchLocalePath(pathname, "", code)}
            hrefLang={code}
            lang={code}
            prefetch={false}
            aria-current={code === locale ? "true" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              // Remembered for a year, so the next visit opens in the same language.
              document.cookie = `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
              if (code === locale) return;
              setTarget({ from: locale, to: code });
              const { search, hash } = window.location;
              router.push(switchLocalePath(pathname, search, code) + hash);
            }}
            className={`relative flex w-11 items-center justify-center rounded-full text-xs font-semibold tracking-wide transition-colors duration-200 ${
              active ? "text-white" : "text-brand hover:text-brand-dark"
            }`}
          >
            {info.short}
            <span className="sr-only"> — {info.name}</span>
          </NextLink>
        );
      })}
    </nav>
  );
}
