"use client";

import { useEffect, useRef } from "react";
import { CAPTCHA_ORIGIN } from "@/lib/captcha";

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile | null> | null = null;

function loadTurnstile(): Promise<Turnstile | null> {
  loading ??= new Promise((resolve) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement("script");
    script.src = `${CAPTCHA_ORIGIN}/turnstile/v0/api.js?render=explicit`;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => {
      loading = null;
      resolve(null);
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * The "are you a person" check for a form. It adds a hidden field with a
 * one-time token to the form it sits in; most visitors never see anything.
 * Renders nothing while no site key is configured.
 *
 * A token is spent by one submission, so pass something that changes after
 * every answer from the server (the action state) as `resetOn`.
 */
export function Captcha({ resetOn }: { resetOn?: unknown }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const holder = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    void loadTurnstile().then((turnstile) => {
      if (cancelled || !turnstile || !holder.current) return;
      widget.current = turnstile.render(holder.current, {
        sitekey: siteKey,
        language: "ka",
        size: "flexible",
        // Shown only when Cloudflare wants the visitor to do something.
        appearance: "interaction-only",
        "expired-callback": () => widget.current && turnstile.reset(widget.current),
      });
    });
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (widget.current) window.turnstile?.reset(widget.current);
  }, [resetOn]);

  if (!siteKey) return null;
  return <div ref={holder} data-testid="captcha" />;
}
