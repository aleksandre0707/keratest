import { BANKS } from "@/lib/checkout";
import { LEGAL_REVIEWED } from "@/lib/info";
import type { LaunchFacts } from "@/lib/launch";
import { mailConfig } from "@/lib/mailer";
import { monitoringDsn } from "@/lib/monitoring";
import { REQUISITES, SITE_URL } from "@/lib/store";
import { requireAdmin } from "@/lib/supabase/admin";
import type { AdminSettings } from "./admin-settings";

const SUPPLIER_HOST = "technoshop.ge";

/** Visible products, those with no photo, and those whose photo is still the supplier's. */
async function countProducts(): Promise<LaunchFacts["products"]> {
  const { supabase } = await requireAdmin();
  const visible = () =>
    supabase.from("products").select("id", { count: "exact", head: true }).eq("active", true);
  const [active, withoutPhoto, supplierPhotos] = await Promise.all([
    visible(),
    visible().eq("image_url", ""),
    visible().ilike("image_url", `%${SUPPLIER_HOST}%`),
  ]);
  const error = active.error ?? withoutPhoto.error ?? supplierPhotos.error;
  if (error) {
    console.error("counting products failed:", error.message);
    return null;
  }
  return {
    active: active.count ?? 0,
    withoutPhoto: withoutPhoto.count ?? 0,
    supplierPhotos: supplierPhotos.count ?? 0,
  };
}

/** Everything the launch list is built from. Says what is set, never the values of secrets. */
export async function getLaunchFacts(settings: AdminSettings): Promise<LaunchFacts> {
  return {
    siteUrl: SITE_URL,
    siteSecret: settings.protection.serverSecret,
    databaseGate: settings.protection.databaseGate,
    captcha: settings.protection.captcha,
    mail: mailConfig() !== null,
    monitoring: Boolean(monitoringDsn()),
    telegramToken: settings.telegramToken,
    telegramChat: Boolean(settings.telegramChatId),
    requisites: REQUISITES,
    legalReviewed: LEGAL_REVIEWED,
    bankLinks: BANKS.flatMap((bank) => [bank.installment, bank.split]).filter(
      (link): link is string => Boolean(link),
    ),
    products: await countProducts(),
  };
}
