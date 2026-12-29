import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ApplianceIcon } from "@/components/appliance-icon";
import { WhatsAppIcon } from "@/components/icons";
import { getProfile } from "@/lib/data/account";
import { getDeliverySettings } from "@/lib/data/catalog";
import { formatGel } from "@/lib/format";
import { isUuid, parseOffer, type OfferView } from "@/lib/request";
import { STORE, telUrl, whatsappUrl } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session";
import { OfferForm } from "./offer-form";

type Props = PageProps<"/[lang]/offer/[token]">;

export const metadata: Metadata = {
  title: "პირადი შეთავაზება",
  // A private link: keep it out of search engines and out of referrers.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const offerDate = new Intl.DateTimeFormat("ka-GE", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

const CLOSED: Record<Exclude<OfferView["status"], "active">, { title: string; text: string }> = {
  used: {
    title: "ამ შეთავაზებით შეკვეთა უკვე გაფორმდა",
    text: "ბმული ერთჯერადია. თუ შეკვეთა თქვენ გააფორმეთ, სტატუსს ნახავთ შეკვეთის სტატუსის გვერდზე.",
  },
  expired: {
    title: "შეთავაზების ვადა გავიდა",
    text: "დაგვიკავშირდით — ფასს გადავამოწმებთ და ახალ ბმულს გამოგიგზავნით.",
  },
  cancelled: {
    title: "შეთავაზება გაუქმებულია",
    text: "დაგვიკავშირდით, თუ პროდუქტი კვლავ გაინტერესებთ.",
  },
};

function Notice({ title, text, track }: { title: string; text: string; track?: boolean }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-surface px-6 py-12 text-center">
      <h1 className="text-xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        {track && (
          <Link
            href="/track"
            className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            შეკვეთის სტატუსი
          </Link>
        )}
        <a
          href={whatsappUrl("გამარჯობა! პირად შეთავაზებაზე გწერთ.")}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-semibold transition-colors hover:border-faint/70"
        >
          <WhatsAppIcon className="size-4.5 text-whatsapp" />
          WhatsApp
        </a>
        <a
          href={telUrl()}
          className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-5 text-sm font-semibold whitespace-nowrap transition-colors hover:border-faint/70"
        >
          {STORE.phone}
        </a>
      </div>
    </div>
  );
}

async function OfferBody({ params }: Props) {
  const { token } = await params;
  const missing = (
    <Notice
      title="შეთავაზება ვერ მოიძებნა"
      text="შეამოწმეთ, რომ ბმული სრულად არის დაკოპირებული, ან დაგვიკავშირდით."
    />
  );
  if (!isUuid(token)) return missing;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_offer", { p_token: token });
  if (error) throw new Error(`Failed to load offer: ${error.message}`);
  const offer = parseOffer(data);
  if (!offer) return missing;
  if (offer.status !== "active")
    return <Notice {...CLOSED[offer.status]} track={offer.status === "used"} />;

  const [delivery, user] = await Promise.all([getDeliverySettings(), getSessionUser()]);
  const profile = user ? await getProfile(user.id) : null;
  const subtotal = offer.price * offer.qty;

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-sm font-semibold text-brand">პირადი შეთავაზება</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {offer.customerName ? `${offer.customerName}, თქვენთვის მოვიძიეთ` : "თქვენთვის მოვიძიეთ"}
      </h1>

      <section
        aria-label="შეთავაზება"
        className="mt-5 flex items-start gap-4 rounded-2xl border border-line p-4 sm:p-6"
      >
        <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-surface text-faint sm:size-20">
          <ApplianceIcon name={offer.icon} className="size-8 sm:size-10" />
        </span>
        <div className="min-w-0 flex-1">
          <p data-testid="offer-name" className="text-lg leading-snug font-bold break-words">
            {offer.name}
          </p>
          <p className="text-sm text-muted">
            {[offer.type, offer.note].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5 tabular-nums">
            <span data-testid="offer-price" className="text-2xl font-extrabold text-accent-strong">
              {formatGel(offer.price)}
            </span>
            {offer.oldPrice && <s className="text-sm text-ink">{formatGel(offer.oldPrice)}</s>}
            {offer.qty > 1 && <span className="text-sm text-muted">× {offer.qty} ცალი</span>}
          </p>
          {offer.expiresAt && (
            <p className="mt-1.5 text-[13px] text-muted">
              მოქმედებს{" "}
              <time dateTime={offer.expiresAt}>{offerDate.format(new Date(offer.expiresAt))}</time>
              -ის ჩათვლით
            </p>
          )}
        </div>
      </section>

      <section
        aria-labelledby="offer-order"
        className="mt-5 rounded-2xl border border-line p-4 sm:p-6"
      >
        <h2 id="offer-order" className="mb-4 text-lg font-extrabold tracking-tight">
          შეკვეთის გაფორმება
        </h2>
        <OfferForm
          token={token}
          subtotal={subtotal}
          delivery={delivery}
          initial={
            profile
              ? {
                  name: profile.full_name,
                  phone: profile.phone,
                  city: profile.city,
                  address: profile.address,
                  company: profile.company,
                  tax_id: profile.tax_id,
                  email: user?.email,
                }
              : { name: offer.customerName }
          }
        />
      </section>
    </div>
  );
}

export default function OfferPage(props: Props) {
  return (
    <div className="container-page py-8 sm:py-12">
      <Suspense
        fallback={
          <div aria-hidden="true" className="mx-auto max-w-2xl animate-shimmer space-y-4">
            <div className="h-10 w-2/3 rounded-lg bg-surface" />
            <div className="h-32 rounded-2xl bg-surface" />
            <div className="h-96 rounded-2xl bg-surface" />
          </div>
        }
      >
        <OfferBody {...props} />
      </Suspense>
    </div>
  );
}
