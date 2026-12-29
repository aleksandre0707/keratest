"use client";

import { MAX_QTY } from "@/lib/cart";
import { fmt } from "@/lib/i18n/format";
import { MinusIcon, PlusIcon } from "../icons";
import { useUi } from "../locale";

type Props = {
  value: number;
  onChange: (value: number) => void;
  /** Names the product for screen readers, e.g. "Beko B1754FN". */
  label: string;
  min?: number;
  size?: "sm" | "lg";
};

/** Minus / value / plus stepper. */
export function Quantity({ value, onChange, label, min = 1, size = "sm" }: Props) {
  const box = size === "lg" ? "h-13" : "h-9";
  const button = size === "lg" ? "w-12" : "w-9";
  const ui = useUi();

  return (
    <div
      role="group"
      aria-label={fmt(ui.quantity, { name: label })}
      className={`inline-flex ${box} shrink-0 items-stretch overflow-hidden rounded-xl border border-line bg-white`}
    >
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={ui.decrease}
        className={`flex ${button} cursor-pointer items-center justify-center text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:text-line disabled:hover:bg-white`}
      >
        <MinusIcon className="size-4" />
      </button>
      <output
        aria-live="polite"
        className="flex min-w-8 items-center justify-center px-1 text-sm font-semibold tabular-nums"
      >
        {value}
      </output>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= MAX_QTY}
        aria-label={ui.increase}
        className={`flex ${button} cursor-pointer items-center justify-center text-ink transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:text-line disabled:hover:bg-white`}
      >
        <PlusIcon className="size-4" />
      </button>
    </div>
  );
}
