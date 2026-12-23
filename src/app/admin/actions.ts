"use server";

import { isOrderStatus } from "@/lib/admin-orders";
import { getAdmin } from "@/lib/supabase/admin";

export type StatusState = { saved?: string; error?: string };

/** Changes an order's status. The database refuses anyone who is not an admin. */
export async function setOrderStatus(
  _previous: StatusState,
  formData: FormData,
): Promise<StatusState> {
  const admin = await getAdmin();
  if (!admin) return { error: "სესია დასრულდა. შედით თავიდან." };

  const id = Number(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  if (!Number.isSafeInteger(id) || id <= 0 || !isOrderStatus(status)) {
    return { error: "არასწორი მონაცემები." };
  }

  const { data, error } = await admin.supabase
    .from("orders")
    .update({ status })
    .eq("id", id)
    .select("status")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("order status update failed:", error.code, error.message);
    return { error: "სტატუსი ვერ შეიცვალა. სცადეთ თავიდან." };
  }
  return { saved: data.status };
}
