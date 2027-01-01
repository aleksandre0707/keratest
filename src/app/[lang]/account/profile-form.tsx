"use client";

import { useActionState } from "react";
import { FormError, SubmitButton, TextField } from "@/components/auth/fields";
import type { Profile } from "@/lib/auth";
import { updateProfile, type ProfileState } from "@/lib/auth-actions";
import { LangField } from "@/components/locale";
import { Message } from "@/components/message";
import type { Dict } from "@/lib/i18n/dict";

export function ProfileForm({ t, profile }: { t: Dict["account"]; profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  const values = state.values ?? profile;
  const errors = state.fieldErrors ?? {};

  return (
    // The key resets the uncontrolled inputs to what the server accepted.
    <form action={action} noValidate key={JSON.stringify(values)} className="space-y-4">
      <LangField />
      <TextField
        label={t.name}
        name="full_name"
        autoComplete="name"
        defaultValue={values.full_name}
        error={errors.full_name}
      />
      <TextField
        label={t.phone}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="5XX XX XX XX"
        defaultValue={values.phone}
        error={errors.phone}
      />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <TextField
          label={t.city}
          name="city"
          autoComplete="address-level2"
          defaultValue={values.city}
        />
        <TextField
          label={t.address}
          name="address"
          autoComplete="street-address"
          placeholder={t.addressPlaceholder}
          defaultValue={values.address}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={t.company}
          name="company"
          autoComplete="organization"
          defaultValue={values.company}
        />
        <TextField label={t.taxId} name="tax_id" inputMode="numeric" defaultValue={values.tax_id} />
      </div>
      <p className="text-[13px] text-faint">{t.profileHint}</p>
      <FormError>{state.error}</FormError>
      {state.saved && !pending && (
        <Message tone="ok" variant="inline">
          {t.saved}
        </Message>
      )}
      <SubmitButton pending={pending} pendingLabel={t.saving}>
        {t.save}
      </SubmitButton>
    </form>
  );
}
