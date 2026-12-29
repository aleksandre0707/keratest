// Home page slides: what the admin form accepts. Pure functions, no I/O.

/** How many slides the home page shows at once. */
export const MAX_ACTIVE_SLIDES = 6;

export type SlideFields = {
  label: string;
  title: string;
  note: string;
  href: string;
  image_url: string;
  sort: string;
  active: string;
};

export const SLIDE_FIELDS = [
  "label",
  "title",
  "note",
  "href",
  "image_url",
  "sort",
  "active",
] as const;

export const EMPTY_SLIDE: SlideFields = {
  label: "",
  title: "",
  note: "",
  href: "",
  image_url: "",
  sort: "0",
  active: "on",
};

export type SlideErrors = Partial<Record<keyof SlideFields, string>>;

export type SlideRow = {
  label: string;
  title: string;
  note: string;
  href: string;
  image_url: string;
  sort: number;
  active: boolean;
};

export type AdminSlide = SlideRow & { id: number };

export function readSlideFields(get: (field: keyof SlideFields) => unknown): SlideFields {
  const fields = { ...EMPTY_SLIDE, active: "" };
  for (const field of SLIDE_FIELDS) {
    const value = get(field);
    if (typeof value === "string") fields[field] = value.trim();
  }
  return fields;
}

/**
 * A slide may only lead somewhere inside the shop: a path that starts with one
 * slash. Anything that a browser could read as another host is refused.
 */
export function isSitePath(value: string): boolean {
  if (value.length === 0 || value.length > 300) return false;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return false;
  // No spaces, control characters or backslashes anywhere.
  return !/[\s\\\u0000-\u001f\u007f]/.test(value);
}

/**
 * Checks the form. `isImage` decides whether a picture address is acceptable
 * (https or the shop's own bucket) — the same rule products use.
 */
export function validateSlide(
  fields: SlideFields,
  isImage: (url: string) => boolean,
): { row: SlideRow } | { errors: SlideErrors } {
  const errors: SlideErrors = {};

  if (!fields.title) errors.title = "ჩაწერეთ სათაური.";
  else if (fields.title.length > 80) errors.title = "სათაური ძალიან გრძელია (მაქს. 80 სიმბოლო).";
  if (fields.label.length > 40) errors.label = "ძალიან გრძელია (მაქს. 40 სიმბოლო).";
  if (fields.note.length > 160) errors.note = "ძალიან გრძელია (მაქს. 160 სიმბოლო).";

  if (!fields.href) errors.href = "ჩაწერეთ, სად გადავიდეს მყიდველი.";
  else if (!isSitePath(fields.href)) {
    errors.href = "მისამართი საიტის შიგნით უნდა იყოს და /-ით იწყებოდეს, მაგ.: /c/big";
  }

  if (fields.image_url && !isImage(fields.image_url)) {
    errors.image_url = "ბმული უნდა იწყებოდეს https://-ით.";
  }

  const sort = fields.sort === "" ? 0 : Number(fields.sort);
  if (!/^-?\d{1,4}$/.test(fields.sort || "0") || Math.abs(sort) > 1000) {
    errors.sort = "მთელი რიცხვი −1000-დან 1000-მდე.";
  }

  if (Object.keys(errors).length > 0) return { errors };
  return {
    row: {
      label: fields.label,
      title: fields.title,
      note: fields.note,
      href: fields.href,
      image_url: fields.image_url,
      sort,
      active: fields.active === "on",
    },
  };
}

/** The form filled in from a stored slide. */
export function slideToFields(slide: SlideRow): SlideFields {
  return {
    label: slide.label,
    title: slide.title,
    note: slide.note,
    href: slide.href,
    image_url: slide.image_url,
    sort: String(slide.sort),
    active: slide.active ? "on" : "",
  };
}

/**
 * Where an uploaded slide picture sits in the bucket ("slides/<file>"), or
 * null for a linked picture and for anything that is not a slide upload.
 */
export function slideUploadPath(url: string, bucketBase: string): string | null {
  if (!bucketBase || !url.startsWith(`${bucketBase}/slides/`)) return null;
  const name = url.slice(bucketBase.length + "/slides/".length);
  return /^[0-9a-f-]{36}\.(jpg|png|webp|avif)$/.test(name) ? `slides/${name}` : null;
}
