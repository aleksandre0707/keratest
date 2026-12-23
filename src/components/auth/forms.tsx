"use client";

import { Captcha } from "@/components/captcha";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { MIN_PASSWORD, safeNext } from "@/lib/auth";
import {
  login,
  register,
  requestPasswordReset,
  setNewPassword,
  type AuthState,
} from "@/lib/auth-actions";
import { FormError, SubmitButton, TextField } from "./fields";

const LINK = "font-semibold text-brand hover:underline";

/** Hidden field carrying where to return after signing in (validated again on the server). */
function NextField() {
  const next = safeNext(useSearchParams().get("next"), "");
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

/** Keeps ?next= when moving between the sign-in and registration pages. */
export function AuthLink({ href, children }: { href: "/login" | "/register"; children: string }) {
  const next = safeNext(useSearchParams().get("next"), "");
  return (
    <Link href={next ? `${href}?next=${encodeURIComponent(next)}` : href} className={LINK}>
      {children}
    </Link>
  );
}

function Sent({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-2xl border border-line bg-surface p-5">
      <p className="font-bold">{title}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{children}</p>
    </div>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} noValidate className="space-y-4">
      <NextField />
      <TextField
        label="ელ. ფოსტა"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={errors.email}
      />
      <TextField
        label="პაროლი"
        name="password"
        type="password"
        autoComplete="current-password"
        error={errors.password}
      />
      <Captcha resetOn={state} />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>შესვლა</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot" className={LINK}>
          დაგავიწყდათ პაროლი?
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(register, {});
  const errors = state.fieldErrors ?? {};

  if (state.sentTo) {
    return (
      <Sent title="შეამოწმეთ ელ. ფოსტა">
        მისამართზე <b className="text-ink">{state.sentTo}</b> გამოგიგზავნეთ დადასტურების ბმული.
        გახსენით ის და ანგარიში გააქტიურდება.
      </Sent>
    );
  }

  return (
    <form action={action} noValidate className="space-y-4">
      <NextField />
      <TextField
        label="სახელი და გვარი"
        name="name"
        autoComplete="name"
        defaultValue={state.values?.name}
        error={errors.name}
      />
      <TextField
        label="მობილური"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="5XX XX XX XX"
        defaultValue={state.values?.phone}
        error={errors.phone}
      />
      <TextField
        label="ელ. ფოსტა"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={errors.email}
      />
      <TextField
        label="პაროლი"
        name="password"
        type="password"
        autoComplete="new-password"
        hint={`მინიმუმ ${MIN_PASSWORD} სიმბოლო.`}
        error={errors.password}
      />
      <Captcha resetOn={state} />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>ანგარიშის შექმნა</SubmitButton>
      <p className="text-center text-[13px] leading-relaxed text-faint">
        რეგისტრაციით ეთანხმებით{" "}
        <Link href="/page/terms" target="_blank" className={LINK}>
          წესებს
        </Link>{" "}
        და{" "}
        <Link href="/page/privacy" target="_blank" className={LINK}>
          კონფიდენციალურობის პოლიტიკას
        </Link>
        .
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});

  if (state.sentTo) {
    return (
      <Sent title="ბმული გაიგზავნა">
        თუ <b className="text-ink">{state.sentTo}</b> რეგისტრირებულია, წერილში იპოვით პაროლის
        შეცვლის ბმულს. ბმული მოქმედებს 1 საათი. წერილი ვერ იპოვეთ? შეამოწმეთ სპამის საქაღალდე.
      </Sent>
    );
  }

  return (
    <form action={action} noValidate className="space-y-4">
      <TextField
        label="ელ. ფოსტა"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Captcha resetOn={state} />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>აღდგენის ბმულის გაგზავნა</SubmitButton>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(setNewPassword, {});

  return (
    <form action={action} noValidate className="space-y-4">
      <TextField
        label="ახალი პაროლი"
        name="password"
        type="password"
        autoComplete="new-password"
        hint={`მინიმუმ ${MIN_PASSWORD} სიმბოლო.`}
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>პაროლის შენახვა</SubmitButton>
    </form>
  );
}
