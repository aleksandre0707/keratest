import { parseOrder, type OrderView } from "@/lib/checkout";
import type { OrderAccess } from "@/lib/order-cookie";
import { createClient } from "@/lib/supabase/server";

/**
 * Looks an order up the way a guest can: by number and the phone it was
 * placed with. The database function returns nothing unless both match.
 */
export async function findOrder(access: OrderAccess): Promise<OrderView | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("track_order", {
    p_number: access.number,
    p_phone: access.phone,
  });
  if (error) throw new Error(`Failed to load order: ${error.message}`);
  return parseOrder(data);
}
