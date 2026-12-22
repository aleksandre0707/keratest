// Checkout rules shared by the form (instant feedback) and the server action
// (the check that counts). Pure functions only.

/** Payment method strings are stored on the order and read by the database. */
export const TRANSFER = "საბანკო გადარიცხვა";

// Bank application links. Placeholders until partnership links exist (see CLAUDE.md, stage 5).
export const BANKS: readonly { name: string; installment?: string; split?: string }[] = [
  {
    name: "საქართველოს ბანკი",
    installment: "https://bankofgeorgia.ge",
    split: "https://bankofgeorgia.ge",
  },
  { name: "კრედო ბანკი", installment: "https://credobank.ge" },
  { name: "თიბისი", installment: "https://tbcbank.ge", split: "https://tbcbank.ge" },
  { name: "კრისტალი", installment: "https://crystal.ge" },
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

export const PAYMENT_GROUPS: readonly { title: string; options: PaymentOption[] }[] = [
  {
    title: "გადარიცხვა",
    options: [{ value: TRANSFER, kind: "transfer", label: TRANSFER, hint: "ინვოისით · წინასწარ" }],
  },
  {
    title: "განვადება",
    options: BANKS.filter((b) => b.installment).map((b) => ({
      value: `განვადება — ${b.name}`,
      kind: "installment" as const,
      label: b.name,
      url: b.installment,
    })),
  },
  {
    title: "ნაწილ-ნაწილ",
    options: BANKS.filter((b) => b.split).map((b) => ({
      value: `ნაწილ-ნაწილ — ${b.name}`,
      kind: "split" as const,
      label: b.name,
      url: b.split,
    })),
  },
];

const PAYMENT_OPTIONS = PAYMENT_GROUPS.flatMap((group) => group.options);

export function findPayment(value: string): PaymentOption | undefined {
  return PAYMENT_OPTIONS.find((option) => option.value === value);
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

export function validateCheckout(
  customer: Customer,
  payment: string,
  agreed: boolean,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!customer.name) errors.name = "ჩაწერეთ სახელი და გვარი.";
  if (!isValidPhone(customer.phone)) {
    errors.phone = "ჩაწერეთ მობილურის ნომერი — მაგ.: 598 07 96 96";
  }
  if (!customer.address) errors.address = "ჩაწერეთ მიწოდების მისამართი.";
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    errors.email = "ელ. ფოსტის მისამართი არასწორია.";
  }
  if (!findPayment(payment)) errors.payment = "აირჩიეთ გადახდის ფორმა.";
  if (!agreed) errors.agree = "მონიშნეთ, რომ ეთანხმებით წესებსა და პირობებს.";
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
