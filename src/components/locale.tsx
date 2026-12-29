"use client";

import { createContext, useContext } from "react";
import type { UiDict } from "@/lib/i18n/dict";
import type { Locale } from "@/lib/i18n/locale";

// The page's language and the interface text client components need. The root
// layout provides both, so the dictionary itself never reaches the browser.

const LocaleContext = createContext<{ locale: Locale; ui: UiDict } | null>(null);

function useLocaleContext() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error("LocaleProvider is missing above this component");
  return value;
}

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
  return useLocaleContext().locale;
}

/** Interface text for client components, in the page's language. */
export function useUi(): UiDict {
  return useLocaleContext().ui;
}

/** Tells a server action which language the form was shown in. */
export function LangField() {
  return <input type="hidden" name="lang" value={useLocale()} />;
}
