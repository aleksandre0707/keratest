"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Props = { value: string; options: { id: string; label: string }[] };

/** Switches the period; the page is rendered again for the chosen one. */
export function PeriodSelect({ value, options }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <>
      <label htmlFor="stats-period" className="sr-only">
        პერიოდი
      </label>
      <select
        id="stats-period"
        value={value}
        disabled={pending}
        onChange={(event) => {
          const period = event.target.value;
          startTransition(() => router.push(`/admin/stats?m=${period}`));
        }}
        className="h-11 min-w-0 rounded-xl border border-line bg-white px-3 text-sm font-semibold outline-none focus:border-brand disabled:opacity-60"
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </>
  );
}
