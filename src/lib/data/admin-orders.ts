import type { AdminOrder } from "@/lib/admin-orders";
import { requireAdmin } from "@/lib/supabase/admin";

const COLUMNS =
  "id, number, status, kind, offer_id, payment, invoice_no, customer_name, phone, email, city, address, company, tax_id, note, subtotal, discount, delivery_fee, promo_code, total, created_at, updated_at, seen, user_id, lang, order_items(id, name, qty, price, order_item_costs(cost))";

type Row = {
  id: number;
  number: string;
  status: string;
  kind: string;
  offer_id: string | null;
  payment: string;
  invoice_no: string | null;
  customer_name: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  company: string;
  tax_id: string;
  note: string;
  subtotal: number | null;
  discount: number;
  delivery_fee: number;
  promo_code: string | null;
  total: number;
  created_at: string;
  updated_at: string;
  seen: boolean;
  user_id: string | null;
  lang: string;
  order_items: {
    id: number;
    name: string;
    qty: number;
    price: number;
    // One-to-one, but the API may return it as an object or a one-item list.
    order_item_costs: { cost: number } | { cost: number }[] | null;
  }[];
};

function toOrder(row: Row): AdminOrder {
  const items = [...row.order_items]
    .sort((a, b) => a.id - b.id)
    .map((item) => {
      const cost = Array.isArray(item.order_item_costs)
        ? item.order_item_costs[0]
        : item.order_item_costs;
      return {
        name: item.name,
        qty: item.qty,
        price: Number(item.price),
        cost: cost ? Number(cost.cost) : null,
      };
    });
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    kind: row.kind,
    offerId: row.offer_id,
    payment: row.payment,
    invoiceNo: row.invoice_no,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email,
    city: row.city,
    address: row.address,
    company: row.company,
    taxId: row.tax_id,
    note: row.note,
    subtotal: Number(row.subtotal ?? items.reduce((sum, item) => sum + item.price * item.qty, 0)),
    discount: Number(row.discount),
    deliveryFee: Number(row.delivery_fee),
    promoCode: row.promo_code,
    total: Number(row.total),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    seen: row.seen,
    lang: row.lang,
    hasAccount: row.user_id !== null,
    items,
  };
}

/** The latest orders, newest first. Admin only (enforced again by the database). */
export async function getAdminOrders(limit = 500): Promise<AdminOrder[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("orders")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Failed to load orders: ${error.message}`);
  return (data as unknown as Row[]).map(toOrder);
}

/**
 * Moves an order to another status. Returns the order as stored afterwards and
 * whether anything changed; null when there is no such order.
 */
export async function changeOrderStatus(
  id: number,
  status: string,
): Promise<{ order: AdminOrder; changed: boolean } | null> {
  const { supabase } = await requireAdmin();
  const before = await supabase.from("orders").select("status").eq("id", id).maybeSingle();
  if (before.error) throw new Error(`Failed to load order: ${before.error.message}`);
  if (!before.data) return null;

  const { data, error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`Failed to change order status: ${error.message}`);
  if (!data) return null;
  return { order: toOrder(data as unknown as Row), changed: before.data.status !== status };
}

/** One order by number; opening it marks it as seen. */
export async function openAdminOrder(number: string): Promise<AdminOrder | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("orders")
    .select(COLUMNS)
    .eq("number", number)
    .maybeSingle();
  if (error) throw new Error(`Failed to load order ${number}: ${error.message}`);
  if (!data) return null;

  const order = toOrder(data as unknown as Row);
  if (!order.seen) {
    const { error: seenError } = await supabase
      .from("orders")
      .update({ seen: true })
      .eq("id", order.id);
    if (seenError) console.error("marking order as seen failed:", seenError.message);
  }
  return order;
}

/** How many orders nobody has opened yet. */
export async function countUnseenOrders(): Promise<number> {
  const { supabase } = await requireAdmin();
  const { count, error } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("seen", false);
  if (error) throw new Error(`Failed to count new orders: ${error.message}`);
  return count ?? 0;
}

const PAGE = 1000;
const MAX_PAGES = 20;

/**
 * Every order of a period that was not cancelled, newest first, for the
 * statistics. Read in pages: the API returns at most 1000 rows at a time.
 * `complete` is false if the period holds more than the pages allow.
 */
export async function getOrdersForStats(
  range: { from: string; to: string } | null,
): Promise<{ orders: AdminOrder[]; complete: boolean }> {
  const { supabase } = await requireAdmin();
  const orders: AdminOrder[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    let query = supabase.from("orders").select(COLUMNS).neq("status", "cancelled");
    if (range) query = query.gte("created_at", range.from).lt("created_at", range.to);
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(page * PAGE, (page + 1) * PAGE - 1);
    if (error) throw new Error(`Failed to load orders for statistics: ${error.message}`);
    orders.push(...(data as unknown as Row[]).map(toOrder));
    if (data.length < PAGE) return { orders, complete: true };
  }
  return { orders, complete: false };
}

/** When the shop took its first order, or null. */
export async function getFirstOrderDate(): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("orders")
    .select("created_at")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the first order: ${error.message}`);
  return data?.created_at ?? null;
}
