import type { Metadata } from "next";
import { Link } from "@/components/link";
import { Suspense } from "react";
import { ApplianceIcon } from "@/components/appliance-icon";
import { WhatsAppIcon } from "@/components/icons";
import { getProfile } from "@/lib/data/account";
import { getDeliverySettings } from "@/lib/data/catalog";
import { formatGel } from "@/lib/format";
import type { Dict } from "@/lib/i18n/dict";
import { fmt } from "@/lib/i18n/format";
import { getDict, getLocale } from "@/lib/i18n/server";
import { isUuid, parseOffer, type OfferView } from "@/lib/request";
import { STORE, telUrl, whatsappUrl } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session";
import { OfferForm } from "./offer-form";

type Props = PageProps<"/[lang]/offer/[token]">;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getDict()).offer.title,
    // A private link: keep it out of search engines and out of referrers.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

const offerDate = (locale: string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ka-GE", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

function closed(
  status: Exclude<OfferView["status"], "active">,
  t: Dict["offer"],
): { title: string; text: string } {
  if (status === "used") return { title: t.usedTitle, text: t.usedText };
  if (status === "expired") return { title: t.expiredTitle, text: t.expiredText };
  return { title: t.cancelledTitle, text: t.cancelledText };
}

function Notice({
  t,
  title,
  text,
  track,
}: {
  t: Dict["offer"];
  title: string;
  text: string;
  track?: boolean;
}) {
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
            {t.orderStatus}
          </Link>
        )}
        <a
          href={whatsappUrl(t.whatsappText)}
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
  const [{ token }, dict, locale] = await Promise.all([params, getDict(), getLocale()]);
  const t = dict.offer;
  const missing = <Notice t={t} title={t.missingTitle} text={t.missingText} />;
  if (!isUuid(token)) return missing;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_offer", { p_token: token });
  if (error) throw new Error(`Failed to load offer: ${error.message}`);
  const offer = parseOffer(data);
  if (!offer) return missing;
  if (offer.status !== "active")
    return <Notice t={t} {...closed(offer.status, t)} track={offer.status === "used"} />;

  const [delivery, user] = await Promise.all([getDeliverySettings(), getSessionUser()]);
  const profile = user ? await getProfile(user.id) : null;
  const subtotal = offer.price * offer.qty;

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-sm font-semibold text-brand">{t.title}</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {offer.customerName ? fmt(t.foundForName, { name: offer.customerName }) : t.foundForYou}
      </h1>

      <section
        aria-label={t.label}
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
            {offer.qty > 1 && (
              <span className="text-sm text-muted">{fmt(t.pcs, { n: offer.qty })}</span>
            )}
          </p>
          {offer.expiresAt && (
            <p className="mt-1.5 text-[13px] text-muted">
              {t.validLead}{" "}
              <time dateTime={offer.expiresAt}>
                {offerDate(locale).format(new Date(offer.expiresAt))}
              </time>
              {locale === "en" ? " " : ""}
              {t.validTail}
            </p>
          )}
        </div>
      </section>

      <section
        aria-labelledby="offer-order"
        className="mt-5 rounded-2xl border border-line p-4 sm:p-6"
      >
        <h2 id="offer-order" className="mb-4 text-lg font-extrabold tracking-tight">
          {t.checkout}
        </h2>
        <OfferForm
          t={dict.checkout}
          oneTime={t.oneTime}
          messages={{
            name: dict.errors.name,
            phone: dict.errors.phone,
            address: dict.errors.address,
            email: dict.errors.email,
            payment: dict.errors.payment,
            agree: dict.errors.agree,
          }}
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
