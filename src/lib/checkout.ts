// Checkout rules shared by the form (instant feedback) and the server action
// (the check that counts). Pure functions only.

import { DEFAULT_LOCALE, type Locale } from "./i18n/locale";

/** Payment method strings are stored on the order and read by the database. */
export const TRANSFER = "საბანკო გადარიცხვა";

// Bank application links. Placeholders until partnership links exist (see CLAUDE.md, stage 5).
export const BANKS: readonly {
  /** Part of the stored payment value: never changes with the page's language. */
  name: string;
  en: string;
  installment?: string;
  split?: string;
}[] = [
  {
    name: "საქართველოს ბანკი",
    en: "Bank of Georgia",
    installment: "https://bankofgeorgia.ge",
    split: "https://bankofgeorgia.ge",
  },
  { name: "კრედო ბანკი", en: "Credo Bank", installment: "https://credobank.ge" },
  { name: "თიბისი", en: "TBC", installment: "https://tbcbank.ge", split: "https://tbcbank.ge" },
  { name: "კრისტალი", en: "Crystal", installment: "https://crystal.ge" },
];

export type PaymentKind = "transfer" | "installment" | "split";

export type PaymentOption = {
  /** Exact value stored as orders.payment. */
  value: string;
  kind: PaymentKind;
  label: string;
  hint?: string;
  /** Bank page the buyer continues on after ordering. */
  url?: string;
};

// Kept here and not in the dictionary: these rules also run in the browser,
// and the Georgian words are the stored values.
const PAYMENT_WORDS: Record<
  Locale,
  { transferTitle: string; transfer: string; hint: string; installment: string; split: string }
> = {
  ka: {
    transferTitle: "გადარიცხვა",
    transfer: TRANSFER,
    hint: "ინვოისით · წინასწარ",
    installment: "განვადება",
    split: "ნაწილ-ნაწილ",
  },
  en: {
    transferTitle: "Transfer",
    transfer: "Bank transfer",
    hint: "By invoice · in advance",
    installment: "Instalments",
    split: "Pay in parts",
  },
};

export type PaymentGroup = { title: string; options: PaymentOption[] };

/** The payment choices. `value` is always the Georgian string the order stores. */
export function paymentGroups(locale: Locale = DEFAULT_LOCALE): PaymentGroup[] {
  const words = PAYMENT_WORDS[locale];
  const bank = (b: (typeof BANKS)[number]) => (locale === "en" ? b.en : b.name);
  return [
    {
      title: words.transferTitle,
      options: [{ value: TRANSFER, kind: "transfer", label: words.transfer, hint: words.hint }],
    },
    {
      title: words.installment,
      options: BANKS.filter((b) => b.installment).map((b) => ({
        value: `${PAYMENT_WORDS.ka.installment} — ${b.name}`,
        kind: "installment" as const,
        label: bank(b),
        url: b.installment,
      })),
    },
    {
      title: words.split,
      options: BANKS.filter((b) => b.split).map((b) => ({
        value: `${PAYMENT_WORDS.ka.split} — ${b.name}`,
        kind: "split" as const,
        label: bank(b),
        url: b.split,
      })),
    },
  ];
}

export const PAYMENT_GROUPS: readonly PaymentGroup[] = paymentGroups();

export function findPayment(
  value: string,
  locale: Locale = DEFAULT_LOCALE,
): PaymentOption | undefined {
  return paymentGroups(locale)
    .flatMap((group) => group.options)
    .find((option) => option.value === value);
}

/** A stored payment value as the visitor reads it; an unknown value is shown as stored. */
export function paymentLabel(value: string, locale: Locale = DEFAULT_LOCALE): string {
  if (locale === DEFAULT_LOCALE) return value;
  for (const group of paymentGroups(locale)) {
    const option = group.options.find((o) => o.value === value);
    if (option)
      return option.kind === "transfer" ? option.label : `${group.title} — ${option.label}`;
  }
  return value;
}

export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** Same rule as place_order: at least nine digits. */
export function isValidPhone(phone: string): boolean {
  const length = phoneDigits(phone).length;
  return length >= 9 && length <= 15;
}

export const CUSTOMER_FIELDS = [
  "name",
  "phone",
  "city",
  "address",
  "company",
  "tax_id",
  "email",
  "note",
] as const;
export type CustomerField = (typeof CUSTOMER_FIELDS)[number];
export type Customer = Record<CustomerField, string>;

