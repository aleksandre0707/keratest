"use client";

import { Captcha } from "@/components/captcha";
import { Link } from "@/components/link";
import { LangField } from "@/components/locale";
import type { Dict } from "@/lib/i18n/dict";
import { fmt } from "@/lib/i18n/format";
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
import { Message } from "@/components/message";

const LINK = "font-semibold text-brand hover:underline";

/** The forms' wording, handed down by the server page. */
type Text = { t: Dict["auth"] };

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
    <Message tone="ok" title={title}>
      {children}
    </Message>
  );
}

export function LoginForm({ t }: Text) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} noValidate className="space-y-4">
      <LangField />
      <NextField />
      <TextField
        label={t.email}
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={errors.email}
      />
      <TextField
        label={t.password}
        name="password"
        type="password"
        autoComplete="current-password"
        error={errors.password}
      />
      <Captcha resetOn={state} />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending} pendingLabel={t.wait}>
        {t.signIn}
      </SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot" className={LINK}>
          {t.forgotLink}
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ t }: Text) {
  const [state, action, pending] = useActionState<AuthState, FormData>(register, {});
  const errors = state.fieldErrors ?? {};

  if (state.sentTo) {
    return (
      <Sent title={t.checkEmailTitle}>
        {t.checkEmailLead} <b className="text-ink">{state.sentTo}</b>
        {t.checkEmailTail}
      </Sent>
    );
  }

  return (
    <form action={action} noValidate className="space-y-4">
      <LangField />
      <NextField />
      <TextField
        label={t.name}
        name="name"
        autoComplete="name"
        defaultValue={state.values?.name}
        error={errors.name}
      />
      <TextField
        label={t.phone}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="5XX XX XX XX"
        defaultValue={state.values?.phone}
        error={errors.phone}
      />
      <TextField
        label={t.email}
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={errors.email}
      />
      <TextField
        label={t.password}
        name="password"
        type="password"
        autoComplete="new-password"
        hint={fmt(t.passwordHint, { n: MIN_PASSWORD })}
        error={errors.password}
      />
      <Captcha resetOn={state} />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending} pendingLabel={t.wait}>
        {t.create}
      </SubmitButton>
      <p className="text-center text-[13px] leading-relaxed text-faint">
        {t.agreeLead}{" "}
        <Link href="/page/terms" target="_blank" className={LINK}>
          {t.terms}
        </Link>{" "}
        {t.and}{" "}
        <Link href="/page/privacy" target="_blank" className={LINK}>
          {t.privacy}
        </Link>
        .
      </p>
    </form>
  );
}

export function ForgotForm({ t }: Text) {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});

  if (state.sentTo) {
    return (
      <Sent title={t.sentTitle}>
        {t.sentLead} <b className="text-ink">{state.sentTo}</b>
        {t.sentTail}
      </Sent>
    );
  }

  return (
    <form action={action} noValidate className="space-y-4">
      <LangField />
      <TextField
        label={t.email}
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Captcha resetOn={state} />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending} pendingLabel={t.wait}>
        {t.sendReset}
      </SubmitButton>
    </form>
  );
}

export function NewPasswordForm({ t }: Text) {
  const [state, action, pending] = useActionState<AuthState, FormData>(setNewPassword, {});

  return (
    <form action={action} noValidate className="space-y-4">
      <LangField />
      <TextField
        label={t.newPassword}
        name="password"
        type="password"
        autoComplete="new-password"
        hint={fmt(t.passwordHint, { n: MIN_PASSWORD })}
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending} pendingLabel={t.wait}>
        {t.savePassword}
      </SubmitButton>
    </form>
  );
}
