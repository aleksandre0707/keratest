import Link from "next/link";

type Props = { page: number; pages: number; href: (page: number) => string; label: string };

const STEP =
  "inline-flex h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-brand hover:text-brand";
const STEP_OFF =
  "inline-flex h-10 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-faint";

/** Previous / next for a long admin list. Hidden while everything fits on one page. */
export function Pager({ page, pages, href, label }: Props) {
  if (pages <= 1 && page <= 1) return null;
  const last = Math.max(pages, 1);
  return (
    <nav
      aria-label={label}
      data-testid="pager"
      className="mt-5 flex items-center justify-between gap-3"
    >
      {page > 1 ? (
        // Opening a list page can mark rows as seen, so nothing is fetched ahead.
        <Link href={href(Math.min(page - 1, last))} prefetch={false} rel="prev" className={STEP}>
          ← წინა
        </Link>
      ) : (
        <span aria-disabled="true" className={STEP_OFF}>
          ← წინა
        </span>
      )}
      <p className="text-sm text-muted tabular-nums" aria-current="page">
        გვერდი {Math.min(page, last)} / {last}
      </p>
      {page < last ? (
        <Link href={href(page + 1)} prefetch={false} rel="next" className={STEP}>
          შემდეგი →
        </Link>
      ) : (
        <span aria-disabled="true" className={STEP_OFF}>
          შემდეგი →
        </span>
      )}
    </nav>
  );
}
