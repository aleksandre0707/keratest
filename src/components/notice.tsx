"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type AnimationEvent } from "react";
import { NOTICE_COOKIE, NOTICE_TONES, type NoticeKey } from "@/lib/auth";
import { useUi } from "./locale";
import { CheckIcon, CloseIcon, UserIcon } from "./icons";

/** Used only when motion is reduced; otherwise the timer bar's animation ends the notice. */
const SHOWN_FOR = 7000;

const TONES = {
  ok: { badge: "bg-ok-soft text-ok", bar: "bg-ok", Icon: CheckIcon },
  info: { badge: "bg-brand-soft text-brand", bar: "bg-brand", Icon: UserIcon },
} as const;

function takeNotice(): NoticeKey | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${NOTICE_COOKIE}=([a-z-]+)`));
  if (!match) return null;
  // Read once: the marker is dropped as soon as it has been seen.
  document.cookie = `${NOTICE_COOKIE}=; path=/; max-age=0; samesite=lax`;
  return match[1] in NOTICE_TONES ? (match[1] as NoticeKey) : null;
}

/**
 * A short confirmation after an action that ends in a redirect (sign-up,
 * sign-in, sign-out): the server leaves a marker, the next page shows it once.
 * Read in the browser, so pages stay prerendered.
 */
export function Notice() {
  const pathname = usePathname();
  const ui = useUi();
  const [notice, setNotice] = useState<NoticeKey | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // After the navigation has settled, not during it.
    const timer = window.setTimeout(() => {
      const next = takeNotice();
      if (!next) return;
      setLeaving(false);
      setNotice(next);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!notice || !window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setNotice(null), SHOWN_FOR);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // The card's own animations drive its life: the timer bar running out starts
  // the exit, and the exit finishing removes the card.
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.animationName === "notice-timer") setLeaving(true);
    if (event.animationName === "notice-out") {
      setNotice(null);
      setLeaving(false);
    }
  };

  const content = notice ? ui.notices[notice] : null;
  const tone = notice ? TONES[NOTICE_TONES[notice]] : null;

  return (
    // The live region is always present, so screen readers announce what appears in it.
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-44 sm:justify-end sm:px-5 print:hidden"
    >
      {content && tone && (
        <div
          key={notice}
          data-testid="notice"
          onAnimationEnd={onAnimationEnd}
          className={`group shadow-notice pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl border border-line bg-white py-3.5 pr-2.5 pl-3.5 ${
            leaving ? "animate-notice-out" : "animate-notice-in"
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex size-10 shrink-0 items-center justify-center rounded-full ${tone.badge}`}
          >
            <tone.Icon className="size-5" />
          </span>
          <p className="min-w-0 flex-1 self-center">
            <span className="block text-[15px] leading-snug font-bold text-ink">
              {content.title}
            </span>
            <span className="mt-0.5 block text-[13px] leading-snug text-muted">{content.text}</span>
          </p>
          <button
            type="button"
            onClick={() => setLeaving(true)}
            aria-label={ui.noticeClose}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-faint transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon className="size-4" />
          </button>
          {/* Time left; it waits while the card is hovered or focused. */}
          <span
            aria-hidden="true"
            className={`animate-notice-timer absolute bottom-0 left-0 h-[3px] w-full origin-left rounded-full group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused] motion-reduce:hidden ${tone.bar}`}
          />
        </div>
      )}
    </div>
  );
}
