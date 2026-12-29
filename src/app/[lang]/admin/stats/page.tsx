import type { Metadata } from "next";
import { Suspense } from "react";
import { tbilisiToday } from "@/lib/admin-requests";
import {
  monthLabel,
  monthOptions,
  parsePeriod,
  periodLabel,
  periodRange,
  salesSeries,
  salesStats,
  tbilisiDate,
  type SeriesPoint,
} from "@/lib/admin-stats";
import { getFirstOrderDate, getOrdersForStats } from "@/lib/data/admin-orders";
import { formatGel } from "@/lib/format";
import { PeriodSelect } from "./period-select";
import { Message } from "@/components/message";

export const metadata: Metadata = { title: "სტატისტიკა" };

type Props = PageProps<"/[lang]/admin/stats">;

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div data-testid="stat" className="min-w-0 rounded-2xl border border-line p-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-1 text-xl font-extrabold tracking-tight break-words tabular-nums sm:text-2xl">
        {value}
      </dd>
      <dd className="text-[13px] text-faint tabular-nums">{hint}</dd>
    </div>
  );
}

/** Revenue bars. The same numbers follow as a table for screen readers. */
function Chart({ points, unit }: { points: SeriesPoint[]; unit: string }) {
  const max = Math.max(...points.map((point) => point.total), 0);
  if (max === 0) return null;
  // Too many day numbers do not fit a phone; label every fifth, and the ends.
  const sparse = points.length > 16;
  return (
    <figure>
      <div aria-hidden="true" className="flex h-40 items-end gap-[3px] sm:gap-1.5">
        {points.map((point) => (
          <div
            key={point.key}
            title={`${point.label}: ${formatGel(point.total)} · ${point.orders} შეკვეთა`}
            className="flex h-full max-w-14 min-w-0 flex-1 flex-col justify-end"
          >
            <div
              className={`rounded-t ${point.total > 0 ? "bg-brand" : "bg-line"}`}
              style={{ height: point.total > 0 ? `${Math.max(3, (point.total / max) * 100)}%` : 2 }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex gap-[3px] sm:gap-1.5">
        {points.map((point, index) => (
          <span
            key={point.key}
            className="max-w-14 min-w-0 flex-1 overflow-visible text-center text-[11px] whitespace-nowrap text-faint tabular-nums"
          >
            {!sparse || index === 0 || index === points.length - 1 || (index + 1) % 5 === 0
              ? unit === "day"
                ? point.label
                : point.key.slice(5)
              : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>შემოსავალი {unit === "day" ? "დღეების" : "თვეების"} მიხედვით</caption>
        <thead>
          <tr>
            <th scope="col">{unit === "day" ? "დღე" : "თვე"}</th>
            <th scope="col">შემოსავალი</th>
            <th scope="col">შეკვეთა</th>
          </tr>
        </thead>
        <tbody>
          {points
            .filter((point) => point.orders > 0)
            .map((point) => (
              <tr key={point.key}>
                <th scope="row">{point.label}</th>
                <td>{formatGel(point.total)}</td>
                <td>{point.orders}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  );
}

const PANEL = "rounded-2xl border border-line p-4 sm:p-6";
const PANEL_TITLE = "mb-4 text-lg font-extrabold tracking-tight";

async function Stats({ searchParams }: Pick<Props, "searchParams">) {
  const [params, first] = await Promise.all([searchParams, getFirstOrderDate()]);
  const today = tbilisiToday();
  const period = parsePeriod(params, today);
  const { orders, complete } = await getOrdersForStats(periodRange(period));
  const stats = salesStats(orders);
  const series = salesSeries(orders, period, today);
  const options = [
    ...monthOptions(first && tbilisiDate(first).slice(0, 7), today).map((month) => ({
      id: month,
      label: monthLabel(month),
    })),
    { id: "all", label: "ყველა პერიოდი" },
  ];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <PeriodSelect value={period} options={options} />
        <a
          href={`/admin/stats/export?m=${period}`}
          download
          className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-faint/70"
        >
          CSV ექსპორტი
        </a>
      </div>

      {!complete && (
        <Message tone="warn" className="mb-4">
          ამ პერიოდში ძალიან ბევრი შეკვეთაა — ნაჩვენებია ბოლო {orders.length}. ზუსტი რიცხვებისთვის
          აირჩიეთ თვე.
        </Message>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="შემოსავალი"
          value={formatGel(stats.revenue)}
          hint={`${stats.orders} შეკვეთა · მიწოდება ${formatGel(stats.delivery)}`}
        />
        <Kpi
          label="მიღებული"
          value={formatGel(stats.paid)}
          hint={`${formatGel(stats.awaiting)} მოლოდინში`}
        />
        <Kpi
          label="მოგება"
          // Without a single known cost there is no figure to show, not a zero.
          value={stats.margin === null ? "—" : formatGel(stats.profit)}
          hint={
            stats.linesWithoutCost > 0
              ? `${stats.linesWithoutCost} პოზიციას თვითღირებულება აკლია`
              : stats.discount > 0
                ? `ფასდაკლება −${formatGel(stats.discount)} გათვალისწინებულია`
                : "ყველა პოზიციით"
          }
        />
        <Kpi
          label="მარჟა"
          value={stats.margin === null ? "—" : `${stats.margin}%`}
          hint="თვითღირებულების მქონეებზე"
        />
      </dl>

      {stats.orders === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
          {periodLabel(period)}: შეკვეთა არ არის.
        </p>
      ) : (
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
          <section aria-labelledby="stats-series" className={`${PANEL} lg:col-span-2`}>
            <h2 id="stats-series" className={PANEL_TITLE}>
              შემოსავალი {period === "all" ? "თვეების" : "დღეების"} მიხედვით
            </h2>
            <Chart points={series} unit={period === "all" ? "month" : "day"} />
          </section>

          <section aria-labelledby="stats-payment" className={PANEL}>
            <h2 id="stats-payment" className={PANEL_TITLE}>
              გადახდის ფორმის მიხედვით
            </h2>
            <ul className="space-y-3">
              {stats.byPayment.map((payment) => (
                <li key={payment.name} data-testid="stat-payment">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="font-semibold">{payment.name}</span>
                    <span className="tabular-nums">
                      <span className="text-muted">{payment.orders} შეკვეთა · </span>
                      <span className="font-bold">{formatGel(payment.total)}</span>
                    </span>
                  </p>
                  <div
                    aria-hidden="true"
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface"
                  >
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{
                        width: `${stats.revenue > 0 ? (payment.total / stats.revenue) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="stats-top" className={PANEL}>
            <h2 id="stats-top" className={PANEL_TITLE}>
              ყველაზე გაყიდვადი
            </h2>
            <ol className="divide-y divide-line">
              {stats.top.map((product, index) => (
                <li
                  key={product.name}
                  data-testid="stat-product"
                  className="flex items-baseline gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                >
                  <span className="w-5 shrink-0 text-faint tabular-nums">{index + 1}.</span>
                  <span className="min-w-0 flex-1 break-words">{product.name}</span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="text-muted">{product.qty} ც · </span>
                    <span className="font-bold">{formatGel(product.revenue)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      <p className="mt-5 text-[13px] leading-relaxed text-muted">
        გაუქმებული შეკვეთები არ ითვლება. „მიღებული“ — გადახდილი, გზაში მყოფი და მიტანილი შეკვეთები.
        მოგება ითვლება იმ პოზიციებზე, რომელთაც შეკვეთის მომენტში თვითღირებულება ჰქონდა ჩაწერილი;
        პრომო-კოდის ფასდაკლება გამოკლებულია, მიწოდების ფასი მოგებაში არ შედის.
      </p>
    </>
  );
}

export default function AdminStatsPage({ searchParams }: Props) {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">სტატისტიკა</h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer space-y-4">
            <div className="h-11 w-56 rounded-xl bg-surface" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="h-24 rounded-2xl bg-surface" />
              <div className="h-24 rounded-2xl bg-surface" />
              <div className="h-24 rounded-2xl bg-surface" />
              <div className="h-24 rounded-2xl bg-surface" />
            </div>
            <div className="h-56 rounded-2xl bg-surface" />
          </div>
        }
      >
        <Stats searchParams={searchParams} />
      </Suspense>
    </>
  );
}
