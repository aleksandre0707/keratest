import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/fields";
import { AuthLink, LoginForm } from "@/components/auth/forms";

export const metadata: Metadata = {
  title: "შესვლა",
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return (
    <AuthShell
      title="შესვლა"
      footer={
        <>
          ანგარიში არ გაქვთ?{" "}
          <Suspense fallback={null}>
            <AuthLink href="/register">დარეგისტრირდით</AuthLink>
          </Suspense>
        </>
      }
    >
      {/* Reads ?next= from the URL. */}
      <Suspense fallback={<div className="h-72" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
