import { cacheLife, cacheTag } from "next/cache";
import type { CatalogProduct } from "@/lib/catalog";
import type { ProductDetail, Review } from "@/lib/product";
import { createPublicClient } from "@/lib/supabase/public";

// Only what a product card shows. Supplier prices and costs live in admin-only tables.
const CARD_COLUMNS =
  "id, category, sub, brand, model, note, price, old_price, image_url, icon, slug, stock_status, lead_days";

/**
 * All active products in admin-defined order. The catalogue is small, so pages
 * filter and sort this one cached list in memory instead of issuing a query
 * per filter combination.
 *
 * The cache is short-lived because product edits still happen outside this
 * app; once the admin panel lives here it will invalidate the "products" tag.
 */
export async function getActiveProducts(): Promise<CatalogProduct[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");

  const { data, error } = await createPublicClient()
    .from("products")
    .select(CARD_COLUMNS)
    .eq("active", true)
    .order("category")
    .order("sort")
    .order("id");
  if (error) throw new Error(`Failed to load products: ${error.message}`);
  return data;
}

export type DeliverySettings = {
  freeDeliveryFrom: number;
  feeTbilisi: number;
  feeRegions: number;
};

/** Delivery pricing shown to visitors. The charged fee is always computed by the database. */
export async function getDeliverySettings(): Promise<DeliverySettings> {
  "use cache";
  cacheLife("minutes");
  cacheTag("settings");

  const { data, error } = await createPublicClient()
    .from("settings")
    .select("free_delivery_from, fee_tbilisi, fee_regions")
    .eq("id", 1)
    .single();
  if (error) throw new Error(`Failed to load settings: ${error.message}`);
  return {
    freeDeliveryFrom: data.free_delivery_from,
    feeTbilisi: data.fee_tbilisi,
    feeRegions: data.fee_regions,
  };
}

// Everything the product page shows. Supplier prices and costs are not columns
// of this table; keep this an explicit list so a future admin-only column can
// never leak through a wildcard.
const DETAIL_COLUMNS = `${CARD_COLUMNS}, description, warranty, specs, images`;

/** One active product by id, or null when it does not exist or is hidden. */
export async function getProduct(id: number): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("products", `product-${id}`);

  const { data, error } = await createPublicClient()
    .from("products")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(`Failed to load product ${id}: ${error.message}`);
  return data;
}

/** Approved reviews, newest first. RLS hides unapproved ones from anonymous readers. */
export async function getApprovedReviews(productId: number): Promise<Review[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("reviews", `reviews-${productId}`);

  const { data, error } = await createPublicClient()
    .from("reviews")
    .select("id, author, rating, body, created_at")
    .eq("product_id", productId)
    .eq("approved", true)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Failed to load reviews for ${productId}: ${error.message}`);
  return data;
}

export type HomeSlide = {
  id: number;
  label: string;
  title: string;
  note: string;
  href: string;
  image_url: string;
};

/**
 * Slides the admin switched on, in their order. Empty when there are none —
 * and also when they cannot be read, so the home page falls back to its
 * automatic offers instead of failing.
 */
export async function getActiveSlides(limit: number): Promise<HomeSlide[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("slides");

  const { data, error } = await createPublicClient()
    .from("slides")
    .select("id, label, title, note, href, image_url")
    .eq("active", true)
    .order("sort")
    .order("id")
    .limit(limit);
  if (error) {
    console.error("loading slides failed:", error.message);
    return [];
  }
  return data;
}
