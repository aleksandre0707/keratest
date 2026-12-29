import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { adminNext } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import { getAdminCandidate } from "@/lib/supabase/admin";
import { EnrollForm, VerifyForm } from "./code-form";
import { Message } from "@/components/message";

export const metadata: Metadata = { title: "ორფაქტორიანი შესვლა" };

type Props = PageProps<"/[lang]/admin/2fa">;

async function Gate({ searchParams }: Pick<Props, "searchParams">) {
  const [admin, params] = await Promise.all([getAdminCandidate(), searchParams]);
  // The proxy lets only marked admins this far; anything else is a 404.
  if (!admin) notFound();
  const next = adminNext(Array.isArray(params.next) ? params.next[0] : params.next);

  const { data, error } = await admin.supabase.auth.mfa.listFactors();
  if (error) {
    return (
      <Message tone="error" variant="inline">
        ვერ ჩაიტვირთა. გვერდი განაახლეთ.
      </Message>
    );
  }
  const enrolled = data.totp.length > 0;

  return (
    <>
      <p className="mb-5 text-sm leading-relaxed text-muted">
        {enrolled
          ? "ადმინ-პანელში შესასვლელად შეიყვანეთ კოდი თქვენი ავთენტიფიკატორის აპიდან."
          : "ადმინ-პანელი იხსნება მხოლოდ პაროლით და ტელეფონის აპის კოდით ერთად. აპი ერთხელ უნდა დააყენოთ."}
      </p>
      {enrolled ? <VerifyForm next={next} /> : <EnrollForm next={next} />}
    </>
  );
}

export default function Admin2faPage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        ორფაქტორიანი შესვლა
      </h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer h-64 rounded-2xl bg-surface" />
        }
      >
        <Gate searchParams={searchParams} />
      </Suspense>
      <form action={logout} className="mt-6 border-t border-line pt-5">
        <button
          type="submit"
          className="cursor-pointer text-sm font-semibold text-brand hover:underline"
        >
          გასვლა ანგარიშიდან
        </button>
      </form>
    </div>
  );
}
