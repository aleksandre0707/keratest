import { Link } from "@/components/link";
import type { MyRequest } from "@/lib/data/account";
import { REQUEST_KIND, REQUEST_STATUS } from "@/lib/request";

const STATUS_STYLES = {
  info: "bg-brand-soft text-brand",
  ok: "bg-ok-soft text-ok",
  off: "bg-surface text-muted",
} as const;

const requestDate = new Intl.DateTimeFormat("ka-GE", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Tbilisi",
});

/** The customer's price and sourcing requests, with the shop's answer when there is one. */
export function RequestsList({ requests }: { requests: MyRequest[] }) {
  return (
    <section aria-labelledby="requests-title" className="rounded-2xl border border-line p-4 sm:p-6">
      <h2 id="requests-title" className="text-lg font-extrabold tracking-tight">
        ჩემი მოთხოვნები
      </h2>
      {requests.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          მოთხოვნები არ გაქვთ.{" "}
          <Link href="/request" className="font-semibold text-brand hover:underline">
            ფასის მოთხოვნა ან მოძიება
          </Link>
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {requests.map((request) => {
            const status = REQUEST_STATUS[request.status] ?? {
              label: request.status,
              tone: "info" as const,
            };
            return (
              <li key={request.id} data-testid="account-request" className="py-3.5">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-bold">{REQUEST_KIND[request.kind] ?? request.kind}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATUS_STYLES[status.tone]}`}
                  >
                    {status.label}
                  </span>
                </p>
                <p className="mt-1 text-[13px] break-words text-muted">
                  <time dateTime={request.createdAt}>
                    {requestDate.format(new Date(request.createdAt))}
                  </time>
                  {request.items && ` · ${request.items}`}
                </p>
                {request.answer && (
                  <p className="mt-2 rounded-xl bg-surface px-3.5 py-2.5 text-sm">
                    <span className="font-semibold">პასუხი: </span>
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
