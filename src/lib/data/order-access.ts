import { isOrderNumber, type OrderView } from "@/lib/checkout";
import { findMyOrder } from "@/lib/data/account";
import { findOrder } from "@/lib/data/orders";
import { readOrderAccess } from "@/lib/order-cookie";
import { getSessionUser } from "@/lib/supabase/session";

/**
 * The order behind an address, if this visitor may see it: a signed-in
 * customer sees their own orders, a guest needs the signed cookie issued when
 * they placed or looked up that order. `mine` tells the two apart.
 */
export async function findVisitorOrder(
  number: string,
): Promise<{ order: OrderView | null; mine: boolean }> {
  if (!isOrderNumber(number)) return { order: null, mine: false };
  const [access, user] = await Promise.all([readOrderAccess(), getSessionUser()]);
  const own = user ? await findMyOrder(user.id, number) : null;
  if (own) return { order: own, mine: true };
  return { order: access?.number === number ? await findOrder(access) : null, mine: false };
}
