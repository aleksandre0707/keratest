// Admin product list and editor logic. Pure functions.

import { isSourceUrl } from "@/lib/price-source";
import { slugify } from "./catalog";
import { CATEGORY_IDS } from "./store";

export const STOCK_OPTIONS: readonly { id: string; label: string }[] = [
  { id: "in_stock", label: "მარაგშია" },
  { id: "order", label: "შეკვეთით" },
  { id: "out", label: "ამოიწურა" },
];

/** Icons a product without a photo can show. */
export const PRODUCT_ICONS: readonly { id: string; label: string }[] = [
  { id: "fridge", label: "მაცივარი" },
  { id: "wash", label: "სარეცხი მანქანა" },
  { id: "dish", label: "ჭურჭლის სარეცხი" },
  { id: "cooker", label: "გაზქურა" },
  { id: "hob", label: "ზედა პანელი" },
  { id: "oven", label: "ღუმელი" },
  { id: "hood", label: "გამწოვი" },
  { id: "micro", label: "მიკროტალღური" },
  { id: "vac", label: "მტვერსასრუტი" },
  { id: "kettle", label: "წვრილი ტექნიკა" },
  { id: "heat", label: "გამათბობელი" },
  { id: "ac", label: "კონდიციონერი" },
];

export type AdminProduct = {
  id: number;
  category: string;
  sub: string;
  brand: string;
  model: string;
  note: string;
  price: number;
  oldPrice: number | null;
  imageUrl: string;
  icon: string;
  active: boolean;
  sort: number;
  slug: string;
  description: string;
  specs: [string, string][];
  images: string[];
  warranty: string;
  stockStatus: string;
  leadDays: number | null;
  cost: number | null;
  supplierPrice: number | null;
  /** The shop page the price follows; empty when the price is set by hand. */
  sourceUrl: string;
};

// ---------- list ----------

export const PRODUCT_VIEWS: readonly { id: string; label: string }[] = [
  { id: "all", label: "ყველა" },
  { id: "hidden", label: "დამალული" },
  { id: "out", label: "ამოწურული" },
  { id: "nocost", label: "თვითღირებულების გარეშე" },
  { id: "bare", label: "აღწერის გარეშე" },
];

export type ProductQuery = { q: string; category: string; view: string };

type RawParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

export function parseProductQuery(params: RawParams): ProductQuery {
  const category = first(params.cat);
  const view = first(params.view);
  return {
    q: first(params.q).trim().slice(0, 80),
    category: (CATEGORY_IDS as readonly string[]).includes(category) ? category : "",
    view: PRODUCT_VIEWS.some((entry) => entry.id === view) ? view : "all",
  };
}

export function productListHref(query: Partial<ProductQuery>): string {
  const params = new URLSearchParams();
  if (query.category) params.set("cat", query.category);
  if (query.view && query.view !== "all") params.set("view", query.view);
  if (query.q) params.set("q", query.q);
  const text = params.toString();
  return text ? `/admin/products?${text}` : "/admin/products";
}

