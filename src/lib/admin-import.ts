// Markup on supplier prices and CSV import of products. Pure functions.

import { isImageUrl, parseMoney, STOCK_OPTIONS } from "./admin-products";
import { slugify } from "./catalog";
import { CATEGORY_IDS } from "./store";

// ---------- markup ----------

export type Markup = { category: string; percent: number; fixed: number; round9: boolean };

/**
 * Shop price from a supplier price. Must stay identical to the database's
 * apply_markup(), which is what actually changes prices; this copy only
 * draws the preview.
 */
export function markupPrice(supplierPrice: number, markup: Omit<Markup, "category">): number {
  const raw = supplierPrice * (1 + markup.percent / 100) + markup.fixed;
  // The database computes this exactly; strip binary float noise (579.0000000001) so a
  // price sitting exactly on a ten is not pushed up to the next one.
  const value = Math.round(raw * 1e8) / 1e8;
  return Math.max(1, markup.round9 ? Math.ceil(value / 10) * 10 - 1 : Math.round(value));
}

export function readMarkup(get: (field: string) => unknown): Markup | { error: string } {
  const text = (field: string) =>
    String(get(field) ?? "")
      .trim()
      .replace(",", ".");
  const category = text("category");
  const percent = text("percent") === "" ? 0 : Number(text("percent"));
  const fixed = text("fixed") === "" ? 0 : Number(text("fixed"));
  if (category && !(CATEGORY_IDS as readonly string[]).includes(category)) {
    return { error: "კატეგორია არასწორია." };
  }
  if (!Number.isFinite(percent) || percent < -90 || percent > 500) {
    return { error: "ნამატი % უნდა იყოს −90-დან 500-მდე." };
  }
  if (!Number.isFinite(fixed) || Math.abs(fixed) > 100_000) {
    return { error: "ფიქსირებული თანხა არასწორია." };
  }
  return { category, percent, fixed, round9: get("round9") === "on" };
}

// ---------- CSV ----------

/** Rows of cells. Handles quotes, doubled quotes, line breaks inside quotes, and "," ";" or tab separators. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\ufeff/, "");
  const firstLine = text.split(/\r?\n/, 1)[0];
  const count = (char: string) => firstLine.split(char).length - 1;
  const separator = [",", ";", "\t"].reduce((best, char) =>
    count(char) > count(best) ? char : best,
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim()));
}

/** One cell, quoted when it has to be. */
export function csvCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return /[",;\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const IMPORT_COLUMNS = [
  "category",
  "sub",
  "brand",
  "model",
  "note",
  "price",
  "old_price",
  "supplier_price",
  "cost",
  "stock_status",
  "lead_days",
  "warranty",
  "image_url",
  "description",
  "specs",
] as const;
type Column = (typeof IMPORT_COLUMNS)[number];

/** Headers may be the column ids above or these Georgian names. */
const HEADER_ALIASES: Record<string, Column> = {
  კატეგორია: "category",
  ტიპი: "sub",
  ქვეკატეგორია: "sub",
  ბრენდი: "brand",
  მოდელი: "model",
  "მოკლე აღწერა": "note",
  ფასი: "price",
  "ძველი ფასი": "old_price",
  "მომწოდებლის ფასი": "supplier_price",
  თვითღირებულება: "cost",
  მარაგი: "stock_status",
  "მიწოდების ვადა": "lead_days",
  გარანტია: "warranty",
  სურათი: "image_url",
  აღწერა: "description",
  მახასიათებლები: "specs",
};

const STOCK_ALIASES: Record<string, string> = Object.fromEntries(
  STOCK_OPTIONS.flatMap((option) => [
    [option.id, option.id],
    [option.label.toLowerCase(), option.id],
  ]),
);

export const MAX_IMPORT_ROWS = 1000;
export const MAX_IMPORT_BYTES = 1_000_000;

export const IMPORT_TEMPLATE =
  `\ufeff${IMPORT_COLUMNS.join(",")}\r\n` +
  `big,მაცივარი,Beko,RCNA406I30W,"No Frost · 362 ლ",1299,1499,1199,1050,in_stock,,2 წელი,,"პროდუქტის აღწერა","მოცულობა: 362 ლ | ენერგოკლასი: A+"\r\n`;

/** What the database receives for one product; absent keys leave the stored value alone. */
export type ImportRow = {
  brand: string;
  model: string;
  category?: string;
  sub?: string;
  note?: string;
  price?: number;
  old_price?: number;
  supplier_price?: number;
  cost?: number;
  stock_status?: string;
  lead_days?: number;
  warranty?: string;
  image_url?: string;
  description?: string;
  specs?: [string, string][];
  slug?: string;
};

export type ImportIssue = { line: number; label: string; message: string };

export type ImportPlan = {
  rows: ImportRow[];
  add: number;
  update: number;
  issues: ImportIssue[];
  /** Problem with the file as a whole; nothing can be imported. */
  error?: string;
};

/** Products are matched by brand and model, ignoring letter case and spaces. */
export function productKey(brand: string, model: string): string {
  return `${brand}|${model}`.toLowerCase().replace(/\s+/g, "");
}

