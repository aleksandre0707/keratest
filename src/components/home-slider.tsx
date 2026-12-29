"use client";

import { Link } from "@/components/link";
import { fmt } from "@/lib/i18n/format";
import { useUi } from "./locale";
import { useCallback, useEffect, useRef, useState } from "react";

export type Slide = {
  id: number;
  href: string;
  label: string;
  title: string;
  note: string;
  /** Empty for a slide that is not a single product. */
  price: string;
  oldPrice: string | null;
  discount: number;
  image: string;
};

const INTERVAL_MS = 6000;

function Arrow({ flip }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`size-4 ${flip ? "rotate-180" : ""}`}
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function SlideImage({ src, eager }: { src: string; eager: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    // Supplier photos are hot-linked (see ProductImage), so next/image is not used.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="absolute inset-0 size-full object-contain mix-blend-multiply"
    />
  );
}

/**
 * Home page offers. The track is a native scroll-snap row, so swiping and
 * keyboard scrolling work without script; the script only adds the buttons and
 * the timer. Slides advance on their own until the visitor hovers, focuses or
 * presses pause, and never for visitors who asked for reduced motion.
 */
export function HomeSlider({ slides }: { slides: Slide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const many = slides.length > 1;

  const go = useCallback(
    (to: number) => {
      const el = track.current;
      if (!el) return;
      const next = (to + slides.length) % slides.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    },
    [slides.length],
  );

  useEffect(() => {
    if (!many || paused || held) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => go(index + 1), INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [many, paused, held, index, go]);

  const ui = useUi();
  const control =
    "flex size-8 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-muted transition-colors hover:border-brand hover:text-brand";

  return (
    <section
      aria-roledescription={ui.carousel}
      aria-label={ui.offers}
      data-testid="home-slider"
      className="relative min-w-0"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        ref={track}
        onScroll={(event) => {
          const el = event.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        // Positioned, so the visually hidden link text inside off-screen slides is
        // clipped with them instead of widening the page.
        className="scrollbar-none relative flex h-[25.5rem] snap-x snap-mandatory overflow-x-auto rounded-2xl bg-surface lg:h-[21.5rem]"
      >
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            role="group"
            aria-roledescription={ui.slide}
            aria-label={`${i + 1} / ${slides.length}`}
            data-testid="home-slide"
            className="grid h-full w-full shrink-0 snap-start grid-rows-[10rem_1fr] gap-x-8 px-5 pt-5 pb-14 lg:grid-cols-2 lg:grid-rows-1 lg:items-center lg:px-12 lg:pt-8 lg:pb-14"
          >
            <div className="relative lg:order-2 lg:h-64">
              <SlideImage src={slide.image} eager={i === 0} />
            </div>
            <div className="flex min-w-0 flex-col items-start pt-4 lg:pt-0">
              <p className="text-xs font-semibold tracking-[0.08em] text-muted">
                {slide.label}
                {slide.discount > 0 && (
                  <span className="ml-2 text-brand tabular-nums">−{slide.discount}%</span>
                )}
              </p>
              <h2 className="mt-2 line-clamp-2 text-2xl leading-tight font-bold tracking-tight lg:text-[2rem]">
                {slide.title}
              </h2>
              {slide.note && (
                <p className="mt-1.5 line-clamp-1 text-[15px] text-muted">{slide.note}</p>
              )}
              {slide.price && (
                <p className="mt-3 flex items-baseline gap-2 tabular-nums">
                  <span
                    className={`text-2xl font-bold tracking-tight ${slide.oldPrice ? "text-brand" : ""}`}
                  >
                    {slide.price}
                  </span>
                  {slide.oldPrice && <s className="text-sm text-ink">{slide.oldPrice}</s>}
                </p>
              )}
              <Link
                href={slide.href}
                className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-brand px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark"
              >
                {ui.view}
                <span className="sr-only">: {slide.title}</span>
              </Link>
            </div>
          </div>
        ))}
      </div>

      {many && (
        <div className="absolute bottom-3 left-5 flex items-center gap-1.5 lg:left-12">
          <button
            type="button"
            aria-label={ui.prevOffer}
            onClick={() => go(index - 1)}
            className={control}
          >
            <Arrow flip />
          </button>
          <div className="flex items-center">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                aria-label={fmt(ui.offerN, { n: i + 1 })}
                aria-current={i === index ? "true" : undefined}
                onClick={() => go(i)}
                className="group flex h-8 min-w-6 cursor-pointer items-center justify-center px-1"
              >
                <span
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === index ? "w-6 bg-brand" : "w-2 bg-brand/25 group-hover:bg-brand/50"
                  }`}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label={ui.nextOffer}
            onClick={() => go(index + 1)}
            className={control}
          >
            <Arrow />
          </button>
          <button
            type="button"
            aria-pressed={paused}
            aria-label={ui.pauseRotation}
            data-testid="slider-pause"
            onClick={() => setPaused((value) => !value)}
            className={`${control} ml-1 ${paused ? "border-brand text-brand" : ""}`}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3.5">
              {paused ? (
                <path d="M8 5v14l11-7z" />
              ) : (
                <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.500z" />
              )}
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}
