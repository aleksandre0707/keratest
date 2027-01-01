import type { Metadata } from "next";
import { Link } from "@/components/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logout } from "@/lib/auth-actions";
import { LangField } from "@/components/locale";
import { orderStatus, paymentLabel } from "@/lib/checkout";
import { localePath, type Locale } from "@/lib/i18n/locale";
import { getDict, getLocale } from "@/lib/i18n/server";
import { getMyOrders, getMyRequests, getProfile } from "@/lib/data/account";
import { formatGel } from "@/lib/format";
import { getAdminCandidate } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/supabase/session";
import { ProfileForm } from "./profile-form";
import { RequestsList } from "./requests-list";
import { Message } from "@/components/message";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).account.title, robots: { index: false, follow: false } };
}

const STATUS_STYLES = {
  info: "bg-brand-soft text-brand",
  wait: "bg-wait-soft text-wait",
  ok: "bg-ok-soft text-ok",
  off: "bg-surface text-muted",
} as const;

const orderDate = (locale: Locale) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ka-GE", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tbilisi",
  });

async function AccountBody({ searchParams }: Pick<PageProps<"/[lang]/account">, "searchParams">) {
  const [user, dict, locale] = await Promise.all([getSessionUser(), getDict(), getLocale()]);
  const t = dict.account;
  // The proxy already redirects signed-out visitors; this covers a session that ended since.
  if (!user) redirect(localePath(locale, "/login"));

  const [profile, orders, requests, admin, query] = await Promise.all([
    getProfile(user.id),
    getMyOrders(user.id),
    getMyRequests(user.id),
    getAdminCandidate(),
    searchParams,
  ]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-1.5 truncate text-muted">
            {profile.full_name && `${profile.full_name} · `}
            {user.email}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {admin && (
            <Link
              href="/admin"
              className="inline-flex h-11 items-center rounded-xl bg-ink px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              {t.admin}
            </Link>
          )}
          <form action={logout}>
            <LangField />
            <button
              type="submit"
              className="h-11 cursor-pointer rounded-xl border border-line bg-white px-5 text-sm font-semibold transition-colors hover:border-faint/70"
            >
              {t.signOut}
            </button>
          </form>
        </div>
      </div>

      {query.password === "changed" && (
        <Message tone="ok" className="mt-5">
          {t.passwordChanged}
        </Message>
      )}

      <div className="mt-6 grid items-start gap-5 sm:mt-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-8">
        <section
          aria-labelledby="profile-title"
          className="rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="profile-title" className="mb-4 text-lg font-extrabold tracking-tight">
            {t.profile}
          </h2>
          <ProfileForm t={t} profile={profile} />
        </section>

        <div className="min-w-0 space-y-5">
          <section
            aria-labelledby="orders-title"
            className="rounded-2xl border border-line p-4 sm:p-6"
          >
            <h2 id="orders-title" className="text-lg font-extrabold tracking-tight">
              {t.orders}
            </h2>
            {orders.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                {t.noOrders}{" "}
                <Link href="/" className="font-semibold text-brand hover:underline">
                  {t.toCatalog}
                </Link>
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {orders.map((order) => {
                  const status = orderStatus(order.status, locale);
                  return (
                    <li key={order.number}>
                      <Link
                        href={`/order/${order.number}`}
                        data-testid="account-order"
                        className="group -mx-2 flex items-start justify-between gap-4 rounded-xl px-2 py-3.5 transition-colors hover:bg-surface"
                      >
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span className="font-bold group-hover:text-brand">{order.number}</span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATUS_STYLES[status.tone]}`}
                            >
                              {status.label}
                            </span>
                          </span>
                          <span className="mt-1 block text-[13px] text-muted">
                            <time dateTime={order.createdAt}>
                              {orderDate(locale).format(new Date(order.createdAt))}
                            </time>
                            {order.items && ` · ${order.items}`}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block font-bold tabular-nums">
                            {formatGel(order.total)}
                          </span>
                          <span className="block max-w-36 text-[13px] text-muted">
                            {paymentLabel(order.payment, locale)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <RequestsList t={t} locale={locale} requests={requests} />
        </div>
      </div>
    </>
  );
}

export default function AccountPage({ searchParams }: PageProps<"/[lang]/account">) {
  return (
    <div className="container-page py-6 sm:py-10">
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer space-y-6">
            <div className="h-12 w-72 max-w-full rounded-lg bg-surface" />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-8">
              <div className="h-[30rem] rounded-2xl bg-surface" />
              <div className="h-64 rounded-2xl bg-surface" />
            </div>
          </div>
        }
      >
        <AccountBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
