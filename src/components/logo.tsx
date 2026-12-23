import Link from "next/link";
import { STORE } from "@/lib/store";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <rect x="4" y="4" width="56" height="56" rx="14" fill="#1D4FD6" />
      <circle cx="16" cy="14" r="2.6" fill="#fff" />
      <circle cx="24" cy="14" r="2.6" fill="#F2542D" />
      <circle cx="32" cy="37" r="15.5" fill="none" stroke="#fff" strokeWidth="3.5" />
      <text
        x="32"
        y="44.5"
        textAnchor="middle"
        fontFamily="var(--font-georgian), sans-serif"
        fontWeight="800"
        fontSize="22"
        fill="#fff"
      >
        კ
      </text>
    </svg>
  );
}

/** Mark only on phones (the search field needs the room); mark + name from `sm` up. */
export function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5">
      <LogoMark className="size-10" />
      {/* The link is named once, the same at every size; the visible words are decoration to a screen reader. */}
      <span className="sr-only">{STORE.name} — მთავარი გვერდი</span>
      <span aria-hidden="true" className="hidden leading-tight sm:block">
        <span className="block text-lg font-extrabold tracking-tight">{STORE.name}</span>
        <span className="block text-xs text-muted">{STORE.tagline}</span>
      </span>
    </Link>
  );
}
