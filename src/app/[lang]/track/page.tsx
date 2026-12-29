import type { Metadata } from "next";
import { getDict } from "@/lib/i18n/server";
import { STORE, telUrl } from "@/lib/store";
import { TrackForm } from "./track-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDict()).track;
  return { title: t.title, description: t.description };
}

export default async function TrackPage() {
  const t = (await getDict()).track;
  return (
    <div className="container-page py-8 sm:py-14">
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.title}</h1>
        <p className="mt-2 mb-6 text-muted">{t.lead}</p>
        <TrackForm t={t} />
        <p className="mt-6 text-center text-sm text-muted">
          {t.forgot}{" "}
          <a href={telUrl()} className="font-semibold whitespace-nowrap text-brand">
            {STORE.phone}
          </a>
        </p>
      </div>
    </div>
  );
}
