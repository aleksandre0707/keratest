// Admin side of price requests and one-off offers. Pure functions.

import { formatGel } from "./format";
import { REQUEST_STATUS } from "./request";

// ---------- requests ----------

export type AdminRequestItem =
  | { kind: "product"; name: string; qty: number; price: number | null }
  | { kind: "custom"; name: string; qty: number };

export type AdminRequest = {
  id: number;
  kind: string;
  status: string;
  customerName: string;
  phone: string;
  company: string;
  taxId: string;
  city: string;
  note: string;
  adminNote: string;
  createdAt: string;
  seen: boolean;
  hasAccount: boolean;
  items: AdminRequestItem[];
};

/** Stored items, tolerant of whatever older rows hold. */
export function parseRequestItems(raw: unknown): AdminRequestItem[] {
  if (!Array.isArray(raw)) return [];
  const items: AdminRequestItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const qty = Math.max(1, Math.floor(Number(item.qty)) || 1);
    if (typeof item.custom === "string" && item.custom.trim()) {
      items.push({ kind: "custom", name: item.custom.trim(), qty });
    } else if (typeof item.name === "string" && item.name.trim()) {
      const price = Number(item.price);
      items.push({
        kind: "product",
        name: item.name.trim(),
        qty,
        price: Number.isFinite(price) && price > 0 ? price : null,
      });
    }
  }
  return items;
}

export const REQUEST_STATUS_IDS = Object.keys(REQUEST_STATUS);
export const MAX_ADMIN_NOTE = 1000;

export const REQUEST_FILTERS: readonly { id: string; label: string }[] = [
  { id: "open", label: "ღია" },
  { id: "all", label: "ყველა" },
  ...REQUEST_STATUS_IDS.map((id) => ({ id, label: REQUEST_STATUS[id].label })),
];

type RawParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

export function parseRequestFilter(params: RawParams): string {
  const status = first(params.status);
  return REQUEST_FILTERS.some((filter) => filter.id === status) ? status : "open";
}

export function filterRequests<T extends Pick<AdminRequest, "status">>(
  requests: readonly T[],
  filter: string,
): T[] {
  if (filter === "all") return [...requests];
  return requests.filter((request) =>
    filter === "open" ? request.status !== "closed" : request.status === filter,
  );
}

export type RequestReply = { id: number; status: string; adminNote: string };

export function readRequestReply(
  get: (field: string) => unknown,
): RequestReply | { error: string } {
  const id = Number(get("id"));
  const status = String(get("status") ?? "");
  const adminNote = String(get("admin_note") ?? "").trim();
  if (!Number.isSafeInteger(id) || id <= 0 || !REQUEST_STATUS_IDS.includes(status)) {
    return { error: "არასწორი მონაცემები." };
  }
  if (adminNote.length > MAX_ADMIN_NOTE) {
    return { error: `პასუხი ძალიან გრძელია (მაქს. ${MAX_ADMIN_NOTE} სიმბოლო).` };
  }
  return { id, status, adminNote };
}

// ---------- offers ----------

/** Product kinds an offer can carry: the label the customer sees and its icon. */
export const OFFER_TYPES: readonly { id: string; icon: string; label: string }[] = [
  { id: "wash", icon: "wash", label: "სარეცხი მანქანა" },
  { id: "fridge", icon: "fridge", label: "მაცივარი" },
  { id: "dish", icon: "dish", label: "ჭურჭლის სარეცხი" },
  { id: "cooker", icon: "cooker", label: "გაზქურა" },
  { id: "hob", icon: "hob", label: "ზედა პანელი" },
  { id: "oven", icon: "oven", label: "ღუმელი" },
  { id: "hood", icon: "hood", label: "გამწოვი" },
  { id: "micro", icon: "micro", label: "მიკროტალღური" },
  { id: "vac", icon: "vac", label: "მტვერსასრუტი" },
  { id: "kettle", icon: "kettle", label: "წვრილი ტექნიკა" },
  { id: "heat", icon: "heat", label: "გამათბობელი" },
  { id: "ac", icon: "ac", label: "კონდიციონერი" },
  { id: "other", icon: "fridge", label: "სხვა" },
];

export const OFFER_DAYS = [3, 7, 14] as const;
export const DEFAULT_OFFER_DAYS = 7;

export type OfferFields = {
  customer_name: string;
  phone: string;
  name: string;
  type: string;
  note: string;
  qty: string;
  price: string;
  old_price: string;
  cost: string;
  days: string;
};
export const OFFER_FIELDS = [
  "customer_name",
  "phone",
  "name",
  "type",
  "note",
  "qty",
  "price",
  "old_price",
  "cost",
  "days",
] as const satisfies readonly (keyof OfferFields)[];

export const EMPTY_OFFER: OfferFields = {
  customer_name: "",
  phone: "",
  name: "",
  type: OFFER_TYPES[0].id,
  note: "",
  qty: "1",
  price: "",
  old_price: "",
  cost: "",
  days: String(DEFAULT_OFFER_DAYS),
};

export function readOfferFields(get: (field: keyof OfferFields) => unknown): OfferFields {
  const fields = { ...EMPTY_OFFER };
  for (const field of OFFER_FIELDS) {
    const value = get(field);
    fields[field] = typeof value === "string" ? value.trim().slice(0, 400) : "";
  }
  return fields;
}

export type OfferRow = {
  customer_name: string;
  phone: string;
  name: string;
  type: string;
  icon: string;
  note: string;
  qty: number;
  price: number;
  old_price: number | null;
  cost: number | null;
  expires_at: string;
};

