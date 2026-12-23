// Product photo uploads: what is accepted and where it lives. Pure functions.

export const PRODUCT_IMAGES_BUCKET = "product-images";
/** Matches the bucket's own limit; the browser shrinks photos well below this before sending. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Longest side, in pixels, a photo is scaled down to before upload. */
export const MAX_IMAGE_SIDE = 1600;

export type ImageType = { mime: string; ext: string };

const ascii = (bytes: Uint8Array, from: number, to: number) =>
  String.fromCharCode(...bytes.subarray(from, to));

/**
 * The picture format, read from the file's first bytes. The name and the
 * type the browser reports are chosen by whoever sends the file, so neither
 * is trusted.
 */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, i) => bytes[i] === byte)) {
    return { mime: "image/png", ext: "png" };
  }
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return { mime: "image/webp", ext: "webp" };
  }
  if (ascii(bytes, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(bytes, 8, 12))) {
    return { mime: "image/avif", ext: "avif" };
  }
  return null;
}

/** Public address prefix of the product photo bucket, e.g. https://x.supabase.co/storage/v1/object/public/product-images */
export function productImageBase(supabaseUrl: string): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}`;
}

/** Target size keeping the proportions, never enlarging. */
export function fitWithin(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export type StoredImage = { path: string; createdAt: string; bytes: number };

/** A photo uploaded moments ago may belong to a product that is still being edited. */
export const UNUSED_IMAGE_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * Photos in the bucket that no product shows any more and that are old
 * enough not to belong to an edit in progress.
 */
export function unusedImages(
  stored: readonly StoredImage[],
  productUrls: readonly string[],
  base: string,
  now: number,
): StoredImage[] {
  const used = new Set(productUrls);
  return stored.filter(
    (image) =>
      !used.has(`${base}/${image.path}`) &&
      now - new Date(image.createdAt).getTime() > UNUSED_IMAGE_GRACE_MS,
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} კბ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} მბ`;
}
