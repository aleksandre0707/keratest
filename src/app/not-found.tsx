import type { Metadata } from "next";
import Link from "next/link";
import { categoryPath } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/store";

export const metadata: Metadata = { title: "გვერდი ვერ მოიძებნა" };

export default function NotFound() {
  return (
    <div className="container-page py-16 text-center sm:py-24">
      <p className="text-sm font-bold tracking-widest text-brand">404</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">
        გვერდი ვერ მოიძებნა
      </h1>
      <p className="mx-auto mt-3 max-w-md text-muted">
        ბმული შეიძლება მოძველდა ან მისამართი არასწორად არის აკრეფილი. სცადეთ ძებნა ან აირჩიეთ
        კატეგორია.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          მთავარი გვერდი
        </Link>
        {CATEGORIES.map((category) => (
          <Link
            key={category.id}
            href={categoryPath(category.id)}
            className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-faint/70"
          >
            {category.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
