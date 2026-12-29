import type { Metadata } from "next";
import { STORE, telUrl } from "@/lib/store";
import { TrackForm } from "./track-form";

export const metadata: Metadata = {
  title: "შეკვეთის სტატუსი",
  description: "შეამოწმეთ შეკვეთის სტატუსი ნომრით და ტელეფონით.",
};

export default function TrackPage() {
  return (
    <div className="container-page py-8 sm:py-14">
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">შეკვეთის სტატუსი</h1>
        <p className="mt-2 mb-6 text-muted">
          ჩაწერეთ შეკვეთის ნომერი და ტელეფონი, რომლითაც შეკვეთა გააფორმეთ.
        </p>
        <TrackForm />
        <p className="mt-6 text-center text-sm text-muted">
          ნომერი არ გახსოვთ? დაგვირეკეთ:{" "}
          <a href={telUrl()} className="font-semibold whitespace-nowrap text-brand">
            {STORE.phone}
          </a>
        </p>
      </div>
    </div>
  );
}
