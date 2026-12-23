"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";
import { STORE, telUrl } from "@/lib/store";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  // This boundary catches the error, so nothing else would report it.
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <div className="container-page py-20 text-center">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">რაღაც ვერ ჩაიტვირთა</h1>
      <p className="mx-auto mt-3 max-w-md text-muted">
        სცადეთ თავიდან. თუ პრობლემა გრძელდება, დაგვირეკეთ:{" "}
        <a href={telUrl()} className="font-semibold text-brand">
          {STORE.phone}
        </a>
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex h-11 cursor-pointer items-center rounded-xl bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
      >
        თავიდან ცდა
      </button>
    </div>
  );
}
