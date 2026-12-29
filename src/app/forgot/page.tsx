import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { ForgotForm } from "@/components/auth/forms";
import { Message } from "@/components/message";

export const metadata: Metadata = {
  title: "პაროლის აღდგენა",
  robots: { index: false, follow: true },
};

async function ExpiredNotice({ searchParams }: Pick<PageProps<"/forgot">, "searchParams">) {
  if ((await searchParams).link !== "expired") return null;
  return (
    <Message tone="error" className="mb-4">
      ბმული ვადაგასულია ან უკვე გამოყენებულია. მოითხოვეთ ახალი.
    </Message>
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
