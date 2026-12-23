"use client";

import { useActionState } from "react";
import { Captcha } from "@/components/captcha";
import { trackOrder, type TrackState } from "./actions";

const INPUT =
  "h-12 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none transition-colors placeholder:text-faint focus:border-brand";

export function TrackForm({ initialNumber = "" }: { initialNumber?: string }) {
  const [state, formAction, pending] = useActionState<TrackState, FormData>(trackOrder, {});

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="track-number" className="mb-1.5 block text-sm font-semibold">
          შეკვეთის ნომერი
        </label>
        <input
          id="track-number"
          name="number"
          required
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="K-1001"
          defaultValue={state.number ?? initialNumber}
          className={INPUT}
        />
      </div>
      <div>
        <label htmlFor="track-phone" className="mb-1.5 block text-sm font-semibold">
          ტელეფონი
        </label>
        <input
          id="track-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          placeholder="5XX XX XX XX"
          defaultValue={state.phone ?? ""}
          className={INPUT}
        />
        <p className="mt-1.5 text-[13px] text-faint">ნომერი, რომლითაც შეკვეთა გააფორმეთ.</p>
      </div>
      <Captcha resetOn={state} />
      {state.error && (
        <p
          role="alert"
          className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-strong"
        >
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex h-13 w-full cursor-pointer items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "მოწმდება…" : "სტატუსის ნახვა"}
      </button>
    </form>
  );
}