const LIMITS: Partial<Record<Column, number>> = {
  sub: 60,
  brand: 60,
  model: 80,
  note: 160,
  warranty: 60,
  description: 5000,
};

function readSpecsCell(cell: string): [string, string][] | null {
  const specs: [string, string][] = [];
  for (const part of cell.split("|")) {
    const text = part.trim();
    if (!text) continue;
    const at = text.indexOf(":");
    const label = at > 0 ? text.slice(0, at).trim() : "";
    const value = at > 0 ? text.slice(at + 1).trim() : "";
    if (!label || !value || label.length > 60 || value.length > 200) return null;
    specs.push([label, value]);
  }
  return specs.length <= 40 ? specs : null;
}

/**
 * Turns CSV text into rows ready for the database, plus a line-by-line list
 * of what could not be used. `existing` holds productKey() of every product
 * already in the catalogue.
 */
export function planImport(
  text: string,
  existing: ReadonlySet<string>,
  ownBucket = "",
): ImportPlan {
  const empty: ImportPlan = { rows: [], add: 0, update: 0, issues: [] };
  if (text.length > MAX_IMPORT_BYTES)
    return { ...empty, error: "ფაილი ძალიან დიდია (მაქს. 1 მბ)." };

  const table = parseCsv(text);
  if (table.length < 2) return { ...empty, error: "ფაილი ცარიელია ან მხოლოდ სათაურების ხაზია." };
  if (table.length - 1 > MAX_IMPORT_ROWS) {
    return { ...empty, error: `ერთ ფაილში მაქსიმუმ ${MAX_IMPORT_ROWS} პროდუქტი.` };
  }

  const columns = table[0].map((header) => {
    const name = header.trim().toLowerCase();
    return (IMPORT_COLUMNS as readonly string[]).includes(name)
      ? (name as Column)
      : (HEADER_ALIASES[name] ?? null);
  });
  if (!columns.includes("brand") || !columns.includes("model")) {
    return { ...empty, error: "საჭიროა სვეტები brand და model. ჩამოტვირთეთ შაბლონი." };
  }

  const plan: ImportPlan = { ...empty, rows: [], issues: [] };
  const seen = new Set<string>();

  table.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const cell = (column: Column) => {
      const at = columns.indexOf(column);
      return at >= 0 ? (cells[at] ?? "").trim() : "";
    };
    const brand = cell("brand");
    const model = cell("model");
    const label = `${brand} ${model}`.trim() || "—";
    const fail = (message: string) => plan.issues.push({ line, label, message });

    if (!brand || !model) return fail("ბრენდი ან მოდელი აკლია.");
    const key = productKey(brand, model);
    if (seen.has(key)) return fail("ეს პროდუქტი ფაილში მეორდება.");
    const isNew = !existing.has(key);

    const row: ImportRow = { brand, model };

    for (const column of ["sub", "note", "warranty", "description"] as const) {
      const value = cell(column);
      if (!value) continue;
      if (value.length > (LIMITS[column] ?? 600)) return fail(`${column}: ტექსტი ძალიან გრძელია.`);
      row[column] = value;
    }
    if (brand.length > 60 || model.length > 80) return fail("ბრენდი ან მოდელი ძალიან გრძელია.");

    const category = cell("category").toLowerCase();
    if (category) {
      if (!(CATEGORY_IDS as readonly string[]).includes(category)) {
        return fail(`category: ${CATEGORY_IDS.join(" / ")}.`);
      }
      row.category = category;
    }

    for (const column of ["price", "old_price", "supplier_price", "cost"] as const) {
      const value = cell(column);
      if (!value) continue;
      const amount = parseMoney(value);
      if (amount === null || (column === "price" && amount <= 0)) {
        return fail(`${column}: რიცხვი არასწორია.`);
      }
      row[column] = amount;
    }
    if (row.price !== undefined && row.old_price !== undefined && row.old_price <= row.price) {
      return fail("old_price ფასზე მეტი უნდა იყოს.");
    }

    const stock = cell("stock_status").toLowerCase();
    if (stock) {
      if (!STOCK_ALIASES[stock]) return fail("stock_status: in_stock / order / out.");
      row.stock_status = STOCK_ALIASES[stock];
    }
    const leadDays = cell("lead_days");
    if (leadDays) {
      if (!/^\d{1,3}$/.test(leadDays)) return fail("lead_days: დღეების რაოდენობა.");
      row.lead_days = Number(leadDays);
    }

    const image = cell("image_url");
    if (image) {
      if (!isImageUrl(image, ownBucket))
        return fail("image_url: ბმული უნდა იწყებოდეს https://-ით.");
      row.image_url = image;
    }

    const specs = cell("specs");
    if (specs) {
      const parsed = readSpecsCell(specs);
      if (!parsed) return fail("specs: „დასახელება: მნიშვნელობა | დასახელება: მნიშვნელობა“.");
      row.specs = parsed;
    }

    if (isNew) {
      if (!row.category || !row.sub || row.price === undefined) {
        return fail("ახალ პროდუქტს სჭირდება category, sub და price.");
      }
      row.slug = slugify(`${brand}-${model}`).slice(0, 80);
      plan.add += 1;
    } else plan.update += 1;

    seen.add(key);
    plan.rows.push(row);
  });

  return plan;
}
