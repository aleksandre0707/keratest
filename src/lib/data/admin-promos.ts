import type { AdminPromo } from "@/lib/admin-promos";
import { requireAdmin } from "@/lib/supabase/admin";

// Runs as the signed-in admin: row level security hides promo codes from everyone else.

export async function getAdminPromos(): Promise<AdminPromo[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("promo_codes")
    .select("code, percent, amount, min_total, active, expires_at, max_uses, used, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Failed to load promo codes: ${error.message}`);

  return data.map((row) => ({
    code: row.code,
    percent: row.percent === null ? null : Number(row.percent),
    amount: row.amount === null ? null : Number(row.amount),
    minTotal: Number(row.min_total),
    active: row.active,
    expiresAt: row.expires_at,
    maxUses: row.max_uses,
    used: row.used,
    createdAt: row.created_at,
  }));
}
