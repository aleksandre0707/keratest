import type { Metadata } from "next";
import { Link } from "@/components/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { NewPasswordForm } from "@/components/auth/forms";
import { getDict } from "@/lib/i18n/server";
import { getSessionUser } from "@/lib/supabase/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).auth.resetTitle, robots: { index: false, follow: false } };
}

// Reached from the e-mailed link, which signs the visitor in at /auth/confirm.
async function ResetBody() {
  const [user, dict] = await Promise.all([getSessionUser(), getDict()]);
  const t = dict.auth;
  if (!user) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-5 text-sm leading-relaxed text-muted">
        {t.resetGone}{" "}
        <Link href="/forgot" className="font-semibold text-brand hover:underline">
          {t.resetAskNew}
        </Link>
        .
      </p>
    );
  }
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        {t.accountLabel} <b className="text-ink">{user.email}</b>
      </p>
      <NewPasswordForm t={t} />
    </>
  );
}

export default async function ResetPage() {
  const t = (await getDict()).auth;
  return (
    <AuthShell title={t.resetTitle}>
      <Suspense fallback={<div className="h-48" />}>
        <ResetBody />
      </Suspense>
    </AuthShell>
  );
}
