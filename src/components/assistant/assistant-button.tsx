"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { ChatIcon } from "@/components/icons";
import { useUi } from "@/components/locale";

// The chat itself is loaded when a visitor first opens it, so pages stay as light as before.
const AssistantPanel = dynamic(() => import("./assistant-panel").then((m) => m.AssistantPanel), {
  ssr: false,
});

export function AssistantButton() {
  const t = useUi().assistant;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    // Back to where the keyboard was before the chat opened.
    requestAnimationFrame(() => button.current?.focus());
  }, []);

  return (
    <aside aria-label={t.region}>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.open}
        aria-expanded={open}
        hidden={open}
        data-testid="assistant-open"
        className="storefront-float fixed right-4 bottom-21 z-30 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-lg shadow-black/20 transition-transform hover:scale-105 hover:bg-brand-dark active:scale-95 sm:right-6 sm:bottom-23"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        <ChatIcon className="size-7" />
      </button>
      {open ? <AssistantPanel onClose={close} /> : null}
    </aside>
  );
}
