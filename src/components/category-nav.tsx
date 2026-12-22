"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { categoryPath } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/store";
import { ApplianceIcon } from "./appliance-icon";

export function CategoryNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="კატეგორიები"
      className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ul className="flex gap-1.5 sm:gap-2">
        {CATEGORIES.map((category) => {
          const href = categoryPath(category.id);
          const active = pathname === href;
          return (
            <li key={category.id} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active ? "bg-ink text-white" : "text-ink hover:bg-surface"
                }`}
              >
                <ApplianceIcon name={category.icon} className="size-4.5" />
                {category.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
