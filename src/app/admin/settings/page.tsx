import type { Metadata } from "next";
import { Suspense } from "react";
import { getAdminSettings } from "@/lib/data/admin-settings";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "პარამეტრები" };

async function Settings() {
  const settings = await getAdminSettings();
  return (
    <SettingsForm
      initial={{
        free_delivery_from: String(settings.freeDeliveryFrom),
        fee_tbilisi: String(settings.feeTbilisi),
        fee_regions: String(settings.feeRegions),
        telegram_chat_id: settings.telegramChatId,
      }}
      telegramToken={settings.telegramToken}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">პარამეტრები</h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer grid gap-5 lg:grid-cols-2">
            <div className="h-96 rounded-2xl bg-surface" />
            <div className="h-48 rounded-2xl bg-surface" />
          </div>
        }
      >
        <Settings />
      </Suspense>
    </>
  );
}
