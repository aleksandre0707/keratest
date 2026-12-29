import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { AuthLink, RegisterForm } from "@/components/auth/forms";

export const metadata: Metadata = {
  title: "რეგისტრაცია",
  robots: { index: false, follow: true },
};

export default function RegisterPage() {
  return (
    <AuthShell
      title="რეგისტრაცია"
      intro="ანგარიშით ნახავთ შეკვეთების ისტორიას და სტატუსებს, ხოლო შეკვეთისას მონაცემები ავტომატურად შეივსება."
      footer={
        <>
          უკვე გაქვთ ანგარიში?{" "}
          <Suspense fallback={null}>
            <AuthLink href="/login">შედით</AuthLink>
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<div className="h-96" />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
