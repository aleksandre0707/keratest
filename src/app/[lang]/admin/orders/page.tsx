import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SearchIcon } from "@/components/icons";
import {
  filterOrders,
  ORDER_FILTERS,
  orderKpis,
  orderListHref,
  parseOrderQuery,
  type AdminOrder,
} from "@/lib/admin-orders";
import { ORDER_STATUS } from "@/lib/checkout";
import { getAdminOrders } from "@/lib/data/admin-orders";
import { formatGel } from "@/lib/format";

export const metadata: Metadata = { title: "შეკვეთები" };

type Props = PageProps<"/[lang]/admin/orders">;

const STATUS_STYLES = {
  info: "bg-brand-soft text-brand",
  wait: "bg-wait-soft text-wait",
  ok: "bg-ok-soft text-ok",
  off: "bg-surface text-muted",
} as const;

const orderDate = new Intl.DateTimeFormat("ka-GE", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tbilisi",
});

function Kpi({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-2xl border border-line p-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums">{value}</dd>
      <dd className="text-[13px] text-faint tabular-nums">{hint}</dd>
    </div>
  );
}

function OrderRow({ order }: { order: AdminOrder }) {
  const status = ORDER_STATUS[order.status] ?? { label: order.status, tone: "info" as const };
  return (
    <li data-testid="admin-order" data-status={order.status}>
      {/* Not prefetched: opening an order marks it as seen. */}
      <Link
        href={`/admin/orders/${order.number}`}
        prefetch={false}
        className="grid gap-x-4 gap-y-1.5 px-4 py-3.5 transition-colors hover:bg-surface sm:px-5 lg:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1.4fr)_9rem_10rem] lg:items-center"
      >
        <div className="flex items-center justify-between gap-2 lg:block">
          <p className="flex items-center gap-2 font-bold tabular-nums">
            {order.number}
            {!order.seen && (
              <span className="rounded-full bg-accent-strong px-2 py-0.5 text-[11px] font-bold text-white">
                ახალი
              </span>
            )}
          </p>
          <p className="text-[13px] text-faint">
            <time dateTime={order.createdAt}>{orderDate.format(new Date(order.createdAt))}</time>
          </p>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{order.customerName}</p>
          <p className="truncate text-[13px] text-muted">
            {order.phone}
            {order.city && ` · ${order.city}`}
          </p>
        </div>
        <p className="line-clamp-2 min-w-0 text-[13px] text-muted">
          {order.kind === "offer" && <span className="font-semibold text-ink">შეთავაზება · </span>}
          {order.items
            .map((item) => (item.qty > 1 ? `${item.name} × ${item.qty}` : item.name))
            .join(", ")}
        </p>
        <div className="flex items-baseline justify-between gap-2 lg:block lg:text-right">
          <p className="font-extrabold tabular-nums">{formatGel(order.total)}</p>
          <p className="truncate text-[13px] text-faint">{order.payment}</p>
        </div>
        <p className="lg:text-right">
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-[13px] font-semibold ${STATUS_STYLES[status.tone]}`}
          >
            {status.label}
          </span>
        </p>
      </Link>
    </li>
  );
}

async function Orders({ searchParams }: Pick<Props, "searchParams">) {
  const [orders, params] = await Promise.all([getAdminOrders(), searchParams]);
  const query = parseOrderQuery(params);
  const shown = filterOrders(orders, query);
  const kpis = orderKpis(orders);

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="ახალი" value={kpis.fresh} hint="დასამუშავებელი" />
        <Kpi
          label="ელოდება გადახდას"
          value={kpis.awaitingPayment}
          hint={formatGel(kpis.awaitingPaymentSum)}
        />
        <Kpi label="მისატანი" value={kpis.toDeliver} hint="გადახდილი ან გზაში" />
        <Kpi label="სულ შეკვეთა" value={kpis.total} hint="ბოლო 500" />
      </dl>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {ORDER_FILTERS.map((filter) => {
            const active = filter.id === query.status;
            return (
              <li key={filter.id} className="shrink-0">
                <Link
                  href={orderListHref({ status: filter.id, q: query.q })}
                  aria-current={active ? "true" : undefined}
                  className={`flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-white hover:border-faint/70"
                  }`}
                >
                  {filter.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <form
          action="/admin/orders"
          role="search"
          aria-label="შეკვეთების ძებნა"
          className="relative lg:w-80"
        >
          {query.status !== "open" && <input type="hidden" name="status" value={query.status} />}
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-faint" />
          <input
            type="search"
            name="q"
            defaultValue={query.q}
            aria-label="შეკვეთის ძებნა"
            placeholder="ნომერი, სახელი, ტელეფონი"
            className="h-11 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-[15px] outline-none placeholder:text-faint focus:border-brand"
          />
        </form>
      </div>

      <p className="mt-4 text-sm text-muted" data-testid="admin-order-count">
        ნაჩვენებია {shown.length}
      </p>
      {shown.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
          ამ ფილტრით შეკვეთა არ არის.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {shown.map((order) => (
            <OrderRow key={order.id} order={order} />
          ))}
        </ul>
      )}
    </>
  );
}

export default function AdminOrdersPage({ searchParams }: Props) {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">შეკვეთები</h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-2xl bg-surface" />
              ))}
            </div>
            <div className="h-96 rounded-2xl bg-surface" />
          </div>
        }
      >
        <Orders searchParams={searchParams} />
      </Suspense>
    </>
  );
}
