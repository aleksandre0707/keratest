"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type RefObject } from "react";
import { localizeHref } from "@/lib/i18n/locale";
import { SearchIcon } from "./icons";
import { useLocale, useUi } from "./locale";

/**
 * Keeps the field in step with `?q=` after navigation. It renders nothing and
 * sits in its own Suspense boundary, so the input itself is part of the static
 * shell and is never swapped out — text typed before hydration is preserved.
 */
function SyncFromUrl({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  const q = useSearchParams().get("q") ?? "";
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const input = inputRef.current;
    const first = previous.current === null;
    previous.current = q;
    // On first load without a query, leave whatever the visitor already typed.
    if (!input || (first && q === "")) return;
    input.value = q;
  }, [q, inputRef]);

  return null;
}

/** Header search: a plain GET form to /search, enhanced with client navigation. */
export function SearchBox() {
  const inputRef = useRef<HTMLInputElement>(null);
  const locale = useLocale();
  const ui = useUi();

  return (
    <Form
      action={localizeHref(locale, "/search")}
      role="search"
      aria-label={ui.siteSearch}
      className="relative w-full"
    >
      <label htmlFor="site-search" className="sr-only">
        {ui.search}
      </label>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-brand" />
      <input
        ref={inputRef}
        id="site-search"
        name="q"
        type="search"
        placeholder={ui.searchPlaceholder}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={80}
        className="h-11 w-full rounded-xl border-[1.5px] border-brand/45 bg-white pr-4 pl-10 text-[15px] transition-[border-color,box-shadow] outline-none placeholder:text-faint hover:border-brand/70 focus:border-brand focus:shadow-[0_0_0_4px_rgb(114_80_201/0.14)]"
      />
      <Suspense fallback={null}>
        <SyncFromUrl inputRef={inputRef} />
      </Suspense>
    </Form>
  );
}
