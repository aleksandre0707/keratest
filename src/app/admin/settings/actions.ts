"use server";

import { refresh, updateTag } from "next/cache";
import {
  readSettingsFields,
  validateSettings,
  type SettingsErrors,
  type SettingsFields,
} from "@/lib/admin-settings";
import { findUnusedImages } from "@/lib/data/admin-images";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/images";
import { getAdmin } from "@/lib/supabase/admin";

// The admin is re-checked here, and row level security refuses these writes
// for anyone else.

const SIGNED_OUT = "სესია დასრულდა. შედით თავიდან.";

export type SettingsState = {
  fields?: SettingsFields;
  errors?: SettingsErrors;
  error?: string;
  saved?: boolean;
};

export async function saveSettings(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const fields = readSettingsFields((field) => formData.get(field));
  const result = validateSettings(fields);
  if ("errors" in result) return { fields, errors: result.errors };

  const now = new Date().toISOString();
  const [shop, hidden] = await Promise.all([
    admin.supabase
      .from("settings")
      .update({ ...result.save.delivery, updated_at: now })
      .eq("id", 1)
      .select("id")
      .maybeSingle(),
    admin.supabase
      .from("admin_settings")
      .update({ telegram_chat_id: result.save.telegramChatId, updated_at: now })
      .eq("id", 1)
      .select("id")
      .maybeSingle(),
  ]);
  const error = shop.error ?? hidden.error;
  if (error || !shop.data || !hidden.data) {
    if (error) console.error("settings update failed:", error.code, error.message);
    return { fields, error: "ვერ შეინახა. სცადეთ თავიდან." };
  }
  // The shop shows delivery prices from a cache; show the new ones at once.
  updateTag("settings");
  return { fields, saved: true };
}

export type TelegramTestState = { sent?: boolean; error?: string };

/** Sends a test notification to the saved chat. */
export async function testTelegram(): Promise<TelegramTestState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const { data, error } = await admin.supabase.rpc("admin_test_telegram");
  if (error) {
    console.error("telegram test failed:", error.code, error.message);
    return { error: "ვერ გაიგზავნა. სცადეთ თავიდან." };
  }
  return data ? { sent: true } : { error: "ჯერ შეინახეთ Chat ID და ჩაწერეთ ბოტის ტოკენი ბაზაში." };
}

export type CleanupState = { removed?: number; error?: string };

/**
 * Deletes uploaded photos that no product uses. The list is worked out again
 * here, on the server; nothing the browser sends decides what is deleted.
 */
export async function removeUnusedImages(): Promise<CleanupState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const unused = await findUnusedImages(admin);
  if (unused === null) return { error: "ფოტოების სია ვერ წავიკითხეთ. სცადეთ თავიდან." };

  let removed = 0;
  for (let from = 0; from < unused.length; from += 100) {
    const paths = unused.slice(from, from + 100).map((image) => image.path);
    const { data, error } = await admin.supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(paths);
    if (error) {
      console.error("removing unused images failed:", error.message);
      refresh();
      return { removed, error: "ყველა ფოტო ვერ წაიშალა. სცადეთ თავიდან." };
    }
    removed += data.length;
  }
  refresh();
  return { removed };
}
