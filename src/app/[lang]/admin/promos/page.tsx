import type { Metadata } from "next";
import { Suspense } from "react";
import {
  PROMO_STATE,
  promoDiscount,
  promoState,
  promoTerms,
  type AdminPromo,
} from "@/lib/admin-promos";
import { tbilisiToday } from "@/lib/admin-requests";
import { getAdminPromos } from "@/lib/data/admin-promos";
import { requireAdmin } from "@/lib/supabase/admin";
import { ConfirmSubmit } from "../confirm-submit";
import { changePromo } from "./actions";
import { PromoForm } from "./promo-form";

export const metadata: Metadata = { title: "პრომო-კოდები" };

const STATE_STYLES = {
  ok: "bg-ok-soft text-ok",
  wait: "bg-wait-soft text-wait",
  off: "bg-surface text-muted",
} as const;

const SMALL_BUTTON =
  "inline-flex h-10 cursor-pointer items-center rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold transition-colors hover:border-faint/70";

function PromoRow({ promo, today }: { promo: AdminPromo; today: string }) {
  const { label, tone } = PROMO_STATE[promoState(promo, today)];
  return (
    <li
      data-testid="admin-promo"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4"
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-mono text-[15px] font-bold break-all">{promo.code}</span>
          <span className="font-bold text-brand tabular-nums">{promoDiscount(promo)}</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATE_STYLES[tone]}`}
          >
            {label}
          </span>
        </p>
        <p className="mt-1 text-[13px] text-muted tabular-nums">{promoTerms(promo)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <form action={changePromo}>
          <input type="hidden" name="code" value={promo.code} />
          <input type="hidden" name="intent" value={promo.active ? "off" : "on"} />
          <button type="submit" className={SMALL_BUTTON}>
            {promo.active ? "გამორთვა" : "ჩართვა"}
          </button>
        </form>
        {/* A code that orders already used is kept for the record. */}
        {promo.used === 0 && (
          <form action={changePromo}>
            <input type="hidden" name="code" value={promo.code} />
            <input type="hidden" name="intent" value="delete" />
            <ConfirmSubmit label="წაშლა" confirmLabel="დიახ, წაიშალოს" />
          </form>
        )}
      </div>
    </li>
  );
}

async function NewPromo() {
  await requireAdmin();
  return <PromoForm today={tbilisiToday()} />;
}

async function Promos() {
  const promos = await getAdminPromos();
  const today = tbilisiToday();
  if (promos.length === 0) {
    return (
      <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
        პრომო-კოდი ჯერ არ შექმნილა.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {promos.map((promo) => (
        <PromoRow key={promo.code} promo={promo} today={today} />
      ))}
    </ul>
  );
}

export default function AdminPromosPage() {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">პრომო-კოდები</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-8">
        <section aria-labelledby="new-promo" className="rounded-2xl border border-line p-4 sm:p-6">
          <h2 id="new-promo" className="mb-1 text-lg font-extrabold tracking-tight">
            ახალი კოდი
          </h2>
          <p className="mb-4 text-[13px] leading-relaxed text-muted">
            მყიდველი კოდს შეკვეთის გაფორმებისას წერს. ფასდაკლება ან პროცენტია, ან ფიქსირებული თანხა;
            მიწოდების ფასზე არ ვრცელდება.
          </p>
          <Suspense
            fallback={
              <div aria-hidden="true" className="animate-shimmer h-96 rounded-xl bg-surface" />
            }
          >
            <NewPromo />
          </Suspense>
        </section>
        <section aria-labelledby="promo-list" className="min-w-0">
          <h2 id="promo-list" className="mb-1 text-lg font-extrabold tracking-tight">
            კოდები
          </h2>
          <Suspense
            fallback={
              <div aria-hidden="true" className="animate-shimmer mt-3 space-y-3">
                <div className="h-16 rounded-xl bg-surface" />
                <div className="h-16 rounded-xl bg-surface" />
              </div>
            }
          >
            <Promos />
          </Suspense>
        </section>
      </div>
    </>
  );
}
