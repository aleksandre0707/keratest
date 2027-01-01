import { Link } from "@/components/link";
import type { MyRequest } from "@/lib/data/account";
import type { Dict } from "@/lib/i18n/dict";
import type { Locale } from "@/lib/i18n/locale";
import { REQUEST_STATUS } from "@/lib/request";

const STATUS_STYLES = {
  info: "bg-brand-soft text-brand",
  ok: "bg-ok-soft text-ok",
  off: "bg-surface text-muted",
} as const;

const requestDate = (locale: Locale) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ka-GE", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tbilisi",
  });

/** The customer's price and sourcing requests, with the shop's answer when there is one. */
export function RequestsList({
  t,
  locale,
  requests,
}: {
  t: Dict["account"];
  locale: Locale;
  requests: MyRequest[];
}) {
  const kinds: Record<string, string> = { wholesale: t.kindWholesale, find: t.kindFind };
  const statuses: Record<string, string> = {
    new: t.statusNew,
    answered: t.statusAnswered,
    closed: t.statusClosed,
  };
  return (
    <section aria-labelledby="requests-title" className="rounded-2xl border border-line p-4 sm:p-6">
      <h2 id="requests-title" className="text-lg font-extrabold tracking-tight">
        {t.requests}
      </h2>
      {requests.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          {t.noRequests}{" "}
          <Link href="/request" className="font-semibold text-brand hover:underline">
            {t.requestLink}
          </Link>
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {requests.map((request) => {
            const tone = REQUEST_STATUS[request.status]?.tone ?? "info";
            const status = { tone, label: statuses[request.status] ?? request.status };
            return (
              <li key={request.id} data-testid="account-request" className="py-3.5">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-bold">{kinds[request.kind] ?? request.kind}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATUS_STYLES[status.tone]}`}
                  >
                    {status.label}
                  </span>
                </p>
                <p className="mt-1 text-[13px] break-words text-muted">
                  <time dateTime={request.createdAt}>
                    {requestDate(locale).format(new Date(request.createdAt))}
                  </time>
                  {request.items && ` · ${request.items}`}
                </p>
                {request.answer && (
                  <p className="mt-2 rounded-xl bg-surface px-3.5 py-2.5 text-sm">
                    <span className="font-semibold">{t.answer} </span>
                    {request.answer}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
