import { requireAdmin } from "@/lib/supabase/admin";

// Runs as the signed-in admin. Read straight from the database, not from the
// shop's cache, so the form always shows what is stored.

export type AdminSettings = {
  freeDeliveryFrom: number;
  feeTbilisi: number;
  feeRegions: number;
  telegramChatId: string;
  /** Whether the bot token is stored; the token itself never leaves the database. */
  telegramToken: boolean;
};

export async function getAdminSettings(): Promise<AdminSettings> {
  const { supabase } = await requireAdmin();
  const [shop, admin, telegram] = await Promise.all([
    supabase
      .from("settings")
      .select("free_delivery_from, fee_tbilisi, fee_regions")
      .eq("id", 1)
      .single(),
    supabase.from("admin_settings").select("telegram_chat_id").eq("id", 1).single(),
    supabase.rpc("admin_telegram_status"),
  ]);
  const error = shop.error ?? admin.error ?? telegram.error;
  if (error || !shop.data || !admin.data) {
    throw new Error(`Failed to load settings: ${error?.message}`);
  }
  const status = telegram.data as { token?: boolean } | null;
  return {
    freeDeliveryFrom: Number(shop.data.free_delivery_from),
    feeTbilisi: Number(shop.data.fee_tbilisi),
    feeRegions: Number(shop.data.fee_regions),
    telegramChatId: admin.data.telegram_chat_id,
    telegramToken: status?.token === true,
  };
}
