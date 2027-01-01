import type { Metadata } from "next";
import { Link } from "@/components/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { ForgotForm } from "@/components/auth/forms";
import { Message } from "@/components/message";
import { getDict } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).auth.forgotTitle, robots: { index: false, follow: true } };
}

async function ExpiredNotice({ searchParams }: Pick<PageProps<"/[lang]/forgot">, "searchParams">) {
  if ((await searchParams).link !== "expired") return null;
  return (
    <Message tone="error" className="mb-4">
      {(await getDict()).auth.linkExpired}
    </Message>
  );
}

export default async function ForgotPage({ searchParams }: PageProps<"/[lang]/forgot">) {
  const t = (await getDict()).auth;
  return (
    <AuthShell
      title={t.forgotTitle}
      intro={t.forgotIntro}
      footer={
        <Link href="/login" className="font-semibold text-brand hover:underline">
          {t.backToLogin}
        </Link>
      }
    >
      <Suspense fallback={null}>
        <ExpiredNotice searchParams={searchParams} />
      </Suspense>
      <ForgotForm t={t} />
    </AuthShell>
  );
}
