"use server";

import { updateTag } from "next/cache";
import {
  readSettingsFields,
  validateSettings,
  type SettingsErrors,
  type SettingsFields,
} from "@/lib/admin-settings";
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
