"use client";

import { useActionState } from "react";
import { FormError, SubmitButton, TextField } from "@/components/auth/fields";
import { CheckIcon } from "@/components/icons";
import type { Profile } from "@/lib/auth";
import { updateProfile, type ProfileState } from "@/lib/auth-actions";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  const values = state.values ?? profile;
  const errors = state.fieldErrors ?? {};

  return (
    // The key resets the uncontrolled inputs to what the server accepted.
    <form action={action} noValidate key={JSON.stringify(values)} className="space-y-4">
      <TextField
        label="სახელი და გვარი"
        name="full_name"
        autoComplete="name"
        defaultValue={values.full_name}
        error={errors.full_name}
      />
      <TextField
        label="მობილური"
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
          label="ქალაქი"
          name="city"
          autoComplete="address-level2"
          defaultValue={values.city}
        />
        <TextField
          label="მისამართი"
          name="address"
          autoComplete="street-address"
          placeholder="ქუჩა, სახლი, ბინა"
          defaultValue={values.address}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="კომპანია"
          name="company"
          autoComplete="organization"
          defaultValue={values.company}
        />
        <TextField
          label="ს/კ ან პირადი ნომერი"
          name="tax_id"
          inputMode="numeric"
          defaultValue={values.tax_id}
        />
      </div>
      <p className="text-[13px] text-faint">
        ეს მონაცემები შეკვეთის ფორმაში ავტომატურად ჩაიწერება.
      </p>
      <FormError>{state.error}</FormError>
      {state.saved && !pending && (
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-ok">
          <CheckIcon className="size-4" />
          შენახულია
        </p>
      )}
      <SubmitButton pending={pending} pendingLabel="ინახება…">
        შენახვა
      </SubmitButton>
    </form>
  );
}
