"use client";

import { createContext, useContext } from "react";
import { dictFor, type UiDict } from "@/lib/i18n/dict";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locale";

// The page's language for client components. The root layout provides it;
// without a provider (unit tests, the admin panel's own parts) it is Georgian.

const LocaleContext = createContext<{ locale: Locale; ui: UiDict }>({
  locale: DEFAULT_LOCALE,
  ui: dictFor(DEFAULT_LOCALE).ui,
});

export function LocaleProvider({
  locale,
  ui,
  children,
}: {
  locale: Locale;
  ui: UiDict;
  children: React.ReactNode;
}) {
  return <LocaleContext value={{ locale, ui }}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext).locale;
}

/** Interface text for client components, in the page's language. */
export function useUi(): UiDict {
  return useContext(LocaleContext).ui;
}
