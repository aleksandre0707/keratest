"use client";

import { useState } from "react";

/** Copies text (an offer link) and says so; falls back to showing the text to copy by hand. */
export function CopyButton({ text, label = "ბმულის კოპირება" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold transition-colors hover:border-faint/70"
      >
        <span aria-live="polite">{state === "copied" ? "დაკოპირდა ✓" : label}</span>
      </button>
      {state === "failed" && (
        <input
          readOnly
          value={text}
          aria-label="ბმული"
          onFocus={(event) => event.target.select()}
          className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13px]"
        />
      )}
    </>
  );
}
