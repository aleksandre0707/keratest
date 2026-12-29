"use client";

import { useActionState } from "react";
import { FormError, TextField } from "@/components/auth/fields";
import { EMPTY_PROMO } from "@/lib/admin-promos";
import { createPromo, type PromoFormState } from "./actions";
import { Message } from "@/components/message";

export function PromoForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<PromoFormState, FormData>(createPromo, {});
  // After a failed attempt keep what was typed; after a success start clean.
  const fields = state.fields ?? EMPTY_PROMO;
  const errors = state.errors ?? {};

  return (
    <form action={action} noValidate className="space-y-4">
      <TextField
        label="კოდი"
        name="code"
        defaultValue={fields.code}
        error={errors.code}
        placeholder="მაგ.: KERA10"
        hint="ლათინური ასოები და ციფრები; დიდ ასოებად შეინახება"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={24}
        required
      />
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="ფასდაკლება, %"
          name="percent"
          inputMode="decimal"
          defaultValue={fields.percent}
          error={errors.percent}
          autoComplete="off"
        />
        <TextField
          label="ან თანხა, ₾"
          name="amount"
          inputMode="decimal"
          defaultValue={fields.amount}
          error={errors.amount}
          autoComplete="off"
        />
        <TextField
          label="მინ. შეკვეთა, ₾"
          name="min_total"
          inputMode="decimal"
          defaultValue={fields.min_total}
          error={errors.min_total}
          autoComplete="off"
        />
        <TextField
          label="გამოყენების ლიმიტი"
          name="max_uses"
          inputMode="numeric"
          defaultValue={fields.max_uses}
          error={errors.max_uses}
          placeholder="ულიმიტო"
          autoComplete="off"
        />
      </div>
      <TextField
        label="მოქმედებს (ჩათვლით)"
        name="expires_at"
        type="date"
        min={today}
        defaultValue={fields.expires_at}
        error={errors.expires_at}
        hint="ცარიელი — უვადო"
      />
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-12 cursor-pointer rounded-xl bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "იქმნება…" : "კოდის შექმნა"}
        </button>
        {state.created && !pending && (
          <Message tone="ok" variant="inline">
            კოდი {state.created} შეიქმნა
          </Message>
        )}
      </div>
    </form>
  );
}
