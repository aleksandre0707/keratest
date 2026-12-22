import { CATEGORIES, STORE, telUrl, whatsappUrl } from "@/lib/store";

// Stage 1 placeholder: proves the stack (fonts, Tailwind theme, layout) end to
// end. The real storefront arrives in stage 2.
export default function HomePage() {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-xl bg-brand text-xl font-extrabold text-white"
            >
              კ
            </span>
            <div className="leading-tight">
              <p className="text-lg font-bold">{STORE.name}</p>
              <p className="text-sm text-muted">{STORE.tagline}</p>
            </div>
          </div>
          <a href={telUrl()} className="text-sm font-semibold whitespace-nowrap text-brand">
            {STORE.phone}
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:py-16">
        <p className="inline-block rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">
          საიტი მალე გაიხსნება
        </p>
        <h1 className="mt-4 text-3xl leading-tight font-extrabold sm:text-5xl">
          საოჯახო ტექნიკა <span className="text-accent">თქვენი კერისთვის</span>
        </h1>
        <p className="mt-4 max-w-2xl text-base text-muted sm:text-lg">
          ახალ მაღაზიაზე ვმუშაობთ. მანამდე შეკვეთისთვის ან ფასის გასაგებად მოგვწერეთ ან დაგვირეკეთ —{" "}
          {STORE.hours}.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={whatsappUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-brand px-5 py-3 text-center font-semibold text-white hover:bg-brand-dark"
          >
            მოგვწერეთ WhatsApp-ზე
          </a>
          <a
            href={`mailto:${STORE.email}`}
            className="rounded-xl border border-line px-5 py-3 text-center font-semibold hover:bg-surface"
          >
            {STORE.email}
          </a>
        </div>

        <section aria-labelledby="categories-title" className="mt-12">
          <h2 id="categories-title" className="text-xl font-bold">
            კატეგორიები
          </h2>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((category) => (
              <li
                key={category.id}
                className="rounded-xl border border-line bg-surface px-4 py-5 font-semibold"
              >
                {category.name}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 text-sm text-muted">
          © {STORE.name} · kera.ge
        </div>
      </footer>
    </>
  );
}
