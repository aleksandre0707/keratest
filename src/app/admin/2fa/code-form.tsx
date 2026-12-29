"use client";

import { useActionState } from "react";
import { startEnrollment, verifyCode, type CodeState, type EnrollState } from "./actions";
import { Message } from "@/components/message";

const BUTTON =
  "h-12 cursor-pointer rounded-xl bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50";

function CodeField({
  next,
  factorId,
  submitLabel,
}: {
  next: string;
  factorId?: string;
  submitLabel: string;
}) {
  const [state, action, pending] = useActionState<CodeState, FormData>(verifyCode, {});
  return (
    <form action={action} noValidate className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {factorId && <input type="hidden" name="factor" value={factorId} />}
      <div>
        <label htmlFor="totp-code" className="mb-1.5 block text-sm font-semibold">
          კოდი აპიდან
        </label>
        <input
          id="totp-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          autoFocus
          required
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "totp-error" : undefined}
          placeholder="000000"
          className={`h-14 w-full rounded-xl border bg-white px-4 text-center font-mono text-2xl tracking-[0.3em] outline-none placeholder:text-line focus:border-brand ${
            state.error ? "border-accent" : "border-line"
          }`}
        />
        {state.error && (
          <Message tone="error" variant="inline" className="mt-1.5" id="totp-error">
            {state.error}
          </Message>
        )}
      </div>
      <button type="submit" disabled={pending} className={`${BUTTON} w-full`}>
        {pending ? "მოწმდება…" : submitLabel}
      </button>
    </form>
  );
}

/** For an admin who already has an authenticator app: just the code. */
export function VerifyForm({ next }: { next: string }) {
  return <CodeField next={next} submitLabel="შესვლა" />;
}

/** First time: show a secret to scan, then ask for a code to prove it worked. */
export function EnrollForm({ next }: { next: string }) {
  const [state, start, starting] = useActionState<EnrollState>(startEnrollment, {});

  if (!state.factorId) {
    return (
      <form action={start} className="space-y-4">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
          <li>ტელეფონზე დააყენეთ Google Authenticator, Microsoft Authenticator ან მსგავსი აპი.</li>
          <li>დააჭირეთ ქვემოთ ღილაკს და აპით დაასკანერეთ QR კოდი.</li>
          <li>შეიყვანეთ აპში გამოჩენილი 6-ნიშნა კოდი.</li>
        </ol>
        {state.error && (
          <Message tone="error" variant="inline">
            {state.error}
          </Message>
        )}
        <button type="submit" disabled={starting} className={`${BUTTON} w-full`}>
          {starting ? "მზადდება…" : "დაყენების დაწყება"}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface p-4">
        {/* A data: address made by the auth service; next/image has nothing to optimise here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={state.qr}
          alt="QR კოდი ავთენტიფიკატორის აპისთვის"
          width={192}
          height={192}
          className="size-48 rounded-lg bg-white p-2"
        />
        <p className="text-center text-[13px] text-muted">
          ვერ ასკანერებთ? აპში ხელით ჩაწერეთ ეს გასაღები:
        </p>
        <p
          data-testid="totp-secret"
          className="max-w-full rounded-lg bg-white px-3 py-2 text-center font-mono text-sm break-all select-all"
        >
          {state.secret}
        </p>
      </div>
      <CodeField next={next} factorId={state.factorId} submitLabel="დადასტურება და შესვლა" />
    </div>
  );
}
