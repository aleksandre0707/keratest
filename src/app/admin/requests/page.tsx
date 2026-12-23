import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { customerWhatsappUrl } from "@/lib/admin-orders";
import {
  filterRequests,
  parseRequestFilter,
  REQUEST_FILTERS,
  type AdminRequest,
} from "@/lib/admin-requests";
import { openAdminRequests } from "@/lib/data/admin-requests";
import { formatGel } from "@/lib/format";
import { REQUEST_KIND, REQUEST_STATUS } from "@/lib/request";
import { ReplyForm } from "./reply-form";

export const metadata: Metadata = { title: "მოთხოვნები" };

type Props = PageProps<"/admin/requests">;

const STATUS_STYLES = {
  info: "bg-brand-soft text-brand",
  ok: "bg-ok-soft text-ok",
  off: "bg-surface text-muted",
} as const;

const requestDate = new Intl.DateTimeFormat("ka-GE", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tbilisi",
});

function RequestCard({ request }: { request: AdminRequest }) {
  const status = REQUEST_STATUS[request.status] ?? { label: request.status, tone: "info" as const };
  const whatsapp = customerWhatsappUrl(
    request.phone,
    `გამარჯობა, ${request.customerName}! გწერთ თქვენი მოთხოვნის თაობაზე.`,
  );
  const who = [request.company, request.taxId && `ს/კ ${request.taxId}`, request.city]
    .filter(Boolean)
    .join(" · ");

  return (
    <li
      data-testid="admin-request"
      data-status={request.status}
      className="rounded-2xl border border-line p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <p className="font-bold">{REQUEST_KIND[request.kind] ?? request.kind}</p>
        {!request.seen && (
          <span className="rounded-full bg-accent-strong px-2 py-0.5 text-[11px] font-bold text-white">
            ახალი
          </span>
        )}
        <span
          className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${STATUS_STYLES[status.tone]}`}
        >
          {status.label}
        </span>
        <p className="ml-auto text-[13px] text-faint">
          <time dateTime={request.createdAt}>
            {requestDate.format(new Date(request.createdAt))}
          </time>
        </p>
      </div>

      <p className="mt-2 text-sm">
        <span className="font-semibold">{request.customerName}</span>
        {" · "}
        <a
          href={`tel:${request.phone.replace(/[^\d+]/g, "")}`}
          className="text-brand underline underline-offset-2 hover:no-underline"
        >
          {request.phone}
        </a>
        {whatsapp && (
          <>
            {" · "}
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand underline underline-offset-2 hover:no-underline"
            >
              WhatsApp-ით მიწერა
            </a>
          </>
        )}
        <span className="text-muted">{request.hasAccount ? " · ანგარიშით" : " · სტუმარი"}</span>
      </p>
      {who && <p className="mt-0.5 text-[13px] break-words text-muted">{who}</p>}

      <ul className="mt-3 divide-y divide-line rounded-xl bg-surface px-3.5">
        {request.items.map((item, index) => (
          <li
            key={index}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"
          >
            <p className="min-w-0 text-sm break-words">
              {item.kind === "custom" && (
                <span className="mr-1.5 rounded bg-wait-soft px-1.5 py-0.5 text-[11px] font-bold text-wait">
                  მოსაძიებელი
                </span>
              )}
              <span className="font-semibold">{item.name}</span>
              <span className="text-muted tabular-nums"> × {item.qty}</span>
              {item.kind === "product" && item.price !== null && (
                <span className="text-muted tabular-nums"> · საცალო {formatGel(item.price)}</span>
              )}
            </p>
            <Link
              href={`/admin/offers?from=${request.id}&item=${index}`}
              className="shrink-0 text-[13px] font-semibold text-brand hover:underline"
            >
              შეთავაზების შექმნა →
            </Link>
          </li>
        ))}
      </ul>
      {request.note && <p className="mt-2.5 text-sm break-words text-muted">„{request.note}“</p>}

      {/* Not keyed by its values: a remount after saving would drop the "saved" note. */}
      <ReplyForm requestId={request.id} status={request.status} adminNote={request.adminNote} />
    </li>
  );
}

async function Requests({ searchParams }: Pick<Props, "searchParams">) {
  const [requests, params] = await Promise.all([openAdminRequests(), searchParams]);
  const filter = parseRequestFilter(params);
  const shown = filterRequests(requests, filter);

  return (
    <>
      <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {REQUEST_FILTERS.map((entry) => {
          const active = entry.id === filter;
          return (
            <li key={entry.id} className="shrink-0">
              <Link
                href={
                  entry.id === "open" ? "/admin/requests" : `/admin/requests?status=${entry.id}`
                }
                prefetch={false}
                aria-current={active ? "true" : undefined}
                className={`flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                  active
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-white hover:border-faint/70"
                }`}
              >
                {entry.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm text-muted">ნაჩვენებია {shown.length}</p>
      {shown.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
          ამ ფილტრით მოთხოვნა არ არის.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </ul>
      )}
    </>
  );
}

export default function AdminRequestsPage({ searchParams }: Props) {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">მოთხოვნები</h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer space-y-3">
            <div className="h-9 w-72 rounded-full bg-surface" />
            <div className="h-56 rounded-2xl bg-surface" />
            <div className="h-56 rounded-2xl bg-surface" />
          </div>
        }
      >
        <Requests searchParams={searchParams} />
      </Suspense>
    </>
  );
}
