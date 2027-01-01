import { readImages, readSpecs, type AdminProduct } from "@/lib/admin-products";
import { requireAdmin } from "@/lib/supabase/admin";

// Runs as the signed-in admin. Cost and supplier price come from their own
// admin-only tables; row level security returns nothing there for anyone else.

const COLUMNS =
  "id, category, sub, brand, model, note, price, old_price, image_url, icon, active, sort, slug, description, specs, images, warranty, stock_status, lead_days, product_costs(cost), product_supplier_prices(supplier_price), product_sources(url)";

// One-to-one, but the API may return an object or a one-item list.
type One<T> = T | T[] | null;
const one = <T>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

type Row = {
  id: number;
  category: string;
  sub: string;
  brand: string;
  model: string;
  note: string;
  price: number;
  old_price: number | null;
  image_url: string;
  icon: string;
  active: boolean;
  sort: number;
  slug: string;
  description: string;
  specs: unknown;
  images: unknown;
  warranty: string;
  stock_status: string;
  lead_days: number | null;
  product_costs: One<{ cost: number }>;
  product_supplier_prices: One<{ supplier_price: number }>;
  product_sources: One<{ url: string }>;
};

function toProduct(row: Row): AdminProduct {
  const cost = one(row.product_costs);
  const supplier = one(row.product_supplier_prices);
  return {
    id: row.id,
    category: row.category,
    sub: row.sub,
    brand: row.brand,
    model: row.model,
    note: row.note,
    price: Number(row.price),
    oldPrice: row.old_price === null ? null : Number(row.old_price),
    imageUrl: row.image_url,
    icon: row.icon,
    active: row.active,
    sort: row.sort,
    slug: row.slug,
    description: row.description,
    specs: readSpecs(row.specs),
    images: readImages(row.images),
    warranty: row.warranty,
    stockStatus: row.stock_status,
    leadDays: row.lead_days,
    cost: cost ? Number(cost.cost) : null,
    supplierPrice: supplier ? Number(supplier.supplier_price) : null,
    sourceUrl: one(row.product_sources)?.url ?? "",
  };
}

/** Every product, hidden ones included, in storefront order. */
export async function getAdminProducts(): Promise<AdminProduct[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("products")
    .select(COLUMNS)
    .order("category")
    .order("sort")
    .order("id")
    .limit(5000);
  if (error) throw new Error(`Failed to load products: ${error.message}`);
  return (data as unknown as Row[]).map(toProduct);
}

export async function getAdminProduct(id: number): Promise<AdminProduct | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("products")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load product ${id}: ${error.message}`);
  return data ? toProduct(data as unknown as Row) : null;
}

/** Types and brands already in use, offered as suggestions in the editor. */
export async function getProductVocabulary(): Promise<{ subs: string[]; brands: string[] }> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("products").select("sub, brand").limit(5000);
  if (error) throw new Error(`Failed to load product types: ${error.message}`);
  const sorted = (values: string[]) =>
    [...new Set(values)].sort((a, b) => a.localeCompare(b, "ka"));
  return { subs: sorted(data.map((row) => row.sub)), brands: sorted(data.map((row) => row.brand)) };
}
