import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { ForgotForm } from "@/components/auth/forms";

export const metadata: Metadata = {
  title: "პაროლის აღდგენა",
  robots: { index: false, follow: true },
};

async function ExpiredNotice({ searchParams }: Pick<PageProps<"/forgot">, "searchParams">) {
  if ((await searchParams).link !== "expired") return null;
  return (
    <p
      role="alert"
      className="mb-4 rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-strong"
    >
      ბმული ვადაგასულია ან უკვე გამოყენებულია. მოითხოვეთ ახალი.
    </p>
  );
}

export default function ForgotPage({ searchParams }: PageProps<"/forgot">) {
  return (
    <AuthShell
      title="პაროლის აღდგენა"
      intro="ჩაწერეთ ელ. ფოსტა, რომლითაც დარეგისტრირდით — გამოგიგზავნით პაროლის შეცვლის ბმულს."
      footer={
        <Link href="/login" className="font-semibold text-brand hover:underline">
          შესვლის გვერდზე დაბრუნება
        </Link>
      }
    >
      <Suspense fallback={null}>
        <ExpiredNotice searchParams={searchParams} />
      </Suspense>
      <ForgotForm />
    </AuthShell>
  );
}
