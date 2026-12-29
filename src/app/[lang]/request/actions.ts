"use server";

import { humanCheck } from "@/lib/captcha-server";
import { getActiveProducts } from "@/lib/data/catalog";
import { actionText } from "@/lib/i18n/action";
import {
  buildRequest,
  parseRequestLines,
  readRequester,
  validateRequester,
  type RequesterErrors,
  type RequestKind,
} from "@/lib/request";
import { createSiteClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session";

export type RequestState = {
  sent?: { kind: RequestKind };
  error?: string;
  fieldErrors?: RequesterErrors;
};

/**
 * Stores a price / sourcing request. The browser sends product ids, free
 * text and quantities; names and retail prices are filled in here from the
 * catalogue, so the shop never reads figures the customer could have edited.
 */
export async function submitRequest(
  _previous: RequestState,
  formData: FormData,
): Promise<RequestState> {
  const { locale, t } = actionText(formData.get("lang"));
  const requester = readRequester((field) => formData.get(field));
  const fieldErrors = validateRequester(requester, t.errors);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const lines = parseRequestLines(formData.get("items"));
  const built = lines && buildRequest(lines, await getActiveProducts());
  if (!built) {
    return { error: t.errors.requestEmpty };
  }

  const notHuman = await humanCheck(formData, locale);
  if (notHuman) return { error: notHuman };

  const [supabase, user] = await Promise.all([createSiteClient(), getSessionUser()]);
  // Guests cannot read requests back, so no row is requested in return.
  const { error } = await supabase.from("requests").insert({
    user_id: user?.id ?? null,
    kind: built.kind,
    customer_name: requester.name,
    phone: requester.phone,
    city: requester.city,
    company: requester.company,
    tax_id: requester.tax_id,
    note: requester.note,
    items: built.items,
  });
  if (error) {
    console.error("request insert failed:", error.code, error.message);
    return { error: t.errors.requestFailed };
  }
  return { sent: { kind: built.kind } };
}
