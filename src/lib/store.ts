// Shop identity and catalogue constants. Ported from legacy/src/config.js.
// Company requisites (name, tax id, bank, IBAN) are still open — see CLAUDE.md.

export const STORE = {
  name: "კერა",
  tagline: "საოჯახო ტექნიკა",
  phone: "+995 598 07 96 96",
  /** Digits only, for wa.me links. */
  whatsapp: "995598079696",
  email: "kera@kera.ge",
  hours: "ორშ–შაბ 10:00–19:00",
} as const;

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kera.ge";

export const CATEGORY_IDS = ["big", "bi", "home", "clim"] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORIES: readonly { id: CategoryId; name: string }[] = [
  { id: "big", name: "მსხვილი ტექნიკა" },
  { id: "bi", name: "ჩასაშენებელი" },
  { id: "home", name: "სამზარეულო და სახლი" },
  { id: "clim", name: "გათბობა / გაგრილება" },
];

export function whatsappUrl(text?: string): string {
  const base = `https://wa.me/${STORE.whatsapp}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function telUrl(): string {
  return `tel:${STORE.phone.replace(/[^\d+]/g, "")}`;
}
