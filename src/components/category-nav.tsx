"use client";

import { Link } from "@/components/link";
import { usePathname } from "next/navigation";
import { categoryPath } from "@/lib/catalog";
import { splitLocale } from "@/lib/i18n/locale";
import { CATEGORIES, categoryText } from "@/lib/store";
import { useLocale, useUi } from "./locale";

/**
 * Category bar under the header. On the wide home page the same categories are
 * listed beside the slider, so the bar steps aside there.
 */
export function CategoryNav() {
  // Without the language, so "/en" is the home page too.
  const pathname = splitLocale(usePathname()).path;
  const locale = useLocale();
  const ui = useUi();

  return (
    <div className={`border-b border-line bg-white ${pathname === "/" ? "lg:hidden" : ""}`}>
      <nav aria-label={ui.categories} className="container-page scrollbar-none overflow-x-auto">
        <ul className="flex gap-6 sm:gap-8">
          {CATEGORIES.map((category) => {
            const href = categoryPath(category.id);
            const active = pathname === href;
            return (
              <li key={category.id} className="shrink-0">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-12 items-center border-b-2 text-sm whitespace-nowrap transition-colors ${
                    active
                      ? "border-brand font-semibold text-ink"
                      : "border-transparent font-medium text-muted hover:text-ink"
                  }`}
                >
                  {categoryText(category, locale).name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
