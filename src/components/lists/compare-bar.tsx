"use client";

import { Link } from "@/components/link";
import { splitLocale } from "@/lib/i18n/locale";
import { usePathname } from "next/navigation";
import { fmt } from "@/lib/i18n/format";
import { MAX_COMPARE, MAX_WISH } from "@/lib/lists";
import { useUi } from "../locale";
import { CloseIcon, CompareIcon } from "../icons";
import { clearCompare, useCompare, useListNotice } from "./store";

/**
 * Floating bar that follows the visitor while they collect products to
 * compare. Hidden on the comparison page itself. Leaves the bottom-right
 * corner to the WhatsApp button.
 */
export function CompareBar() {
  const count = useCompare().length;
  const notice = useListNotice();
  const pathname = usePathname();
  const ui = useUi();
  const onComparePage = splitLocale(pathname).path === "/compare";

  return (
    <aside
      aria-label={ui.compareList}
      className="storefront-float pointer-events-none fixed right-22 bottom-4 left-4 z-30 flex flex-col items-start gap-2 sm:right-auto sm:bottom-6 sm:left-6"
      aria-live="polite"
    >
      {notice && (
        <p
          role="status"
          className="pointer-events-auto rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {notice === "wish-full"
            ? fmt(ui.wishFull, { n: MAX_WISH })
            : fmt(ui.compareFull, { n: MAX_COMPARE })}
        </p>
      )}
      {count > 0 && !onComparePage && (
        <div
          data-testid="compare-bar"
          className="pointer-events-auto flex h-14 max-w-full items-center gap-1 rounded-2xl border border-line bg-white pr-1.5 pl-2 shadow-lg shadow-black/10"
        >
          <Link
            href="/compare"
            className="flex h-10 min-w-0 items-center gap-2.5 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            <CompareIcon className="size-4.5 shrink-0" />
            <span className="truncate">{ui.compare}</span>
            <span className="rounded-full bg-black/25 px-2 py-0.5 text-xs tabular-nums">
              {count}/{MAX_COMPARE}
            </span>
          </Link>
          <button
            type="button"
            onClick={clearCompare}
            aria-label={ui.compareClear}
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-faint transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
      )}
    </aside>
  );
}
