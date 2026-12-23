"use client";

import { useId } from "react";

const INPUT =
  "h-12 w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none transition-colors placeholder:text-faint focus:border-brand";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id" | "className"> & {
  label: string;
  error?: string;
  hint?: string;
};

/** Labelled input with its error and hint wired up for screen readers. */
export function TextField({ label, error, hint, ...input }: Props) {
  const id = useId();
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-invalid={!!error}
        aria-describedby={described || undefined}
        className={`${INPUT} ${error ? "border-accent" : "border-line"}`}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-accent-strong">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-faint">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-strong">
      {children}
    </p>
  );
}

export function SubmitButton({
  pending,
  children,
  pendingLabel = "მოითმინეთ…",
}: {
  pending: boolean;
  children: React.ReactNode;
  pendingLabel?: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-13 w-full cursor-pointer items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Narrow centred column used by every sign-in related page. */
export function AuthShell({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="container-page py-8 sm:py-14">
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
        <div className="mt-6">{children}</div>
        {footer && <p className="mt-6 text-center text-sm text-muted">{footer}</p>}
      </div>
    </div>
  );
}
