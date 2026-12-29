import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { customerWhatsappUrl } from "@/lib/admin-orders";
import {
  EMPTY_OFFER,
  OFFER_STATE,
  offerDraft,
  offerMessage,
  offerState,
  tbilisiToday,
  type AdminOffer,
} from "@/lib/admin-requests";
import { getAdminOffersPage, getAdminRequest, siteOrigin } from "@/lib/data/admin-requests";
import { pageCount, pageHref, parsePage } from "@/lib/paging";
import { Pager } from "../pager";
import { formatGel } from "@/lib/format";
import { changeOffer } from "../actions";
import { CopyButton } from "./copy-button";
import { OfferForm } from "./offer-form";

export const metadata: Metadata = { title: "შეთავაზებები" };

type Props = PageProps<"/[lang]/admin/offers">;

const STATE_STYLES = {
  info: "bg-brand-soft text-brand",
  wait: "bg-wait-soft text-wait",
  ok: "bg-ok-soft text-ok",
  off: "bg-surface text-muted",
} as const;

const SMALL_BUTTON =
  "inline-flex h-10 cursor-pointer items-center rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold transition-colors hover:border-faint/70";

const shortDate = (date: string) => date.split("-").reverse().join(".");

function OfferRow({ offer, today, origin }: { offer: AdminOffer; today: string; origin: string }) {
  const state = offerState(offer, today);
  const { label, tone } = OFFER_STATE[state];
  const url = `${origin}/offer/${offer.token}`;
  const whatsapp = customerWhatsappUrl(offer.phone, offerMessage(offer, url));

  return (
    <li data-testid="admin-offer" data-state={state} className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-bold tabular-nums">{offer.id}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATE_STYLES[tone]}`}
            >
              {label}
            </span>
          </p>
          <p className="mt-1 text-sm break-words">
            <span className="font-semibold">{offer.name}</span>
            <span className="text-muted">
              {offer.type && ` · ${offer.type}`}
              {offer.note && ` · ${offer.note}`}
            </span>
          </p>
          <p className="mt-0.5 text-[13px] break-words text-muted">
            {offer.customerName || "მყიდველი მითითებული არ არის"}
            {offer.phone && ` · ${offer.phone}`}
            {` · ${shortDate(offer.expiresAt)}-მდე`}
          </p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className="font-extrabold">{formatGel(offer.price)}</p>
          {offer.qty > 1 && <p className="text-[13px] text-muted">× {offer.qty}</p>}
          {offer.cost !== null && (
            <p className="text-[13px] text-faint">თვითღირ. {formatGel(offer.cost)}</p>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {state === "active" && (
          <>
            <CopyButton text={url} />
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={SMALL_BUTTON}>
                WhatsApp
              </a>
            )}
            <form action={changeOffer}>
              <input type="hidden" name="id" value={offer.id} />
              <input type="hidden" name="intent" value="cancel" />
              <button type="submit" className={`${SMALL_BUTTON} text-accent-strong`}>
                გაუქმება
              </button>
            </form>
          </>
        )}
        {(state === "cancelled" || state === "expired") && (
          <form action={changeOffer}>
            <input type="hidden" name="id" value={offer.id} />
            <input type="hidden" name="intent" value="reactivate" />
            <button type="submit" className={SMALL_BUTTON}>
              გააქტიურება კიდევ 7 დღით
            </button>
          </form>
        )}
        {state === "used" && offer.orderNumber && (
          <Link
            href={`/admin/orders/${offer.orderNumber}`}
            prefetch={false}
            className="text-[13px] font-semibold text-brand hover:underline"
          >
            შეკვეთა {offer.orderNumber} →
          </Link>
        )}
      </div>
    </li>
  );
}

async function Draft({ searchParams }: Pick<Props, "searchParams">) {
  const params = await searchParams;
  const from = Number(params.from);
  const request = Number.isSafeInteger(from) && from > 0 ? await getAdminRequest(from) : null;
  const index = Number(params.item);
  const initial = request ? offerDraft(request, Number.isInteger(index) ? index : 0) : EMPTY_OFFER;

  return (
    <>
      {request && (
        <p className="mb-4 rounded-xl bg-brand-soft px-3.5 py-3 text-sm text-brand">
          შევსებულია მოთხოვნიდან: {request.customerName}. ფასი თქვენ ჩაწერეთ.
        </p>
      )}
      {/* Keyed so opening another request's draft refills the fields. */}
      <OfferForm key={request ? `${request.id}:${index}` : "blank"} initial={initial} />
    </>
  );
}

async function Offers({ searchParams }: Pick<Props, "searchParams">) {
  const page = parsePage(await searchParams);
  const [{ offers, total }, origin] = await Promise.all([getAdminOffersPage(page), siteOrigin()]);
  const today = tbilisiToday();
  const pager = (
    <Pager
      page={page}
      pages={pageCount(total)}
      label="შეთავაზებების გვერდები"
      href={(target) => pageHref("/admin/offers", {}, target)}
    />
  );
  if (offers.length === 0 && total > 0) {
    return (
      <>
        <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
          ამ გვერდზე შეთავაზება აღარ არის.
        </p>
        {pager}
      </>
    );
  }
  if (offers.length === 0) {
    return (
      <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
        შეთავაზება ჯერ არ შექმნილა.
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y divide-line">
        {offers.map((offer) => (
          <OfferRow key={offer.id} offer={offer} today={today} origin={origin} />
        ))}
      </ul>
      {pager}
    </>
  );
}

export default function AdminOffersPage({ searchParams }: Props) {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">შეთავაზებები</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-8">
        <section aria-labelledby="new-offer" className="rounded-2xl border border-line p-4 sm:p-6">
          <h2 id="new-offer" className="mb-1 text-lg font-extrabold tracking-tight">
            ახალი შეთავაზება
          </h2>
          <p className="mb-4 text-[13px] leading-relaxed text-muted">
            იქმნება პირადი ბმული, რომლითაც მყიდველი ერთხელ აფორმებს შეკვეთას ამ ფასად.
          </p>
          <Suspense
            fallback={
              <div aria-hidden="true" className="animate-shimmer h-96 rounded-xl bg-surface" />
            }
          >
            <Draft searchParams={searchParams} />
          </Suspense>
        </section>
        <section
          aria-labelledby="offer-list"
          className="min-w-0 rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="offer-list" className="text-lg font-extrabold tracking-tight">
            გაცემული შეთავაზებები
          </h2>
          <Suspense
            fallback={
              <div aria-hidden="true" className="animate-shimmer mt-3 h-64 rounded-xl bg-surface" />
            }
          >
            <Offers searchParams={searchParams} />
          </Suspense>
        </section>
      </div>
    </>
  );
}
