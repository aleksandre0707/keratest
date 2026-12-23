import { EMPTY_PROFILE, PROFILE_FIELDS, type Profile } from "@/lib/auth";
import { parseOrder, type OrderView } from "@/lib/checkout";
import { requestSummary } from "@/lib/request";
import { createClient } from "@/lib/supabase/server";

// Everything here runs as the signed-in customer, so row level security
// decides what comes back: only their own profile, orders and reviews.

export async function getProfile(userId: string): Promise<Profile> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS.join(","))
    .eq("id", userId)
    .maybeSingle<Profile>();
  if (error) throw new Error(`Failed to load profile: ${error.message}`);
  return { ...EMPTY_PROFILE, ...data };
}

export type OrderSummary = {
  number: string;
  status: string;
  total: number;
  payment: string;
  createdAt: string;
  items: string;
};

export async function getMyOrders(userId: string): Promise<OrderSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("number,status,total,payment,created_at,order_items(name,qty)")
    // RLS already limits this to the caller; the filter also keeps an admin's
    // own account page from listing every customer's order.
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Failed to load orders: ${error.message}`);

  return data.map((order) => ({
    number: order.number,
    status: order.status,
    total: Number(order.total),
    payment: order.payment,
    createdAt: order.created_at,
    items: order.order_items
      .map((item) => (item.qty > 1 ? `${item.name} × ${item.qty}` : item.name))
      .join(", "),
  }));
}

/** One of the signed-in customer's own orders, or null when it is not theirs. */
export async function findMyOrder(userId: string, number: string): Promise<OrderView | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, items:order_items(name,qty,price)")
    .eq("user_id", userId)
    .eq("number", number)
    .maybeSingle();
  if (error) throw new Error(`Failed to load order: ${error.message}`);
  return parseOrder(data);
}

export type MyRequest = {
  id: number;
  kind: string;
  status: string;
  items: string;
  answer: string;
  createdAt: string;
};

export async function getMyRequests(userId: string): Promise<MyRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("requests")
    .select("id,kind,status,items,admin_note,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Failed to load requests: ${error.message}`);

  return data.map((request) => ({
    id: request.id,
    kind: request.kind,
    status: request.status,
    items: requestSummary(request.items),
    answer: request.admin_note,
    createdAt: request.created_at,
  }));
}

export type MyReview = { rating: number; body: string; approved: boolean };

export async function getMyReview(userId: string, productId: number): Promise<MyReview | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .select("rating,body,approved")
    .eq("user_id", userId)
    .eq("product_id", productId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load review: ${error.message}`);
  return data;
}