export function filterProducts<T extends AdminProduct>(
  products: readonly T[],
  query: ProductQuery,
): T[] {
  const words = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter((product) => {
    if (query.category && product.category !== query.category) return false;
    if (query.view === "hidden" && product.active) return false;
    if (query.view === "out" && product.stockStatus !== "out") return false;
    if (query.view === "nocost" && product.cost !== null) return false;
    if (query.view === "bare" && product.description && product.specs.length > 0) return false;
    const haystack = `${product.brand} ${product.model} ${product.sub} ${product.id}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** Margin over cost in GEL and as a share of the price; null without a cost. */
export function margin(
  price: number,
  cost: number | null,
): { gel: number; percent: number } | null {
  if (cost === null || !(price > 0)) return null;
  const gel = Math.round((price - cost) * 100) / 100;
  return { gel, percent: Math.round((gel / price) * 100) };
}

// ---------- specs and images as editable text ----------

export const MAX_SPECS = 40;
export const MAX_IMAGES = 10;

export function specsToText(specs: readonly (readonly [string, string])[]): string {
  return specs.map(([label, value]) => `${label}: ${value}`).join("\n");
}

/** One "name: value" per line. Lines without a colon are reported, not dropped silently. */
export function textToSpecs(text: string): { specs: [string, string][]; bad: string[] } {
  const specs: [string, string][] = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const at = line.indexOf(":");
    const label = at > 0 ? line.slice(0, at).trim() : "";
    const value = at > 0 ? line.slice(at + 1).trim() : "";
    if (label && value) specs.push([label, value]);
    else bad.push(line);
  }
  return { specs, bad };
}

/** Stored specs, tolerant of whatever older rows hold. */
export function readSpecs(raw: unknown): [string, string][] {
  if (!Array.isArray(raw)) return [];
  const cell = (value: unknown) =>
    typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  return raw.flatMap((row): [string, string][] => {
    if (!Array.isArray(row)) return [];
    const label = cell(row[0]);
    const value = cell(row[1]);
    return label && value ? [[label, value]] : [];
  });
}

export function readImages(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw.filter((url): url is string => typeof url === "string" && url.trim() !== "")
    : [];
}

/**
 * Only https pictures: the storefront is https, and anything else would be
 * blocked or unsafe. The one exception is the shop's own photo bucket, which
 * is plain http on a local development stack.
 */
export function isImageUrl(value: string, ownBucket = ""): boolean {
  if (value.length > 500 || /\s/.test(value)) return false;
  if (ownBucket && value.startsWith(`${ownBucket}/`)) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

// ---------- editor ----------

export const PRODUCT_FIELDS = [
  "category",
  "sub",
  "brand",
  "model",
  "note",
  "price",
  "old_price",
  "supplier_price",
  "source_url",
  "cost",
  "stock_status",
  "lead_days",
  "warranty",
  "icon",
  "image_url",
  "images",
  "description",
  "specs",
  "slug",
  "sort",
] as const;
export type ProductField = (typeof PRODUCT_FIELDS)[number];
export type ProductFields = Record<ProductField, string> & { active: boolean };
export type ProductErrors = Partial<Record<ProductField, string>>;

const MULTILINE: ReadonlySet<ProductField> = new Set(["images", "description", "specs"]);

export const EMPTY_PRODUCT: ProductFields = {
  category: CATEGORY_IDS[0],
  sub: "",
  brand: "",
  model: "",
  note: "",
  price: "",
  old_price: "",
  supplier_price: "",
  source_url: "",
  cost: "",
  stock_status: "in_stock",
  lead_days: "",
  warranty: "",
  icon: "fridge",
  image_url: "",
  images: "",
  description: "",
  specs: "",
  slug: "",
  sort: "0",
  active: true,
};

const amount = (value: number | null) => (value === null ? "" : String(value));

export function productToFields(product: AdminProduct): ProductFields {
  return {
    category: product.category,
    sub: product.sub,
    brand: product.brand,
    model: product.model,
    note: product.note,
    price: amount(product.price),
    old_price: amount(product.oldPrice),
    supplier_price: amount(product.supplierPrice),
    source_url: product.sourceUrl,
    cost: amount(product.cost),
    stock_status: product.stockStatus,
    lead_days: amount(product.leadDays),
    warranty: product.warranty,
    icon: product.icon,
    image_url: product.imageUrl,
    images: product.images.join("\n"),
    description: product.description,
    specs: specsToText(product.specs),
    slug: product.slug,
    sort: String(product.sort),
    active: product.active,
  };
}

export function readProductFields(get: (field: ProductField | "active") => unknown): ProductFields {
  const fields = { ...EMPTY_PRODUCT, active: get("active") === "on" };
  for (const field of PRODUCT_FIELDS) {
    const value = get(field);
    const text = typeof value === "string" ? value.trim() : "";
    fields[field] = MULTILINE.has(field) ? text.slice(0, 12000) : text.slice(0, 600);
  }
  return fields;
}

export type ProductRow = {
  category: string;
  sub: string;
  brand: string;
  model: string;
  note: string;
  price: number;
  old_price: number | null;
  stock_status: string;
  lead_days: number | null;
  warranty: string;
  icon: string;
  image_url: string;
  images: string[];
  description: string;
  specs: [string, string][];
  slug: string;
  sort: number;
  active: boolean;
};

export type ProductSave = {
  row: ProductRow;
  cost: number | null;
  supplierPrice: number | null;
  sourceUrl: string;
};

/** "1 299,50" and "1299.5" both mean the same amount; null when not a number. */
export function parseMoney(text: string): number | null {
  if (!/^\d[\d\s]*([.,]\d{1,2})?$/.test(text)) return null;
  const value = Number(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) && value <= 1_000_000 ? Math.round(value * 100) / 100 : null;
}

export function validateProduct(
  fields: ProductFields,
  ownBucket = "",
): ProductSave | { errors: ProductErrors } {
  const errors: ProductErrors = {};
  const need = (field: ProductField, max: number, message: string) => {
    if (!fields[field]) errors[field] = message;
    else if (fields[field].length > max) errors[field] = `მაქსიმუმ ${max} სიმბოლო.`;
  };
  const cap = (field: ProductField, max: number) => {
    if (fields[field].length > max) errors[field] = `მაქსიმუმ ${max} სიმბოლო.`;
  };

  if (!(CATEGORY_IDS as readonly string[]).includes(fields.category)) {
    errors.category = "აირჩიეთ კატეგორია.";
  }
  need("sub", 60, "ჩაწერეთ ტიპი, მაგ.: მაცივარი.");
  need("brand", 60, "ჩაწერეთ ბრენდი.");
  need("model", 80, "ჩაწერეთ მოდელი.");
  cap("note", 160);
  cap("warranty", 60);
  cap("description", 5000);

  const price = parseMoney(fields.price);
  if (price === null || price <= 0) errors.price = "ჩაწერეთ ფასი.";

  let oldPrice: number | null = null;
  if (fields.old_price) {
    oldPrice = parseMoney(fields.old_price);
    if (oldPrice === null) errors.old_price = "ფასი არასწორია.";
    else if (price !== null && oldPrice <= price) {
      errors.old_price = "ძველი ფასი ახალზე მეტი უნდა იყოს.";
    }
  }

  const optionalMoney = (field: "cost" | "supplier_price") => {
    if (!fields[field]) return null;
    const value = parseMoney(fields[field]);
    if (value === null) errors[field] = "თანხა არასწორია.";
    return value;
  };
  const cost = optionalMoney("cost");
  const supplierPrice = optionalMoney("supplier_price");
  const sourceUrl = fields.source_url;
  if (sourceUrl && !isSourceUrl(sourceUrl)) {
    errors.source_url =
      "ჩასვით პროდუქტის გვერდის ბმული ee.ge-დან ან megatechnica.ge-დან (https://…).";
  }

  if (!STOCK_OPTIONS.some((option) => option.id === fields.stock_status)) {
    errors.stock_status = "აირჩიეთ მარაგი.";
  }
  let leadDays: number | null = null;
  if (fields.lead_days) {
    if (/^\d{1,3}$/.test(fields.lead_days)) leadDays = Number(fields.lead_days);
    else errors.lead_days = "დღეების რაოდენობა, 0-დან 999-მდე.";
  }

  if (!PRODUCT_ICONS.some((icon) => icon.id === fields.icon)) errors.icon = "აირჩიეთ ხატულა.";

  if (fields.image_url && !isImageUrl(fields.image_url, ownBucket)) {
    errors.image_url = "ბმული უნდა იწყებოდეს https://-ით.";
  }
  const images = fields.images
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (images.length > MAX_IMAGES) errors.images = `მაქსიმუმ ${MAX_IMAGES} სურათი.`;
  else if (images.some((url) => !isImageUrl(url, ownBucket))) {
    errors.images = "ყოველი ხაზი უნდა იყოს https:// ბმული.";
  }

  const { specs, bad } = textToSpecs(fields.specs);
  if (bad.length > 0) errors.specs = `ხაზს აკლია „დასახელება: მნიშვნელობა“: ${bad[0].slice(0, 40)}`;
  else if (specs.length > MAX_SPECS) errors.specs = `მაქსიმუმ ${MAX_SPECS} ხაზი.`;
  else if (specs.some(([label, value]) => label.length > 60 || value.length > 200)) {
    errors.specs = "დასახელება მაქს. 60, მნიშვნელობა მაქს. 200 სიმბოლო.";
  }

  const slug = slugify(fields.slug || `${fields.brand}-${fields.model}`).slice(0, 80);
  if (fields.slug && !slug) errors.slug = "მხოლოდ ლათინური ასოები, ციფრები და ტირე.";

  let sort = 0;
  if (fields.sort) {
    if (/^-?\d{1,5}$/.test(fields.sort)) sort = Number(fields.sort);
    else errors.sort = "მთელი რიცხვი.";
  }

  if (Object.keys(errors).length > 0 || price === null) return { errors };
  return {
    row: {
      category: fields.category,
      sub: fields.sub,
      brand: fields.brand,
      model: fields.model,
      note: fields.note,
      price,
      old_price: oldPrice,
      stock_status: fields.stock_status,
      // A lead time only means something for products brought to order.
      lead_days: fields.stock_status === "order" ? leadDays : null,
      warranty: fields.warranty,
      icon: fields.icon,
      image_url: fields.image_url,
      images,
      description: fields.description,
      specs,
      slug,
      sort,
      active: fields.active,
    },
    cost,
    supplierPrice,
    sourceUrl,
  };
}

// ---------- quick edit in the list ----------

export type QuickEdit = {
  id: number;
  price: number;
  cost: number | null;
  stock_status: string;
  active: boolean;
};

export function readQuickEdit(get: (field: string) => unknown): QuickEdit | { error: string } {
  const text = (field: string) => String(get(field) ?? "").trim();
  const id = Number(text("id"));
  const price = parseMoney(text("price"));
  const cost = text("cost") ? parseMoney(text("cost")) : null;
  const stock = text("stock_status");
  if (!Number.isSafeInteger(id) || id <= 0) return { error: "არასწორი მონაცემები." };
  if (price === null || price <= 0) return { error: "ფასი არასწორია." };
  if (text("cost") && cost === null) return { error: "თვითღირებულება არასწორია." };
  if (!STOCK_OPTIONS.some((option) => option.id === stock)) return { error: "აირჩიეთ მარაგი." };
  return { id, price, cost, stock_status: stock, active: get("active") === "on" };
}
