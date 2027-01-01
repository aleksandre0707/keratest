import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { AuthLink, LoginForm } from "@/components/auth/forms";
import { getDict } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).auth.loginTitle, robots: { index: false, follow: true } };
}

export default async function LoginPage() {
  const t = (await getDict()).auth;
  return (
    <AuthShell
      title={t.loginTitle}
      footer={
        <>
          {t.noAccount}{" "}
          <Suspense fallback={null}>
            <AuthLink href="/register">{t.registerLink}</AuthLink>
          </Suspense>
        </>
      }
    >
      {/* Reads ?next= from the URL. */}
      <Suspense fallback={<div className="h-72" />}>
        <LoginForm t={t} />
      </Suspense>
    </AuthShell>
  );
}