export type OfferErrors = Partial<Record<keyof OfferFields, string>>;

/** "1 299,50" and "1299.5" both mean the same amount; null when not a number. */
function money(text: string): number | null {
  if (!/^\d[\d\s]*([.,]\d{1,2})?$/.test(text)) return null;
  const value = Number(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

const MAX_PRICE = 1_000_000;

export function validateOffer(
  fields: OfferFields,
  today: string,
): { row: OfferRow } | { errors: OfferErrors } {
  const errors: OfferErrors = {};

  if (!fields.name) errors.name = "ჩაწერეთ პროდუქტი.";
  else if (fields.name.length > 200) errors.name = "სახელი ძალიან გრძელია.";
  if (fields.customer_name.length > 100) errors.customer_name = "სახელი ძალიან გრძელია.";
  if (fields.phone.length > 30) errors.phone = "ტელეფონი ძალიან გრძელია.";
  if (fields.note.length > 300) errors.note = "ტექსტი ძალიან გრძელია (მაქს. 300 სიმბოლო).";

  const type = OFFER_TYPES.find((entry) => entry.id === fields.type);
  if (!type) errors.type = "აირჩიეთ ტიპი.";

  const qty = /^\d{1,4}$/.test(fields.qty) ? Number(fields.qty) : 0;
  if (qty < 1) errors.qty = "რაოდენობა 1-დან 9999-მდე.";

  const price = money(fields.price);
  if (price === null || price <= 0 || price > MAX_PRICE) errors.price = "ჩაწერეთ ფასი.";

  let oldPrice: number | null = null;
  if (fields.old_price) {
    oldPrice = money(fields.old_price);
    if (oldPrice === null || oldPrice > MAX_PRICE) errors.old_price = "ფასი არასწორია.";
    else if (price !== null && oldPrice <= price) {
      errors.old_price = "ძველი ფასი ახალზე მეტი უნდა იყოს.";
    }
  }

  let cost: number | null = null;
  if (fields.cost) {
    cost = money(fields.cost);
    if (cost === null || cost > MAX_PRICE) errors.cost = "თანხა არასწორია.";
  }

  const days = Number(fields.days);
  if (!OFFER_DAYS.some((allowed) => allowed === days)) errors.days = "აირჩიეთ ვადა.";

  if (Object.keys(errors).length > 0 || !type || price === null) return { errors };
  return {
    row: {
      customer_name: fields.customer_name,
      phone: fields.phone,
      name: fields.name,
      type: type.label,
      icon: type.icon,
      note: fields.note,
      qty,
      price,
      old_price: oldPrice,
      cost,
      expires_at: addDays(today, days),
    },
  };
}

/** Today's date in Tbilisi (offers expire by Tbilisi date in the database too). */
export function tbilisiToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tbilisi" }).format(now);
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** "K261223-7QXM": date plus four characters picked by the given random bytes. */
export function offerId(today: string, random: Uint8Array): string {
  const suffix = Array.from(random.slice(0, 4), (byte) => ID_ALPHABET[byte % 32]).join("");
  return `K${today.slice(2).replaceAll("-", "")}-${suffix}`;
}

export function isOfferId(value: string): boolean {
  return /^[A-Z0-9-]{4,24}$/.test(value);
}

export type AdminOffer = {
  id: string;
  token: string;
  customerName: string;
  phone: string;
  name: string;
  type: string;
  note: string;
  qty: number;
  price: number;
  oldPrice: number | null;
  cost: number | null;
  expiresAt: string;
  status: string;
  orderNumber: string | null;
  createdAt: string;
};

export type OfferState = "active" | "used" | "cancelled" | "expired";

export const OFFER_STATE: Record<
  OfferState,
  { label: string; tone: "info" | "ok" | "off" | "wait" }
> = {
  active: { label: "აქტიური", tone: "info" },
  used: { label: "გამოყენებული", tone: "ok" },
  cancelled: { label: "გაუქმებული", tone: "off" },
  expired: { label: "ვადაგასული", tone: "wait" },
};

export function offerState(
  offer: Pick<AdminOffer, "status" | "expiresAt">,
  today: string,
): OfferState {
  if (offer.status === "used" || offer.status === "cancelled") return offer.status;
  return offer.expiresAt < today ? "expired" : "active";
}

const shortDate = (date: string) => date.split("-").reverse().join(".");

/** The text sent to the customer with the offer link. */
export function offerMessage(
  offer: Pick<AdminOffer, "customerName" | "name" | "note" | "price" | "qty" | "expiresAt">,
  url: string,
): string {
  const greeting = offer.customerName ? `გამარჯობა, ${offer.customerName}!` : "გამარჯობა!";
  const details = offer.note ? ` (${offer.note})` : "";
  const qty = offer.qty > 1 ? ` × ${offer.qty}` : "";
  return `${greeting} თქვენთვის მოვიძიეთ: ${offer.name}${details} — ${formatGel(offer.price)}${qty}.\nშეკვეთა შეგიძლიათ ამ ბმულით (მოქმედებს ${shortDate(offer.expiresAt)}-ის ჩათვლით):\n${url}`;
}

/** Form values for a new offer started from one line of a request. */
export function offerDraft(request: AdminRequest, index: number): OfferFields {
  const item = request.items[index] ?? request.items[0];
  return {
    ...EMPTY_OFFER,
    customer_name: request.customerName,
    phone: request.phone,
    // Catalogue lines are stored as "Brand Model (type)"; the type has its own field.
    name: item ? item.name.replace(/\s*\([^()]*\)$/, "") : "",
    qty: String(item?.qty ?? 1),
  };
}
