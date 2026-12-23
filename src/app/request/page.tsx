import type { Metadata } from "next";
import { Suspense } from "react";
import { getProfile } from "@/lib/data/account";
import { getSessionUser } from "@/lib/supabase/session";
import { RequestForm } from "./request-form";

export const metadata: Metadata = {
  title: "ფასის მოთხოვნა და მოძიება",
  description:
    "მოითხოვეთ საბითუმო ფასი 1 ცალიდანაც ან აღწერეთ მოდელი, რომელიც საიტზე ვერ იპოვეთ — მოვიძიებთ და ფასს შემოგთავაზებთ.",
  alternates: { canonical: "/request" },
};

async function RequestLoader() {
  const user = await getSessionUser();
  if (!user) return <RequestForm />;
  const profile = await getProfile(user.id);
  return (
    <RequestForm
      signedIn
      initial={{
        name: profile.full_name,
        phone: profile.phone,
        city: profile.city,
        company: profile.company,
        tax_id: profile.tax_id,
      }}
    />
  );
}

export default function RequestPage() {
  return (
    <div className="container-page py-6 sm:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
        ფასის მოთხოვნა და მოძიება
      </h1>
      <p className="mt-2 mb-6 max-w-2xl text-muted sm:mb-8">
        საბითუმო ფასს გთავაზობთ 1 ცალიდანაც. საიტზე ვერ იპოვეთ სასურველი მოდელი? აღწერეთ — მოვიძიებთ
        და გამოგიგზავნით პირად შეთავაზებას შესაძენი ბმულით.
      </p>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="grid animate-shimmer gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8"
          >
            <div className="h-64 rounded-2xl bg-surface" />
            <div className="h-96 rounded-2xl bg-surface" />
          </div>
        }
      >
        <RequestLoader />
      </Suspense>
    </div>
  );
}
