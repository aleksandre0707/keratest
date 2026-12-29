"use client";

import { useActionState } from "react";
import { Captcha } from "@/components/captcha";
import { LangField } from "@/components/locale";
import type { Dict } from "@/lib/i18n/dict";
import { trackOrder, type TrackState } from "./actions";
import { Message } from "@/components/message";

const INPUT =
  "h-12 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none transition-colors placeholder:text-faint focus:border-brand";

export function TrackForm({ t, initialNumber = "" }: { t: Dict["track"]; initialNumber?: string }) {
  const [state, formAction, pending] = useActionState<TrackState, FormData>(trackOrder, {});

  return (
    <form action={formAction} className="space-y-4">
      <LangField />
      <div>
        <label htmlFor="track-number" className="mb-1.5 block text-sm font-semibold">
          {t.number}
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
          {t.phone}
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
        <p className="mt-1.5 text-[13px] text-faint">{t.phoneHint}</p>
      </div>
      <Captcha resetOn={state} />
      {state.error && <Message tone="error">{state.error}</Message>}
      <button
        type="submit"
        disabled={pending}
        className="flex h-13 w-full cursor-pointer items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? t.checking : t.show}
      </button>
    </form>
  );
}
