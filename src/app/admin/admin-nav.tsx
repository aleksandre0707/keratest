"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type AdminTab = { href: string; label: string; badge?: number };

/** Section tabs of the admin panel; scrolls sideways on phones. */
export function AdminNav({ tabs }: { tabs: AdminTab[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="ადმინ-პანელი"
      className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ul className="flex gap-2">
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href} className="shrink-0">
              <Link
                href={tab.href}
                // Not prefetched: showing a list marks its new entries as seen.
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                  active ? "bg-ink text-white" : "bg-surface text-ink hover:bg-line/70"
                }`}
              >
                {tab.label}
                {!!tab.badge && (
                  <span
                    data-testid="admin-badge"
                    className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-strong px-1.5 text-[11px] leading-none font-bold text-white tabular-nums"
                  >
                    {tab.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
