import type { Metadata } from "next";
import { WishlistView } from "./wishlist-view";

export const metadata: Metadata = {
  title: "სასურველები",
  // A personal list kept in the visitor's browser; nothing for search engines.
  robots: { index: false, follow: true },
};

export default function WishlistPage() {
  return (
    <div className="container-page py-6 sm:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">სასურველები</h1>
      <p className="mt-2 mb-6 text-muted sm:mb-8">
        სია ინახება ამ ბრაუზერში — ანგარიში არ არის საჭირო.
      </p>
      <WishlistView />
    </div>
  );
}
