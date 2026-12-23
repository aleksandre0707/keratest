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

export const CATEGORIES: readonly {
  id: CategoryId;
  name: string;
  /** Key into the appliance icon set. */
  icon: string;
  /** Short line for category tiles and meta descriptions. */
  blurb: string;
}[] = [
  {
    id: "big",
    name: "მსხვილი ტექნიკა",
    icon: "fridge",
    blurb: "მაცივრები, სარეცხი მანქანები, გაზქურები",
  },
  { id: "bi", name: "ჩასაშენებელი", icon: "hob", blurb: "ზედა პანელები, ღუმელები, გამწოვები" },
  {
    id: "home",
    name: "სამზარეულო და სახლი",
    icon: "micro",
    blurb: "მიკროტალღური, მტვერსასრუტი, წვრილი ტექნიკა",
  },
  {
    id: "clim",
    name: "გათბობა / გაგრილება",
    icon: "heat",
    blurb: "გამათბობლები და კონდიციონერები",
  },
];

export function whatsappUrl(text?: string): string {
  const base = `https://wa.me/${STORE.whatsapp}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function telUrl(): string {
  return `tel:${STORE.phone.replace(/[^\d+]/g, "")}`;
}

/**
 * Seller requisites for invoices. Still open (see CLAUDE.md): while these are
 * empty the order page says the requisites will be sent by an operator
 * instead of printing placeholders.
 */
export const REQUISITES = {
  company: "",
  taxId: "",
  /** Legal address, printed on invoices. */
  address: "",
  bank: "",
  iban: "",
} as const;

/** The shop as the seller on an invoice. */
export function seller() {
  return { name: STORE.name, phone: STORE.phone, email: STORE.email, ...REQUISITES };
}

export function hasRequisites(): boolean {
  return Boolean(REQUISITES.company && REQUISITES.bank && REQUISITES.iban);
}
