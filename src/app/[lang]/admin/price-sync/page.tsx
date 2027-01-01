import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Message } from "@/components/message";
import {
  SYNC_HEALTH,
  SYNC_KIND,
  entryDetail,
  syncHealth,
  syncTime,
  type SyncEntry,
  type SyncProblem,
} from "@/lib/admin-price-sync";
import { getPriceSync } from "@/lib/data/admin-price-sync";
import { sourceShop } from "@/lib/price-source";

export const metadata: Metadata = { title: "ფასების განახლება" };

const KIND_STYLES: Record<SyncEntry["kind"], string> = {
  price: "bg-brand-soft text-brand",
  out: "bg-surface text-muted",
  back: "bg-ok-soft text-ok",
  held: "bg-wait-soft text-wait",
  failed: "bg-wait-soft text-wait",
};

function Problem({ problem }: { problem: SyncProblem }) {
  return (
    <li data-testid="sync-problem" className="py-3.5">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Link
          href={`/admin/products/${problem.productId}`}
          prefetch={false}
          className="font-semibold text-brand hover:underline"
        >
          {problem.name}
        </Link>
        <span className="text-[13px] text-muted">{sourceShop(problem.url) ?? "წყარო"}</span>
      </p>
      <p className="mt-1 text-sm break-words text-muted">
        {problem.pendingPrice !== null
          ? `წყაროში ახლა ${problem.pendingPrice} ₾ წერია, საიტზე — ${problem.price} ₾. ცვლილება უჩვეულოდ დიდია: გამოიყენება, თუ შემდეგი შემოწმებაც იმავეს აჩვენებს.`
          : `გვერდი ${problem.fails}-ჯერ ზედიზედ ვერ წაიკითხა${problem.lastError ? ` (${problem.lastError})` : ""}. ფასი არ შეცვლილა.`}
      </p>
    </li>
  );
}

async function Sync() {
  const view = await getPriceSync();
  const health = SYNC_HEALTH[syncHealth(view.status, new Date())];
  const failing = view.problems.filter((problem) => problem.pendingPrice === null);
  const held = view.problems.filter((problem) => problem.pendingPrice !== null);

  return (
    <>
      <Message tone={health.tone}>{health.text}</Message>
      {!view.complete && (
        <Message tone="error" className="mt-3">
          მონაცემების ნაწილი ვერ ჩაიტვირთა. გადატვირთეთ გვერდი.
        </Message>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["პროდუქტი წყაროთი", String(view.status.sources)],
          ["ბოლო შემოწმება", view.status.lastRun ? syncTime(view.status.lastRun) : "—"],
          ["ვერ წაიკითხა", String(failing.length)],
          ["ელოდება დადასტურებას", String(held.length)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white px-4 py-3.5">
            <dt className="text-[13px] text-muted">{label}</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-8 text-lg font-bold">ყურადღება სჭირდება</h2>
      {view.problems.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-8 text-center text-muted">
          ყველა წყაროს გვერდი იკითხება.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {[...held, ...failing].map((problem) => (
            <Problem key={problem.productId} problem={problem} />
          ))}
        </ul>
      )}

      <h2 className="mt-8 text-lg font-bold">ბოლო ცვლილებები</h2>
      {view.entries.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-8 text-center text-muted">
          ცვლილება ჯერ არ ყოფილა.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {view.entries.map((entry) => (
            <li
              key={entry.id}
              data-testid="sync-entry"
              className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3"
            >
              <span className="w-24 shrink-0 text-[13px] text-muted tabular-nums">
                {entry.ranAt ? syncTime(entry.ranAt) : ""}
              </span>
              {entry.product ? (
                <Link
                  href={`/admin/products/${entry.product.id}`}
                  prefetch={false}
                  className="font-semibold hover:underline"
                >
                  {entry.product.name}
                </Link>
              ) : (
                <span className="text-muted">წაშლილი პროდუქტი</span>
              )}
              <span
                className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${KIND_STYLES[entry.kind]}`}
              >
                {SYNC_KIND[entry.kind]}
              </span>
              <span className="text-sm tabular-nums">{entryDetail(entry)}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 text-lg font-bold">შემოწმებები</h2>
      {view.runs.length === 0 ? (
        <p className="mt-3 text-muted">შემოწმება ჯერ არ გაშვებულა.</p>
      ) : (
        <div
          role="region"
          aria-label="შემოწმებების ცხრილი"
          tabIndex={0}
          className="mt-3 overflow-x-auto rounded-2xl border border-line"
        >
          <table className="w-full min-w-[420px] text-left text-sm tabular-nums">
            <thead className="bg-surface text-[13px] text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  დრო
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  შემოწმდა
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  შეიცვალა
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  შეჩერდა
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  ვერ წაიკითხა
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {view.runs.map((run) => (
                <tr key={run.id} data-testid="sync-run">
                  <td className="px-4 py-2.5">{syncTime(run.ranAt)}</td>
                  <td className="px-4 py-2.5">{run.checked}</td>
                  <td className="px-4 py-2.5">{run.changed}</td>
                  <td className="px-4 py-2.5">{run.held}</td>
                  <td className="px-4 py-2.5">{run.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function PriceSyncPage() {
  return (
    <>
      <h1 className="mb-3 text-2xl font-extrabold tracking-tight sm:text-3xl">ფასების განახლება</h1>
      <p className="max-w-3xl text-muted">
        დღეში ოთხჯერ (06:23, 12:23, 16:23, 20:23) საიტი ამოწმებს ყოველი პროდუქტის წყაროს გვერდს
        ee.ge-ზე ან megatechnica.ge-ზე და ფასს, ძველ ფასს და მარაგს თვითონ ანახლებს. 40%-ზე დიდი
        ცვლილება მხოლოდ მეორე შემოწმებით დადასტურების შემდეგ გამოიყენება. პრობლემაზე Telegram-ით
        შეგატყობინებთ.
      </p>
      <div className="mt-5">
        <Suspense fallback={<p className="text-muted">იტვირთება…</p>}>
          <Sync />
        </Suspense>
      </div>
    </>
  );
}
