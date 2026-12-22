import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = {
  title: "შეკვეთის გაფორმება",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="container-page py-6 sm:py-10">
      <nav aria-label="ნავიგაციის ბილიკი" className="text-[13px] text-muted">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-brand">
              მთავარი
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRightIcon className="size-3.5 text-faint" />
          </li>
          <li aria-current="page" className="font-semibold text-ink">
            შეკვეთის გაფორმება
          </li>
        </ol>
      </nav>
      <h1 className="mt-3 mb-6 text-2xl font-extrabold tracking-tight sm:mb-8 sm:text-4xl">
        შეკვეთის გაფორმება
      </h1>
      <CheckoutForm />
    </div>
  );
}
