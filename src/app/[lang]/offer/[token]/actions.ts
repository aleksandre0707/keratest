"use server";

import { redirect } from "next/navigation";
import { isOrderNumber, readCustomer, validateCheckout, type FieldErrors } from "@/lib/checkout";
import { mailOrderPlaced } from "@/lib/data/order-mail";
import { actionText } from "@/lib/i18n/action";
import { dbMessage } from "@/lib/i18n/terms";
import { rememberOrder } from "@/lib/order-cookie";
import { isUuid } from "@/lib/request";
import { createClient } from "@/lib/supabase/server";

export type RedeemState = { error?: string; fieldErrors?: FieldErrors };

/**
 * Turns a personal offer into an order. Price and quantity come from the
 * offer row; redeem_offer() locks it, so a link can be used exactly once.
 */
export async function redeemOffer(
  _previous: RedeemState,
  formData: FormData,
): Promise<RedeemState> {
  const { locale, t, to } = actionText(formData.get("lang"));
  const token = String(formData.get("token") ?? "");
  if (!isUuid(token)) return { error: t.errors.offerNotFound };

  const customer = readCustomer((field) => formData.get(field));
  const payment = String(formData.get("payment") ?? "");
  const fieldErrors = validateCheckout(customer, payment, formData.get("agree") === "on", t.errors);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const supabase = await createClient({ lang: locale });
  const { data, error } = await supabase.rpc("redeem_offer", {
    p_token: token,
    p_customer: customer,
    p_payment: payment,
  });
  if (error) {
    // Messages raised on purpose by the function are written for the customer.
    if (error.code === "P0001" && error.message) {
      return { error: dbMessage(error.message, locale) };
    }
    console.error("redeem_offer failed:", error.code, error.message);
    return { error: t.errors.generic };
  }

  const number =
    data && typeof data === "object" && !Array.isArray(data) ? String(data.number ?? "") : "";
  if (!isOrderNumber(number)) return { error: t.errors.generic };

  await rememberOrder({ number, phone: customer.phone });
  await mailOrderPlaced({ number, phone: customer.phone }, customer.email, locale);
  redirect(to(`/order/${number}?placed=offer`));
}
