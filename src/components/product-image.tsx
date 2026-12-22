"use client";

import { useState } from "react";

/**
 * Product photo over the icon placeholder. Photos are remote supplier URLs and
 * may be missing or broken; on failure the image is dropped so the placeholder
 * underneath shows instead of a broken-image glyph.
 */
export function ProductImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;

  return (
    // Supplier images are hot-linked on purpose and not copied to our servers
    // (usage permission is still open), so next/image optimisation is not used.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="absolute inset-0 size-full bg-white object-contain p-4 transition-transform duration-300 group-hover:scale-[1.04]"
    />
  );
}
