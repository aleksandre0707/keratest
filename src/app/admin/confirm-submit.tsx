"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

const BUTTON =
  "inline-flex h-10 cursor-pointer items-center rounded-xl border px-3.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

/**
 * A submit button for something that cannot be undone: the first press only
 * asks, the second one submits the surrounding form.
 */
export function ConfirmSubmit({ label, confirmLabel }: { label: string; confirmLabel: string }) {
  const [asking, setAsking] = useState(false);
  const { pending } = useFormStatus();

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className={`${BUTTON} border-line bg-white text-accent-strong hover:border-faint/70`}
      >
        {label}
      </button>
    );
  }
  return (
    <span className="inline-flex gap-2">
      <button
        type="submit"
        disabled={pending}
        className={`${BUTTON} border-accent bg-accent-strong text-white`}
      >
        {confirmLabel}
      </button>
      <button
        type="button"
        onClick={() => setAsking(false)}
        className={`${BUTTON} border-line bg-white hover:border-faint/70`}
      >
        არა
      </button>
    </span>
  );
}