const MAX_LENGTH: Record<CustomerField, number> = {
  name: 100,
  phone: 30,
  city: 60,
  address: 200,
  company: 120,
  tax_id: 20,
  email: 120,
  note: 500,
};

export type CheckoutField = CustomerField | "payment" | "agree";
export type FieldErrors = Partial<Record<CheckoutField, string>>;

/** Trims and bounds raw form values; unknown fields are ignored. */
export function readCustomer(get: (field: CustomerField) => unknown): Customer {
  const customer = {} as Customer;
  for (const field of CUSTOMER_FIELDS) {
    const value = get(field);
    customer[field] = (typeof value === "string" ? value : "").trim().slice(0, MAX_LENGTH[field]);
  }
  return customer;
}

/** The wording of each mistake, from the dictionary's `errors` in the page's language. */
export type CheckoutMessages = Record<
  "name" | "phone" | "address" | "email" | "payment" | "agree",
  string
>;

export function validateCheckout(
  customer: Customer,
  payment: string,
  agreed: boolean,
  messages: CheckoutMessages,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!customer.name) errors.name = messages.name;
  if (!isValidPhone(customer.phone)) errors.phone = messages.phone;
  if (!customer.address) errors.address = messages.address;
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    errors.email = messages.email;
  }
  if (!findPayment(payment)) errors.payment = messages.payment;
  if (!agreed) errors.agree = messages.agree;
  return errors;
}

/** Order numbers look like K-1001. */
export function isOrderNumber(value: string): boolean {
  return /^K-\d{1,12}$/.test(value);
}

export function normalizeOrderNumber(value: string): string {
  const text = value.trim().toUpperCase().replace(/\s+/g, "");
  // People type "1001", "k1001" or "K 1001" for K-1001.
  const loose = /^K?-?(\d+)$/.exec(text);
  return loose ? `K-${loose[1]}` : text;
}

export const ORDER_STATUS: Record<string, { label: string; tone: "info" | "wait" | "ok" | "off" }> =
  {
    new: { label: "ახალი", tone: "info" },
    awaiting_payment: { label: "ელოდება გადახდას", tone: "wait" },
    paid: { label: "გადახდილი", tone: "ok" },
    shipped: { label: "გზაშია", tone: "info" },
    delivered: { label: "მიტანილი", tone: "ok" },
    cancelled: { label: "გაუქმებული", tone: "off" },
  };

const STATUS_EN: Record<string, string> = {
  new: "New",
  awaiting_payment: "Awaiting payment",
  paid: "Paid",
  shipped: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** An order's status as the visitor reads it; an unknown status is shown as stored. */
export function orderStatus(
  status: string,
  locale: Locale = DEFAULT_LOCALE,
): { label: string; tone: "info" | "wait" | "ok" | "off" } {
  const known = ORDER_STATUS[status];
  if (!known) return { label: status, tone: "info" };
  return locale === "en" ? { ...known, label: STATUS_EN[status] ?? known.label } : known;
}

export type OrderView = {
  number: string;
  status: string;
  payment: string;
  invoiceNo: string | null;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  promoCode: string | null;
  total: number;
  createdAt: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  company: string;
  taxId: string;
  items: { name: string; qty: number; price: number }[];
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function amount(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Shapes the JSON returned by track_order() into a typed view; null when it is not an order. */
export function parseOrder(data: unknown): OrderView | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  if (!isOrderNumber(text(o.number))) return null;

  const items = Array.isArray(o.items) ? o.items : [];
  const total = amount(o.total);
  return {
    number: text(o.number),
    status: text(o.status),
    payment: text(o.payment),
    invoiceNo: text(o.invoice_no) || null,
    subtotal: o.subtotal == null ? total : amount(o.subtotal),
    discount: amount(o.discount),
    deliveryFee: amount(o.delivery_fee),
    promoCode: text(o.promo_code) || null,
    total,
    createdAt: text(o.created_at),
    customerName: text(o.customer_name),
    phone: text(o.phone),
    city: text(o.city),
    address: text(o.address),
    company: text(o.company),
    taxId: text(o.tax_id),
    items: items
      .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      .map((item) => ({
        name: text(item.name),
        qty: amount(item.qty),
        price: amount(item.price),
      })),
  };
}
