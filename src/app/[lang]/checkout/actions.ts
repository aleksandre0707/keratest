"use server";

import { redirect } from "next/navigation";
import { parseOrderItems, type OrderItemInput } from "@/lib/cart";
import { humanCheck } from "@/lib/captcha-server";
import { isOrderNumber, readCustomer, validateCheckout, type FieldErrors } from "@/lib/checkout";
import { getActiveProducts } from "@/lib/data/catalog";
import { mailOrderPlaced } from "@/lib/data/order-mail";
import { actionText } from "@/lib/i18n/action";
import type { Locale } from "@/lib/i18n/locale";
import { dbMessage } from "@/lib/i18n/terms";
import { rememberOrder } from "@/lib/order-cookie";
import { createClient, createSiteClient } from "@/lib/supabase/server";

/** Messages raised on purpose by the database functions are written for the customer. */
function customerMessage(
  error: { code?: string; message: string },
  fallback: string,
  locale: Locale,
): string {
  return error.code === "P0001" && error.message ? dbMessage(error.message, locale) : fallback;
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
  const { locale, t, to } = actionText(formData.get("lang"));
  const customer = readCustomer((field) => formData.get(field));
  const payment = String(formData.get("payment") ?? "");
  const fieldErrors = validateCheckout(customer, payment, formData.get("agree") === "on", t.errors);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const items = parseOrderItems(formData.get("items"));
  if (!items) return { error: t.errors.cartEmpty };

  const promo = String(formData.get("promo") ?? "")
    .trim()
    .slice(0, 40);

  const notHuman = await humanCheck(formData, locale);
  if (notHuman) return { error: notHuman };

  const supabase = await createSiteClient(locale);
  const { data, error } = await supabase.rpc("place_order", {
    p_items: items,
    p_customer: customer,
    p_payment: payment,
    // The generated type marks the optional argument as non-null.
    ...(promo ? { p_promo: promo } : {}),
  });
  if (error) {
    if (error.code !== "P0001") console.error("place_order failed:", error.code, error.message);
    return { error: customerMessage(error, t.errors.generic, locale) };
  }

  const number =
    data && typeof data === "object" && !Array.isArray(data) ? String(data.number ?? "") : "";
  if (!isOrderNumber(number)) {
    console.error("place_order returned an unexpected result");
    return { error: t.errors.generic };
  }

  await rememberOrder({ number, phone: customer.phone });
  await mailOrderPlaced({ number, phone: customer.phone }, customer.email, locale);
  redirect(to(`/order/${number}?placed=1`));
}

export type PromoResult =
  { ok: true; code: string; discount: number } | { ok: false; error: string };

/**
 * Previews a promo code. The subtotal is computed here from current prices,
 * never taken from the browser; the discount that is charged is recomputed
 * (and the code's use counted) by place_order().
 */
export async function checkPromo(
  code: string,
  rawItems: OrderItemInput[],
  lang?: string,
): Promise<PromoResult> {
  const { locale, t } = actionText(lang);
  const trimmed = String(code ?? "")
    .trim()
    .toUpperCase()
    .slice(0, 40);
  if (!trimmed) return { ok: false, error: t.errors.promoEmpty };

  const items = parseOrderItems(rawItems);
  if (!items) return { ok: false, error: t.errors.cartEmptyShort };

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
  const fallback = t.errors.promoFailed;
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    if (error) console.error("check_promo failed:", error.code, error.message);
    return { ok: false, error: fallback };
  }
  if (data.ok !== true) {
    return { ok: false, error: data.error ? dbMessage(String(data.error), locale) : fallback };
  }
  return { ok: true, code: trimmed, discount: Number(data.discount) || 0 };
}
