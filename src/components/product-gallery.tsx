"use client";

import { useState } from "react";
import { fmt } from "@/lib/i18n/format";
import { useUi } from "./locale";
import { ApplianceIcon } from "./appliance-icon";

type Props = {
  images: string[];
  alt: string;
  /** Placeholder shown under the photo and when no photo loads. */
  icon: string;
  discount: number;
  dimmed?: boolean;
};

// Supplier images are hot-linked on purpose and not copied to our servers
// (usage permission is still open), so next/image optimisation is not used.
/* eslint-disable @next/next/no-img-element */

/** Main photo with thumbnails. Photos that fail to load disappear instead of showing as broken. */
export function ProductGallery({ images, alt, icon, discount, dimmed = false }: Props) {
  const ui = useUi();
  const [failed, setFailed] = useState<readonly string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const usable = images.filter((src) => !failed.includes(src));
  const current = selected && usable.includes(selected) ? selected : usable[0];
  const markFailed = (src: string) => setFailed((list) => [...list, src]);

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-surface">
        <ApplianceIcon name={icon} className="absolute inset-0 m-auto size-1/4 text-line" />
        {current && (
          // The opaque panel hides the placeholder; the photo is multiplied onto it.
          <span className="absolute inset-0 bg-surface">
            <img
              key={current}
              src={current}
              alt={alt}
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => markFailed(current)}
              className={`absolute inset-0 size-full object-contain p-6 mix-blend-multiply sm:p-10 ${dimmed ? "grayscale" : ""}`}
            />
          </span>
        )}
        {/* Washes out a sold-out product without letting the placeholder show through. */}
        {dimmed && <span className="absolute inset-0 bg-white/50" />}
        {discount > 0 && (
          <span className="absolute top-4 left-4 rounded-lg bg-white/90 px-2 py-1 text-[15px] font-bold text-brand tabular-nums">
            −{discount}%
          </span>
        )}
      </div>

      {usable.length > 1 && (
        <ul className="scrollbar-none mt-3 flex gap-2 overflow-x-auto p-0.5">
          {usable.map((src, index) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => setSelected(src)}
                aria-label={fmt(ui.image, { n: index + 1 })}
                aria-current={src === current ? "true" : undefined}
                className={`relative block size-16 cursor-pointer overflow-hidden rounded-xl border bg-surface transition-colors sm:size-20 ${
                  src === current
                    ? "border-brand ring-1 ring-brand"
                    : "border-line hover:border-faint"
                }`}
              >
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => markFailed(src)}
                  className="absolute inset-0 size-full object-contain p-1.5 mix-blend-multiply"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
