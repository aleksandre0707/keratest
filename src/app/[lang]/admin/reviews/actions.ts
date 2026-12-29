"use server";

import { refresh, updateTag } from "next/cache";
import { isReviewIntent } from "@/lib/admin-reviews";
import { getAdmin } from "@/lib/supabase/admin";

// The admin is re-checked here, and row level security refuses these writes
// for anyone else.

/** Publishes, hides or deletes a review, and updates the product page at once. */
export async function moderateReview(formData: FormData): Promise<void> {
  const admin = await getAdmin();
  if (!admin) return;

  const id = Number(formData.get("id"));
  const intent = String(formData.get("intent") ?? "");
  if (!Number.isSafeInteger(id) || id <= 0 || !isReviewIntent(intent)) return;

  const table = admin.supabase.from("reviews");
  const { data, error } = await (
    intent === "delete"
      ? table.delete().eq("id", id)
      : table.update({ approved: intent === "approve" }).eq("id", id)
  )
    .select("product_id")
    .maybeSingle();
  if (error) console.error("review moderation failed:", error.code, error.message);
  if (data) updateTag(`reviews-${data.product_id}`);
  refresh();
}
