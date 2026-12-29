"use server";

import { refresh } from "next/cache";
import {
  isPromoCode,
  readPromoFields,
  validatePromo,
  type PromoErrors,
  type PromoFields,
} from "@/lib/admin-promos";
import { tbilisiToday } from "@/lib/admin-requests";
import { getAdmin } from "@/lib/supabase/admin";

// The admin is re-checked here, and row level security refuses these writes
// for anyone else. What a code is worth is worked out only by the database.

export type PromoFormState = {
  fields?: PromoFields;
  errors?: PromoErrors;
  error?: string;
  created?: string;
};

export async function createPromo(
  _previous: PromoFormState,
  formData: FormData,
): Promise<PromoFormState> {
  const admin = await getAdmin();
  if (!admin) return { error: "სესია დასრულდა. შედით თავიდან." };

  const fields = readPromoFields((field) => formData.get(field));
  const result = validatePromo(fields, tbilisiToday());
  if ("errors" in result) return { fields, errors: result.errors };

  const { error } = await admin.supabase.from("promo_codes").insert(result.row);
  if (error?.code === "23505") {
    return { fields, errors: { code: "ასეთი კოდი უკვე არსებობს." } };
  }
  if (error) {
    console.error("promo insert failed:", error.code, error.message);
    return { fields, error: "კოდი ვერ შეიქმნა. სცადეთ თავიდან." };
  }
  refresh();
  return { created: result.row.code };
}

/** Switches a code on or off, or deletes one that was never used. */
export async function changePromo(formData: FormData): Promise<void> {
  const admin = await getAdmin();
  if (!admin) return;

  const code = String(formData.get("code") ?? "");
  const intent = String(formData.get("intent") ?? "");
  if (!isPromoCode(code)) return;

  const table = admin.supabase.from("promo_codes");
  const query =
    intent === "on" || intent === "off"
      ? table.update({ active: intent === "on" }).eq("code", code)
      : intent === "delete"
        ? // A used code stays, switched off at most: orders refer to it.
          table.delete().eq("code", code).eq("used", 0)
        : null;
  if (!query) return;

  const { error } = await query;
  if (error) console.error("promo change failed:", error.code, error.message);
  refresh();
}
