"use client";

import { useActionState, useState } from "react";
import { FormError, TextField } from "@/components/auth/fields";
import { deliverySummary, validateSettings, type SettingsFields } from "@/lib/admin-settings";
import { saveSettings, testTelegram, type SettingsState, type TelegramTestState } from "./actions";

type Props = { initial: SettingsFields; telegramToken: boolean };

export function SettingsForm({ initial, telegramToken }: Props) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  const [test, runTest, testing] = useActionState<TelegramTestState>(testTelegram, {});
  const stored = state.fields ?? initial;
  const errors = state.errors ?? {};
  // Followed as typed, only to preview the sentence customers will read.
  const [draft, setDraft] = useState(stored);
  const preview = validateSettings(draft);
  const follow = (field: keyof SettingsFields) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((current) => ({ ...current, [field]: event.target.value.trim() }));

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-8">
      <form action={action} noValidate className="space-y-8">
        <section aria-labelledby="settings-delivery">
          <h2 id="settings-delivery" className="mb-1 text-lg font-extrabold tracking-tight">
            მიწოდება
          </h2>
          <p className="mb-4 text-[13px] leading-relaxed text-muted">
            ეს ფასები ჩანს საიტზე და მათ მიხედვით ითვლება ყოველი ახალი შეკვეთა. უკვე გაფორმებული
            შეკვეთები არ იცვლება.
          </p>
          <div className="space-y-4">
            <TextField
              label="უფასო მიწოდება, ₾-დან"
              name="free_delivery_from"
              inputMode="decimal"
              defaultValue={stored.free_delivery_from}
              error={errors.free_delivery_from}
              onChange={follow("free_delivery_from")}
              autoComplete="off"
            />
            <div className="grid grid-cols-2 gap-4">
              <TextField
                label="თბილისი, ₾"
                name="fee_tbilisi"
                inputMode="decimal"
                defaultValue={stored.fee_tbilisi}
                error={errors.fee_tbilisi}
                onChange={follow("fee_tbilisi")}
                autoComplete="off"
              />
              <TextField
                label="რეგიონები, ₾"
                name="fee_regions"
                inputMode="decimal"
                defaultValue={stored.fee_regions}
                error={errors.fee_regions}
                onChange={follow("fee_regions")}
                autoComplete="off"
              />
            </div>
            {"save" in preview && (
              <p
                data-testid="delivery-preview"
                className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm text-brand"
              >
                {deliverySummary(preview.save.delivery)}
              </p>
            )}
          </div>
        </section>

        <section aria-labelledby="settings-telegram">
          <h2 id="settings-telegram" className="mb-1 text-lg font-extrabold tracking-tight">
            Telegram შეტყობინებები
          </h2>
          <p className="mb-4 text-[13px] leading-relaxed text-muted">
            ახალ შეკვეთასა და მოთხოვნაზე შეტყობინება მოდის ამ ჩატში. Chat ID მყიდველებისთვის
            დამალულია.
          </p>
          <TextField
            label="Chat ID"
            name="telegram_chat_id"
            defaultValue={stored.telegram_chat_id}
            error={errors.telegram_chat_id}
            placeholder="მაგ.: 123456789"
            hint="ცარიელი — შეტყობინებები გამორთულია"
            autoComplete="off"
            spellCheck={false}
            maxLength={64}
          />
          <p
            data-testid="telegram-token"
            className={`mt-3 rounded-xl px-3.5 py-3 text-[13px] leading-relaxed ${
              telegramToken ? "bg-ok-soft text-ok" : "bg-wait-soft text-wait"
            }`}
          >
            {telegramToken
              ? "ბოტის ტოკენი ჩაწერილია."
              : "ბოტის ტოკენი ჯერ არ არის ჩაწერილი. ის ერთხელ იწერება პირდაპირ ბაზაში (იხ. README) და საიტზე არსად ჩანს."}
          </p>
        </section>

        <FormError>{state.error}</FormError>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="h-12 cursor-pointer rounded-xl bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "ინახება…" : "შენახვა"}
          </button>
          {state.saved && !pending && (
            <p role="status" className="text-sm font-semibold text-ok">
              შენახულია
            </p>
          )}
        </div>
      </form>

      <div className="space-y-5">
        <section
          aria-labelledby="settings-test"
          className="rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="settings-test" className="mb-1 text-lg font-extrabold tracking-tight">
            შეტყობინების შემოწმება
          </h2>
          <p className="mb-4 text-[13px] leading-relaxed text-muted">
            აგზავნის სატესტო შეტყობინებას შენახულ ჩატში. თუ რამდენიმე წამში არ მოვიდა, შეამოწმეთ
            Chat ID და ის, რომ ბოტს თქვენთან საუბარი დაწყებული აქვს.
          </p>
          <form action={runTest} className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={testing}
              className="h-11 cursor-pointer rounded-xl border border-line bg-white px-5 text-sm font-semibold transition-colors hover:border-faint/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {testing ? "იგზავნება…" : "სატესტო შეტყობინება"}
            </button>
            {test.sent && !testing && (
              <p role="status" className="text-sm font-semibold text-ok">
                გაიგზავნა — შეამოწმეთ Telegram
              </p>
            )}
            {test.error && !testing && (
              <p role="alert" className="text-[13px] text-accent-strong">
                {test.error}
              </p>
            )}
          </form>
        </section>

        <section className="rounded-2xl bg-surface p-4 text-[13px] leading-relaxed text-muted sm:p-6">
          <h2 className="mb-1 text-base font-extrabold tracking-tight text-ink">
            რაც აქ არ იცვლება
          </h2>
          <p>
            ტელეფონი, ელ. ფოსტა, გამყიდველის რეკვიზიტები (კომპანია, ს/კ, IBAN) და ბანკების ბმულები
            კოდშია ჩაწერილი და იცვლება საიტის განახლებით.
          </p>
        </section>
      </div>
    </div>
  );
}
