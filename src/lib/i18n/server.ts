import { lang } from "next/root-params";
import { cache } from "react";
import { dictFor, type Dict } from "./dict";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locale";

// The language of the page being rendered, read from the [lang] segment.
// Works in Server Components, generateMetadata and cached functions; not in
// Server Actions or Route Handlers (those get the language passed in).

export const getLocale = cache(async (): Promise<Locale> => {
  const value = await lang();
  return isLocale(value) ? value : DEFAULT_LOCALE;
});

export async function getDict(): Promise<Dict> {
  return dictFor(await getLocale());
}
