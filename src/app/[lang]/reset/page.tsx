import type { Metadata } from "next";
import { Link } from "@/components/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { NewPasswordForm } from "@/components/auth/forms";
import { getSessionUser } from "@/lib/supabase/session";

export const metadata: Metadata = {
  title: "ახალი პაროლი",
  robots: { index: false, follow: false },
};

// Reached from the e-mailed link, which signs the visitor in at /auth/confirm.
async function ResetBody() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-5 text-sm leading-relaxed text-muted">
        პაროლის შეცვლის ბმული აღარ მოქმედებს.{" "}
        <Link href="/forgot" className="font-semibold text-brand hover:underline">
          მოითხოვეთ ახალი ბმული
        </Link>
        .
      </p>
    );
  }
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        ანგარიში: <b className="text-ink">{user.email}</b>
      </p>
      <NewPasswordForm />
    </>
  );
}

export default function ResetPage() {
  return (
    <AuthShell title="ახალი პაროლი">
      <Suspense fallback={<div className="h-48" />}>
        <ResetBody />
      </Suspense>
    </AuthShell>
  );
}
