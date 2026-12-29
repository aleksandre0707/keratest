"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { categoryPath } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/store";

/**
 * Category bar under the header. On the wide home page the same categories are
 * listed beside the slider, so the bar steps aside there.
 */
export function CategoryNav() {
  const pathname = usePathname();

  return (
    <div className={`border-b border-line bg-white ${pathname === "/" ? "lg:hidden" : ""}`}>
      <nav aria-label="კატეგორიები" className="container-page scrollbar-none overflow-x-auto">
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
                  {category.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
