import type { Metadata } from "next";
import { Suspense } from "react";
import { getUnusedImages } from "@/lib/data/admin-images";
import { getAdminSettings } from "@/lib/data/admin-settings";
import { formatBytes } from "@/lib/images";
import { ImageCleanup } from "./image-cleanup";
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

async function UnusedImages() {
  const unused = await getUnusedImages();
  return (
    <ImageCleanup
      count={unused?.length ?? null}
      size={unused ? formatBytes(unused.reduce((sum, image) => sum + image.bytes, 0)) : ""}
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
      <section
        aria-labelledby="settings-images"
        className="mt-8 rounded-2xl border border-line p-4 sm:p-6"
      >
        <h2 id="settings-images" className="mb-1 text-lg font-extrabold tracking-tight">
          გამოუყენებელი ფოტოები
        </h2>
        <p className="mb-4 max-w-2xl text-[13px] leading-relaxed text-muted">
          პროდუქტიდან მოშორებული ან ატვირთული, მაგრამ შეუნახავი ფოტოები საცავში რჩება და ადგილს
          იკავებს. აქ ითვლება ფოტო, რომელსაც არცერთი პროდუქტი აღარ იყენებს და ერთ დღეზე ძველია.
        </p>
        <Suspense
          fallback={
            <div aria-hidden="true" className="animate-shimmer h-11 rounded-xl bg-surface" />
          }
        >
          <UnusedImages />
        </Suspense>
      </section>
    </>
  );
}
