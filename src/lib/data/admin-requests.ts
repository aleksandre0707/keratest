import { headers } from "next/headers";
import { parseRequestItems, type AdminOffer, type AdminRequest } from "@/lib/admin-requests";
import { SITE_URL } from "@/lib/store";
import { requireAdmin } from "@/lib/supabase/admin";

// Everything here runs as the signed-in admin: the database's row level
// security is what lets these queries see all requests and offers.

const REQUEST_COLUMNS =
  "id, kind, status, customer_name, phone, company, tax_id, city, note, admin_note, created_at, seen, user_id, items";

type RequestRow = {
  id: number;
  kind: string;
  status: string;
  customer_name: string;
  phone: string;
  company: string;
  tax_id: string;
  city: string;
  note: string;
  admin_note: string;
  created_at: string;
  seen: boolean;
  user_id: string | null;
  items: unknown;
};

const toRequest = (row: RequestRow): AdminRequest => ({
  id: row.id,
  kind: row.kind,
  status: row.status,
  customerName: row.customer_name,
  phone: row.phone,
  company: row.company,
  taxId: row.tax_id,
  city: row.city,
  note: row.note,
  adminNote: row.admin_note,
  createdAt: row.created_at,
  seen: row.seen,
  hasAccount: row.user_id !== null,
  items: parseRequestItems(row.items),
});

/**
 * The latest requests, newest first. Showing the list is what marks them as
 * seen; the returned rows keep the flag they had, so new ones are still
 * highlighted on this visit.
 */
export async function openAdminRequests(limit = 300): Promise<AdminRequest[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("requests")
    .select(REQUEST_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Failed to load requests: ${error.message}`);

  const requests = (data as RequestRow[]).map(toRequest);
  const unseen = requests.filter((request) => !request.seen).map((request) => request.id);
  if (unseen.length > 0) {
    const { error: seenError } = await supabase
      .from("requests")
      .update({ seen: true })
      .in("id", unseen);
    if (seenError) console.error("marking requests as seen failed:", seenError.message);
  }
  return requests;
}

export async function getAdminRequest(id: number): Promise<AdminRequest | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("requests")
    .select(REQUEST_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load request ${id}: ${error.message}`);
  return data ? toRequest(data as RequestRow) : null;
}

export async function countUnseenRequests(): Promise<number> {
  const { supabase } = await requireAdmin();
  const { count, error } = await supabase
    .from("requests")
    .select("id", { count: "exact", head: true })
    .eq("seen", false);
  if (error) throw new Error(`Failed to count new requests: ${error.message}`);
  return count ?? 0;
}

export async function getAdminOffers(limit = 300): Promise<AdminOffer[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("offers")
    .select(
      "id, token, customer_name, phone, name, type, note, qty, price, old_price, cost, expires_at, status, order_id, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Failed to load offers: ${error.message}`);

  const orderIds = data.flatMap((offer) => (offer.order_id === null ? [] : [offer.order_id]));
  const numbers = new Map<number, string>();
  if (orderIds.length > 0) {
    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("id, number")
      .in("id", orderIds);
    if (ordersError) throw new Error(`Failed to load offer orders: ${ordersError.message}`);
    for (const order of orders) numbers.set(order.id, order.number);
  }

  return data.map((offer) => ({
    id: offer.id,
    token: offer.token,
    customerName: offer.customer_name,
    phone: offer.phone,
    name: offer.name,
    type: offer.type,
    note: offer.note,
    qty: offer.qty,
    price: Number(offer.price),
    oldPrice: offer.old_price === null ? null : Number(offer.old_price),
    cost: offer.cost === null ? null : Number(offer.cost),
    expiresAt: offer.expires_at,
    status: offer.status,
    orderNumber: offer.order_id === null ? null : (numbers.get(offer.order_id) ?? null),
    createdAt: offer.created_at,
  }));
}

/**
 * Address of the site the admin is working on, so an offer link made on a
 * staging copy points at that copy and one made on the live site at kera.ge.
 */
export async function siteOrigin(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host");
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return SITE_URL;
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return `${list.get("x-forwarded-proto") ?? (local ? "http" : "https")}://${host}`;
}
