import { dictFor, type Dict } from "./dict";
import { DEFAULT_LOCALE, isLocale, localePath, type Locale } from "./locale";

// Server actions cannot read the page's language from the address, so every
// store form carries it in a hidden field (<LangField />). It only chooses the
// wording of the answer and the address of the next page, so a forged value
// can do no more than answer in the other language.

export function formLocale(formData: FormData): Locale {
  const value = formData.get("lang");
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** The language, its dictionary and a helper for the next page's address. */
export function actionText(value: unknown): {
  locale: Locale;
  t: Dict;
  to: (path: string) => string;
} {
  const locale = isLocale(value) ? value : DEFAULT_LOCALE;
  return { locale, t: dictFor(locale), to: (path) => localePath(locale, path) };
}
