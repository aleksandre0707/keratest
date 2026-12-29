"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { localizeHref } from "@/lib/i18n/locale";
import { useLocale, useUi } from "./locale";

type Option = { id: string; label: string; href: string };

/** Sort dropdown; each option is a ready-made URL so the state lives in the address bar. */
export function SortSelect({ value, options }: { value: string; options: Option[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const locale = useLocale();
  const ui = useUi();

  return (
    <label className="flex min-w-0 flex-1 items-center text-sm sm:flex-none">
      <span className="sr-only">{ui.sort}</span>
      <select
        value={value}
        aria-busy={pending}
        onChange={(event) => {
          const next = options.find((o) => o.id === event.target.value);
          if (next)
            startTransition(() => router.push(localizeHref(locale, next.href), { scroll: false }));
        }}
        className="h-10 w-full min-w-0 cursor-pointer rounded-xl border border-line bg-white pr-8 pl-3 text-sm font-semibold text-ink transition-colors hover:border-faint/60"
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
