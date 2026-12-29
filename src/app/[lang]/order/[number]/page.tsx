import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckIcon, WhatsAppIcon } from "@/components/icons";
import { findPayment, isOrderNumber, ORDER_STATUS, TRANSFER, type OrderView } from "@/lib/checkout";
import { findVisitorOrder } from "@/lib/data/order-access";
import { formatGel } from "@/lib/format";
import { hasRequisites, REQUISITES, STORE, telUrl, whatsappUrl } from "@/lib/store";
import { TrackForm } from "../../track/track-form";
import { ClearCartAfterOrder } from "./placed";

type Props = PageProps<"/[lang]/order/[number]">;

export const metadata: Metadata = {
  title: "შეკვეთა",
  robots: { index: false, follow: false },
};

const STATUS_STYLES = {
  info: "bg-brand-soft text-brand",
  wait: "bg-wait-soft text-wait",
  ok: "bg-ok-soft text-ok",
  off: "bg-surface text-muted",
} as const;

const orderDate = new Intl.DateTimeFormat("ka-GE", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tbilisi",
});

function whatsappSummary(order: OrderView): string {
  return [
    `შეკვეთა ${order.number} — ${STORE.name}`,
    "",
    ...order.items.map(
      (item) => `• ${item.name} × ${item.qty} = ${formatGel(item.price * item.qty)}`,
    ),
    "",
    `სულ: ${formatGel(order.total)}`,
    `გადახდა: ${order.payment}`,
    ...(order.invoiceNo ? [`ინვოისი № ${order.invoiceNo}`] : []),
  ].join("\n");
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold break-words">{children}</dd>
    </div>
  );
}

