"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormError, SubmitButton, TextField } from "@/components/auth/fields";
import { PaymentPicker } from "@/components/payment-picker";
import { estimateDelivery, isTbilisi, type DeliveryRates } from "@/lib/cart";
import { TRANSFER, validateCheckout, type Customer, type FieldErrors } from "@/lib/checkout";
import { formatGel } from "@/lib/format";
import { redeemOffer, type RedeemState } from "./actions";

const EMPTY: Customer = {
  name: "",
  phone: "",
  city: "თბილისი",
  address: "",
  company: "",
  tax_id: "",
  email: "",
  note: "",
};

function starting(initial?: Partial<Customer>): Customer {
  const customer = { ...EMPTY };
  for (const [field, value] of Object.entries(initial ?? {})) {
    if (value) customer[field as keyof Customer] = value;
  }
  return customer;
}

export function OfferForm({
  token,
  subtotal,
  delivery,
  initial,
}: {
  token: string;
  subtotal: number;
  delivery: DeliveryRates;
  initial?: Partial<Customer>;
}) {
  const [state, action, pending] = useActionState<RedeemState, FormData>(redeemOffer, {});
  const [customer, setCustomer] = useState(() => starting(initial));
  const [payment, setPayment] = useState(TRANSFER);
  const [agreed, setAgreed] = useState(false);
  const [localErrors, setLocalErrors] = useState<FieldErrors | null>(null);

  const errors: FieldErrors = localErrors ?? state.fieldErrors ?? {};
  const bind = (field: keyof Customer) => ({
    name: field,
    value: customer[field],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setCustomer((current) => ({ ...current, [field]: event.target.value }));
      if (errors[field as keyof FieldErrors]) setLocalErrors({ ...errors, [field]: undefined });
    },
  });

  // An estimate for the screen; redeem_offer() computes the fee that is charged.
  const fee = estimateDelivery(subtotal, customer.city, delivery);

  return (
    <form
      action={action}
      noValidate
      onSubmit={(event) => {
        const found = validateCheckout(customer, payment, agreed);
        if (Object.keys(found).length > 0) {
          event.preventDefault();
          setLocalErrors(found);
        } else {
          setLocalErrors(null);
        }
      }}
      className="space-y-4"
    >
      <input type="hidden" name="token" value={token} />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="სახელი და გვარი"
          autoComplete="name"
          error={errors.name}
          {...bind("name")}
        />
        <TextField
          label="მობილური"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="5XX XX XX XX"
          error={errors.phone}
          {...bind("phone")}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <TextField label="ქალაქი" autoComplete="address-level2" {...bind("city")} />
        <TextField
          label="მისამართი"
          autoComplete="street-address"
          placeholder="ქუჩა, სახლი, ბინა"
          error={errors.address}
          {...bind("address")}
        />
      </div>

      <div className="border-t border-line pt-4">
        <p className="mb-3 text-sm font-semibold">გადახდა</p>
        <PaymentPicker
          value={payment}
          onChange={(value) => {
            setPayment(value);
            if (errors.payment) setLocalErrors({ ...errors, payment: undefined });
          }}
          error={errors.payment}
        />
      </div>
      {payment === TRANSFER && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="კომპანია" autoComplete="organization" {...bind("company")} />
          <TextField label="ს/კ ან პ/ნ" inputMode="numeric" {...bind("tax_id")} />
        </div>
      )}

      <dl className="space-y-2 border-t border-line pt-4 text-sm tabular-nums">
        <div className="flex justify-between">
          <dt className="text-muted">პროდუქტი</dt>
          <dd>{formatGel(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">
            მიწოდება{fee > 0 && (isTbilisi(customer.city) ? " (თბილისი)" : " (რეგიონი)")}
          </dt>
          <dd data-testid="offer-delivery">{fee > 0 ? formatGel(fee) : "უფასო"}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-line pt-3 text-base font-extrabold">
          <dt>სულ</dt>
          <dd data-testid="offer-total" className="text-2xl tracking-tight">
            {formatGel(subtotal + fee)}
          </dd>
        </div>
      </dl>

      <div>
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            name="agree"
            checked={agreed}
            onChange={(event) => {
              setAgreed(event.target.checked);
              if (errors.agree) setLocalErrors({ ...errors, agree: undefined });
            }}
            aria-invalid={!!errors.agree}
            aria-describedby={errors.agree ? "agree-error" : undefined}
            className="mt-0.5 size-5 shrink-0 accent-brand"
          />
          <span>
            ვეთანხმები{" "}
            <Link
              href="/page/terms"
              target="_blank"
              className="font-semibold text-brand hover:underline"
            >
              წესებსა და პირობებს
            </Link>
          </span>
        </label>
        {errors.agree && (
          <p id="agree-error" className="mt-1.5 text-[13px] text-accent-strong">
            {errors.agree}
          </p>
        )}
      </div>

      {!localErrors && <FormError>{state.error}</FormError>}
      <SubmitButton pending={pending} pendingLabel="იგზავნება…">
        შეკვეთის დადასტურება
      </SubmitButton>
      <p className="text-center text-[13px] text-faint">
        ბმული ერთჯერადია: შეკვეთის შემდეგ ის აღარ იმუშავებს.
      </p>
    </form>
  );
}
