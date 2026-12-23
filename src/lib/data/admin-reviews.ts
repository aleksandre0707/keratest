import type { AdminReview } from "@/lib/admin-reviews";
import { productName, productPath } from "@/lib/catalog";
import { requireAdmin } from "@/lib/supabase/admin";

// Runs as the signed-in admin: row level security shows unapproved reviews
// only to their authors and to admins.

export async function getAdminReviews(limit = 300): Promise<AdminReview[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("reviews")
    .select(
      "id, product_id, author, rating, body, approved, created_at, products(id, slug, brand, model, active)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Failed to load reviews: ${error.message}`);

  return data.map((row) => ({
    id: row.id,
    productId: row.product_id,
    product: row.products && {
      name: productName(row.products),
      path: productPath(row.products),
      active: row.products.active,
    },
    author: row.author,
    rating: row.rating,
    body: row.body,
    approved: row.approved,
    createdAt: row.created_at,
  }));
}

export async function countPendingReviews(): Promise<number> {
  const { supabase } = await requireAdmin();
  const { count, error } = await supabase
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("approved", false);
  if (error) throw new Error(`Failed to count pending reviews: ${error.message}`);
  return count ?? 0;
}