function NextStep({ order }: { order: OrderView }) {
  if (order.status === "cancelled") return null;

  if (order.payment === TRANSFER && order.invoiceNo && order.status === "awaiting_payment") {
    return (
      <section
        aria-labelledby="pay-title"
        className="rounded-2xl border border-brand/25 bg-brand-soft p-4 sm:p-6"
      >
        <h2 id="pay-title" className="text-lg font-extrabold tracking-tight">
          შემდეგი ნაბიჯი: გადარიცხვა
        </h2>
        <p className="mt-1 text-sm text-muted">
          ჩარიცხეთ თანხა და დანიშნულებაში მიუთითეთ ინვოისის ნომერი. შეკვეთა გაიგზავნება თანხის
          ჩარიცხვის შემდეგ.
        </p>
        <dl className="mt-4 space-y-2 text-sm">
          <Row label="ინვოისი">
            <span data-testid="invoice-number">№ {order.invoiceNo}</span>
          </Row>
          <Row label="თანხა">{formatGel(order.total)}</Row>
          {hasRequisites() && (
            <>
              <Row label="მიმღები">{REQUISITES.company}</Row>
              <Row label="ბანკი">{REQUISITES.bank}</Row>
              <Row label="IBAN">
                <span className="font-mono text-[13px]">{REQUISITES.iban}</span>
              </Row>
            </>
          )}
          <Row label="დანიშნულება">ინვოისი № {order.invoiceNo}</Row>
        </dl>
        {!hasRequisites() && (
          <p className="mt-4 rounded-xl bg-white px-3.5 py-3 text-sm">
            საბანკო რეკვიზიტებს ოპერატორი გამოგიგზავნით მითითებულ ნომერზე სამუშაო საათებში (
            {STORE.hours}).
          </p>
        )}
        <Link
          href={`/order/${order.number}/invoice`}
          data-testid="invoice-link"
          className="mt-4 inline-flex h-12 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          ინვოისის ნახვა და ბეჭდვა
        </Link>
      </section>
    );
  }

  const bank = findPayment(order.payment);
  if (bank?.url && order.status === "new") {
    const kind = bank.kind === "split" ? "ნაწილ-ნაწილ გადახდა" : "განვადება";
    return (
      <section
        aria-labelledby="pay-title"
        className="rounded-2xl border border-brand/25 bg-brand-soft p-4 sm:p-6"
      >
        <h2 id="pay-title" className="text-lg font-extrabold tracking-tight">
          შემდეგი ნაბიჯი: {kind} — {bank.label}
        </h2>
        <p className="mt-1 text-sm text-muted">
          გადადით ბანკის გვერდზე და შეავსეთ განაცხადი {formatGel(order.total)}-ზე. შეკვეთა
          გაიგზავნება ბანკის დამტკიცების შემდეგ.
        </p>
        <a
          href={bank.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex h-12 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          {bank.label}-ის გვერდზე გადასვლა
        </a>
      </section>
    );
  }
  return null;
}

async function OrderBody({ params, searchParams }: Props) {
  const [{ number }, query] = await Promise.all([params, searchParams]);
  // "1": placed from the cart, which is then emptied. "offer": placed from a personal offer.
  const justPlaced = query.placed === "1" || query.placed === "offer";

  // A signed-in customer sees their own orders; a guest needs the number + phone cookie.
  const { order, mine } = await findVisitorOrder(number);

  if (!order) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">შეკვეთის ნახვა</h1>
        <p className="mt-2 mb-6 text-muted">
          შეკვეთის სანახავად ჩაწერეთ მისი ნომერი და ტელეფონი, რომლითაც გააფორმეთ.
        </p>
        <TrackForm initialNumber={isOrderNumber(number) ? number : ""} />
      </div>
    );
  }

  const status = ORDER_STATUS[order.status] ?? { label: order.status, tone: "info" as const };

  return (
    <div className="mx-auto max-w-2xl">
      {query.placed === "1" && <ClearCartAfterOrder number={order.number} />}
      {mine && !justPlaced && (
        <Link
          href="/account"
          className="mb-4 inline-block text-sm font-semibold text-brand hover:underline"
        >
          ← ჩემი შეკვეთები
        </Link>
      )}

      <div className="flex items-start gap-4">
        {justPlaced && (
          <span className="mt-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok">
            <CheckIcon className="size-6" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {justPlaced ? "შეკვეთა მიღებულია" : "თქვენი შეკვეთა"}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
            <span>
              ნომერი:{" "}
              <span data-testid="order-number" className="font-bold text-ink">
                {order.number}
              </span>
            </span>
            <span
              data-testid="order-status"
              className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${STATUS_STYLES[status.tone]}`}
            >
              {status.label}
            </span>
            {order.createdAt && (
              <time dateTime={order.createdAt}>{orderDate.format(new Date(order.createdAt))}</time>
            )}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4 sm:space-y-5">
        <NextStep order={order} />

        <section
          aria-labelledby="items-title"
          className="rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="items-title" className="text-lg font-extrabold tracking-tight">
            პროდუქტები
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {order.items.map((item, index) => (
              <li key={index} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                <span className="min-w-0 break-words">
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-muted tabular-nums">
                    {" "}
                    · {item.qty} × {formatGel(item.price)}
                  </span>
                </span>
                <span className="font-bold whitespace-nowrap tabular-nums">
                  {formatGel(item.price * item.qty)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-line pt-4 text-sm tabular-nums">
            <Row label="პროდუქტები">
              <span data-testid="order-subtotal">{formatGel(order.subtotal)}</span>
            </Row>
            {order.discount > 0 && (
              <Row label={order.promoCode ? `ფასდაკლება (${order.promoCode})` : "ფასდაკლება"}>
                <span data-testid="order-discount" className="text-ok">
                  −{formatGel(order.discount)}
                </span>
              </Row>
            )}
            <Row label="მიწოდება">
              <span data-testid="order-delivery">
                {order.deliveryFee > 0 ? formatGel(order.deliveryFee) : "უფასო"}
              </span>
            </Row>
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <dt className="text-base font-extrabold">სულ</dt>
              <dd data-testid="order-total" className="text-2xl font-extrabold tracking-tight">
                {formatGel(order.total)}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="delivery-title"
          className="rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="delivery-title" className="text-lg font-extrabold tracking-tight">
            მიწოდება და გადახდა
          </h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="მიმღები">{order.customerName}</Row>
            <Row label="ტელეფონი">{order.phone}</Row>
            <Row label="მისამართი">{[order.city, order.address].filter(Boolean).join(", ")}</Row>
            {order.company && <Row label="კომპანია">{order.company}</Row>}
            {order.taxId && <Row label="ს/კ / პ/ნ">{order.taxId}</Row>}
            <Row label="გადახდა">{order.payment}</Row>
            {order.invoiceNo && (
              <Row label="ინვოისი">
                <Link
                  href={`/order/${order.number}/invoice`}
                  className="text-brand underline underline-offset-2"
                >
                  № {order.invoiceNo}
                </Link>
              </Row>
            )}
          </dl>
        </section>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <a
            href={whatsappUrl(whatsappSummary(order))}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-faint/70"
          >
            <WhatsAppIcon className="size-4.5 text-whatsapp" />
            მოგვწერეთ ამ შეკვეთაზე
          </a>
          <Link
            href="/"
            className="flex h-12 items-center justify-center rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-faint/70"
          >
            შოპინგის გაგრძელება
          </Link>
        </div>
        <p className="text-center text-sm text-muted">
          სტატუსს ნებისმიერ დროს ნახავთ{" "}
          <Link href="/track" className="font-semibold text-brand hover:underline">
            შეკვეთის სტატუსის
          </Link>{" "}
          გვერდზე ნომრით და ტელეფონით. კითხვებისთვის:{" "}
          <a href={telUrl()} className="font-semibold whitespace-nowrap text-brand">
            {STORE.phone}
          </a>
        </p>
      </div>
    </div>
  );
}

export default function OrderPage(props: Props) {
  return (
    <div className="container-page py-8 sm:py-12">
      <Suspense
        fallback={
          <div aria-hidden="true" className="mx-auto max-w-2xl animate-shimmer space-y-4">
            <div className="h-10 w-2/3 rounded-lg bg-surface" />
            <div className="h-40 rounded-2xl bg-surface" />
            <div className="h-64 rounded-2xl bg-surface" />
          </div>
        }
      >
        <OrderBody {...props} />
      </Suspense>
    </div>
  );
}
