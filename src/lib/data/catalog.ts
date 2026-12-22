import { cacheLife, cacheTag } from "next/cache";
import type { CatalogProduct } from "@/lib/catalog";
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
