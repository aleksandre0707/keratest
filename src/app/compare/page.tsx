import type { Metadata } from "next";
import { CompareView } from "./compare-view";

export const metadata: Metadata = {
  title: "შედარება",
  // A personal list kept in the visitor's browser; nothing for search engines.
  robots: { index: false, follow: true },
};

export default function ComparePage() {
  return (
    <div className="container-page py-6 sm:py-10">
      <h1 className="mb-4 text-2xl font-extrabold tracking-tight sm:mb-6 sm:text-4xl">შედარება</h1>
      <CompareView />
    </div>
  );
}
