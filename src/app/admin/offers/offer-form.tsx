"use client";

import { useActionState } from "react";
import { FormError, TextField } from "@/components/auth/fields";
import { WhatsAppIcon } from "@/components/icons";
import { OFFER_DAYS, OFFER_TYPES, type OfferFields } from "@/lib/admin-requests";
import { createOffer, type OfferState } from "../actions";
import { CopyButton } from "./copy-button";
import { Message } from "@/components/message";

const SELECT =
  "h-12 w-full rounded-xl border border-line bg-white px-3 text-[15px] outline-none focus:border-brand";

export function OfferForm({ initial }: { initial: OfferFields }) {
  const [state, action, pending] = useActionState<OfferState, FormData>(createOffer, {});
  // After a failed attempt keep what was typed; after a success start clean.
  const fields = state.fields ?? initial;
  const errors = state.errors ?? {};

  return (
    <form action={action} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="მყიდველის სახელი"
          name="customer_name"
          defaultValue={fields.customer_name}
          error={errors.customer_name}
          autoComplete="off"
        />
        <TextField
          label="მყიდველის ტელეფონი"
          name="phone"
          type="tel"
          defaultValue={fields.phone}
          error={errors.phone}
          autoComplete="off"
        />
      </div>
      <TextField
        label="პროდუქტი (ბრენდი და მოდელი)"
        name="name"
        defaultValue={fields.name}
        error={errors.name}
        placeholder="მაგ.: LG F2V5HS0W"
        autoComplete="off"
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="offer-type" className="mb-1.5 block text-sm font-semibold">
            ტიპი
          </label>
          <select id="offer-type" name="type" defaultValue={fields.type} className={SELECT}>
            {OFFER_TYPES.map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
        </div>
        <TextField
          label="რაოდენობა"
          name="qty"
          inputMode="numeric"
          defaultValue={fields.qty}
          error={errors.qty}
          autoComplete="off"
        />
      </div>
      <TextField
        label="მახასიათებლები"
        name="note"
        defaultValue={fields.note}
        error={errors.note}
        placeholder="მაგ.: 8 კგ · 1200 ბრუნი · თეთრი"
        autoComplete="off"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="ფასი, ₾ (1 ცალი)"
          name="price"
          inputMode="decimal"
          defaultValue={fields.price}
          error={errors.price}
          autoComplete="off"
          required
        />
        <TextField
          label="ძველი ფასი, ₾"
          name="old_price"
          inputMode="decimal"
          defaultValue={fields.old_price}
          error={errors.old_price}
          hint="არასავალდებულო; ჩანს გადახაზულად"
          autoComplete="off"
        />
        <TextField
          label="თვითღირებულება, ₾"
          name="cost"
          inputMode="decimal"
          defaultValue={fields.cost}
          error={errors.cost}
          hint="მყიდველი ვერ ხედავს"
          autoComplete="off"
        />
        <div>
          <label htmlFor="offer-days" className="mb-1.5 block text-sm font-semibold">
            მოქმედებს
          </label>
          <select id="offer-days" name="days" defaultValue={fields.days} className={SELECT}>
            {OFFER_DAYS.map((days) => (
              <option key={days} value={days}>
                {days} დღე
              </option>
            ))}
          </select>
        </div>
      </div>

      {state.error && <FormError>{state.error}</FormError>}
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full cursor-pointer rounded-xl bg-brand px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "იქმნება…" : "ბმულის შექმნა"}
      </button>

      {state.created && !pending && (
        <Message
          tone="ok"
          data-testid="offer-created"
          title={<>შეთავაზება {state.created.id} შეიქმნა</>}
        >
          <p data-testid="offer-url" className="text-[13px] break-all text-ink">
            {state.created.url}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <CopyButton text={state.created.url} />
            {state.created.whatsapp && (
              <a
                href={state.created.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-whatsapp px-3.5 text-[13px] font-semibold text-white"
              >
                <WhatsAppIcon className="size-4" />
                გაგზავნა WhatsApp-ით
              </a>
            )}
          </div>
        </Message>
      )}
    </form>
  );
}
