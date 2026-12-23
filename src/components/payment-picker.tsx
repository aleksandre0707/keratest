"use client";

import { PAYMENT_GROUPS } from "@/lib/checkout";

/** Radio list of the payment methods, grouped as transfer / installment / split. */
export function PaymentPicker({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <>
      <fieldset aria-describedby={error ? "payment-error" : undefined} className="space-y-4">
        <legend className="sr-only">გადახდის ფორმა</legend>
        {PAYMENT_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-2 text-[13px] font-semibold tracking-wide text-faint uppercase">
              {group.title}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {group.options.map((option) => (
                <label
                  key={option.value}
                  className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
                    value === option.value
                      ? "border-brand bg-brand-soft"
                      : "border-line hover:border-faint/70"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    value={option.value}
                    checked={value === option.value}
                    onChange={() => onChange(option.value)}
                    className="size-4 shrink-0 accent-brand outline-none"
                  />
                  <span className="text-sm leading-snug font-semibold">
                    {option.label}
                    {option.hint && (
                      <span className="block text-[13px] font-normal text-muted">
                        {option.hint}
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      {error && (
        <p id="payment-error" className="mt-2 text-[13px] text-accent-strong">
          {error}
        </p>
      )}
    </>
  );
}
