"use server";

import { redirect } from "next/navigation";
import { parseOrderItems, type OrderItemInput } from "@/lib/cart";
import { humanCheck } from "@/lib/captcha-server";
import { isOrderNumber, readCustomer, validateCheckout, type FieldErrors } from "@/lib/checkout";
import { getActiveProducts } from "@/lib/data/catalog";
import { mailOrderPlaced } from "@/lib/data/order-mail";
import { rememberOrder } from "@/lib/order-cookie";
import { createClient, createSiteClient } from "@/lib/supabase/server";

const GENERIC_ERROR = "შეკვეთა ვერ გაიგზავნა. სცადეთ თავიდან ან დაგვირეკეთ.";

/** Messages raised on purpose by the database functions are written for the customer. */
function customerMessage(error: { code?: string; message: string }, fallback: string): string {
  return error.code === "P0001" && error.message ? error.message : fallback;
}

export type PlaceOrderState = { error?: string; fieldErrors?: FieldErrors };

/**
 * Places the order. The browser only says which products and how many;
 * place_order() reads the prices and computes discount, delivery and total.
 */
export async function placeOrder(
  _previous: PlaceOrderState,
  formData: FormData,
): Promise<PlaceOrderState> {
  const customer = readCustomer((field) => formData.get(field));
  const payment = String(formData.get("payment") ?? "");
  const fieldErrors = validateCheckout(customer, payment, formData.get("agree") === "on");
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const items = parseOrderItems(formData.get("items"));
  if (!items) return { error: "კალათა ცარიელია. დაამატეთ პროდუქტი და სცადეთ თავიდან." };

  const promo = String(formData.get("promo") ?? "")
    .trim()
    .slice(0, 40);

  const notHuman = await humanCheck(formData);
  if (notHuman) return { error: notHuman };

  const supabase = await createSiteClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_items: items,
    p_customer: customer,
    p_payment: payment,
    // The generated type marks the optional argument as non-null.
    ...(promo ? { p_promo: promo } : {}),
  });
  if (error) {
    if (error.code !== "P0001") console.error("place_order failed:", error.code, error.message);
    return { error: customerMessage(error, GENERIC_ERROR) };
  }

  const number =
    data && typeof data === "object" && !Array.isArray(data) ? String(data.number ?? "") : "";
  if (!isOrderNumber(number)) {
    console.error("place_order returned an unexpected result");
    return { error: GENERIC_ERROR };
  }

  await rememberOrder({ number, phone: customer.phone });
  await mailOrderPlaced({ number, phone: customer.phone }, customer.email);
  redirect(`/order/${number}?placed=1`);
}

export type PromoResult =
  { ok: true; code: string; discount: number } | { ok: false; error: string };

/**
 * Previews a promo code. The subtotal is computed here from current prices,
 * never taken from the browser; the discount that is charged is recomputed
 * (and the code's use counted) by place_order().
 */
export async function checkPromo(code: string, rawItems: OrderItemInput[]): Promise<PromoResult> {
  const trimmed = String(code ?? "")
    .trim()
    .toUpperCase()
    .slice(0, 40);
  if (!trimmed) return { ok: false, error: "ჩაწერეთ პრომო-კოდი." };

  const items = parseOrderItems(rawItems);
  if (!items) return { ok: false, error: "კალათა ცარიელია." };

  const prices = new Map((await getActiveProducts()).map((p) => [p.id, p.price]));
  const subtotal = items.reduce(
    (sum, item) => sum + (prices.get(item.product_id) ?? 0) * item.qty,
    0,
  );

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_promo", {
    p_code: trimmed,
    p_subtotal: subtotal,
  });
  const fallback = "პრომო-კოდის შემოწმება ვერ მოხერხდა.";
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    if (error) console.error("check_promo failed:", error.code, error.message);
    return { ok: false, error: fallback };
  }
  if (data.ok !== true) return { ok: false, error: String(data.error ?? fallback) };
  return { ok: true, code: trimmed, discount: Number(data.discount) || 0 };
}
