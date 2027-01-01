import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { AuthLink, RegisterForm } from "@/components/auth/forms";
import { getDict } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).auth.registerTitle, robots: { index: false, follow: true } };
}

export default async function RegisterPage() {
  const t = (await getDict()).auth;
  return (
    <AuthShell
      title={t.registerTitle}
      intro={t.registerIntro}
      footer={
        <>
          {t.haveAccount}{" "}
          <Suspense fallback={null}>
            <AuthLink href="/login">{t.loginLink}</AuthLink>
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<div className="h-96" />}>
        <RegisterForm t={t} />
      </Suspense>
    </AuthShell>
  );
}
