import type { Metadata } from "next";
import { Suspense } from "react";
import { getUnusedImages } from "@/lib/data/admin-images";
import { getLaunchFacts } from "@/lib/data/admin-launch";
import { getAdminSettings } from "@/lib/data/admin-settings";
import { formatBytes } from "@/lib/images";
import { launchChecks } from "@/lib/launch";
import { ImageCleanup } from "./image-cleanup";
import { LaunchList } from "./launch-list";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "პარამეტრები" };

function Protection({ on, label, off }: { on: boolean; label: string; off: string }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className={`mt-1.5 size-2.5 shrink-0 rounded-full ${on ? "bg-ok" : "bg-accent-strong"}`}
      />
      <span>
        <span className="font-semibold">{label}:</span>{" "}
        {on ? "ჩართულია" : <span className="text-accent-strong">გამორთულია — {off}</span>}
      </span>
    </li>
  );
}

async function Settings() {
  const settings = await getAdminSettings();
  const { protection } = settings;
  const checks = launchChecks(await getLaunchFacts(settings));
  return (
    <>
      <SettingsForm
        initial={{
          free_delivery_from: String(settings.freeDeliveryFrom),
          fee_tbilisi: String(settings.feeTbilisi),
          fee_regions: String(settings.feeRegions),
          telegram_chat_id: settings.telegramChatId,
        }}
        telegramToken={settings.telegramToken}
      />
      <LaunchList checks={checks} />
      <section
        aria-labelledby="settings-protection"
        data-testid="protection"
        className="mt-8 rounded-2xl border border-line p-4 sm:p-6"
      >
        <h2 id="settings-protection" className="mb-1 text-lg font-extrabold tracking-tight">
          დაცვა ბოტებისგან
        </h2>
        <p className="mb-4 max-w-2xl text-[13px] leading-relaxed text-muted">
          შეკვეთის, შეკვეთის ძებნის და მოთხოვნის ფორმებს იცავს სამი რამ. სამივე ჩართული უნდა იყოს
          ნამდვილ საიტზე; ჩართვის ნაბიჯები — README-ში, „Captcha“.
        </p>
        <ul className="space-y-2 text-sm">
          <Protection
            on={protection.captcha}
            label="Captcha ფორმებზე"
            off="Turnstile-ის გასაღებები არ არის ჩაწერილი"
          />
          <Protection
            on={protection.databaseGate}
            label="ბაზა იღებს მხოლოდ საიტიდან მოსულ მოთხოვნას"
            off="ბაზაში site_gate არ არის ჩაწერილი"
          />
          <Protection
            on={protection.serverSecret}
            label="საიტის საიდუმლო გასაღები"
            off="SITE_GATE_SECRET არ არის ჩაწერილი"
          />
        </ul>
      </section>
    </>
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
