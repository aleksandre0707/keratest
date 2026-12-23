// Promo codes in the admin panel: form validation and how a code is described.
// What a code is worth at checkout is decided only by the database (promo_discount).
import { parseMoney } from "./admin-products";
import { formatGel } from "./format";

export type AdminPromo = {
  code: string;
  percent: number | null;
  amount: number | null;
  minTotal: number;
  active: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  used: number;
  createdAt: string;
};

export const PROMO_FIELDS = [
  "code",
  "percent",
  "amount",
  "min_total",
  "max_uses",
  "expires_at",
] as const;
export type PromoField = (typeof PROMO_FIELDS)[number];
export type PromoFields = Record<PromoField, string>;
export type PromoErrors = Partial<Record<PromoField, string>>;

export const EMPTY_PROMO: PromoFields = {
  code: "",
  percent: "",
  amount: "",
  min_total: "",
  max_uses: "",
  expires_at: "",
};

/** Checkout looks codes up in upper case with the spaces trimmed, so they are stored that way. */
export const normalizePromoCode = (value: string) => value.toUpperCase().replace(/\s+/g, "");

export function isPromoCode(value: string): boolean {
  return /^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(value);
}

export function readPromoFields(get: (field: PromoField) => unknown): PromoFields {
  const fields = { ...EMPTY_PROMO };
  for (const field of PROMO_FIELDS) {
    const value = get(field);
    fields[field] = typeof value === "string" ? value.trim() : "";
  }
  fields.code = normalizePromoCode(fields.code);
  return fields;
}

export type PromoRow = {
  code: string;
  percent: number | null;
  amount: number | null;
  min_total: number;
  max_uses: number | null;
  expires_at: string | null;
};

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/** `today` is the shop's date (Tbilisi), the same one the database compares against. */
export function validatePromo(
  fields: PromoFields,
  today: string,
): { row: PromoRow } | { errors: PromoErrors } {
  const errors: PromoErrors = {};

  if (!isPromoCode(fields.code)) {
    errors.code = "3–24 სიმბოლო: ლათინური ასოები, ციფრები, „-“ ან „_“.";
  }

  let percent: number | null = null;
  let amount: number | null = null;
  if (!fields.percent === !fields.amount) {
    errors.percent = "მიუთითეთ ან პროცენტი, ან თანხა.";
  } else if (fields.percent) {
    percent = parseMoney(fields.percent);
    if (percent === null || percent <= 0 || percent > 90) {
      errors.percent = "პროცენტი 1-დან 90-მდე.";
    }
  } else {
    amount = parseMoney(fields.amount);
    if (amount === null || amount <= 0 || amount > 100_000) errors.amount = "თანხა არასწორია.";
  }

  let minTotal = 0;
  if (fields.min_total) {
    const value = parseMoney(fields.min_total);
    if (value === null) errors.min_total = "თანხა არასწორია.";
    else minTotal = value;
  }
  // A fixed discount that swallows the whole order would make it free.
  if (amount !== null && !errors.amount && !errors.min_total && minTotal <= amount) {
    errors.min_total = "მინიმალური შეკვეთა ფასდაკლებაზე მეტი უნდა იყოს.";
  }

  let maxUses: number | null = null;
  if (fields.max_uses) {
    if (!/^\d{1,6}$/.test(fields.max_uses) || Number(fields.max_uses) < 1) {
      errors.max_uses = "ჩაწერეთ მთელი რიცხვი.";
    } else maxUses = Number(fields.max_uses);
  }

  if (fields.expires_at) {
    if (!isDate(fields.expires_at)) errors.expires_at = "თარიღი არასწორია.";
    else if (fields.expires_at < today) errors.expires_at = "თარიღი უკვე გასულია.";
  }

  if (Object.keys(errors).length > 0) return { errors };
  return {
    row: {
      code: fields.code,
      percent,
      amount,
      min_total: minTotal,
      max_uses: maxUses,
      expires_at: fields.expires_at || null,
    },
  };
}

export type PromoState = "active" | "off" | "expired" | "used_up";

export const PROMO_STATE: Record<PromoState, { label: string; tone: "ok" | "off" | "wait" }> = {
  active: { label: "მოქმედებს", tone: "ok" },
  off: { label: "გამორთული", tone: "off" },
  expired: { label: "ვადა გასულია", tone: "wait" },
  used_up: { label: "ამოწურულია", tone: "wait" },
};

/** Mirrors the order of the checks in the database's promo_discount. */
export function promoState(
  promo: Pick<AdminPromo, "active" | "expiresAt" | "maxUses" | "used">,
  today: string,
): PromoState {
  if (!promo.active) return "off";
  if (promo.expiresAt !== null && promo.expiresAt < today) return "expired";
  if (promo.maxUses !== null && promo.used >= promo.maxUses) return "used_up";
  return "active";
}

const shortDate = (date: string) => date.split("-").reverse().join(".");

export function promoDiscount(promo: Pick<AdminPromo, "percent" | "amount">): string {
  const parts = [];
  if (promo.percent !== null) parts.push(`−${promo.percent}%`);
  if (promo.amount !== null) parts.push(`−${formatGel(promo.amount)}`);
  return parts.join(" და ");
}

/** The conditions of a code in one line. */
export function promoTerms(
  promo: Pick<AdminPromo, "minTotal" | "maxUses" | "used" | "expiresAt">,
): string {
  const parts = [];
  if (promo.minTotal > 0) parts.push(`${formatGel(promo.minTotal)}-დან`);
  parts.push(
    promo.maxUses === null
      ? `გამოყენებულია ${promo.used}`
      : `გამოყენებულია ${promo.used} / ${promo.maxUses}`,
  );
  if (promo.expiresAt !== null) parts.push(`${shortDate(promo.expiresAt)}-ის ჩათვლით`);
  return parts.join(" · ");
}
