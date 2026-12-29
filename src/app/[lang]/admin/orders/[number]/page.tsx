import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { customerWhatsappUrl, orderProfit, statusMessage } from "@/lib/admin-orders";
import { isOrderNumber } from "@/lib/checkout";
import { openAdminOrder } from "@/lib/data/admin-orders";
import { formatGel } from "@/lib/format";
import { StatusForm } from "./status-form";

export const metadata: Metadata = { title: "შეკვეთა" };

type Props = PageProps<"/[lang]/admin/orders/[number]">;

const orderDate = new Intl.DateTimeFormat("ka-GE", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tbilisi",
});

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-semibold break-words">{children}</dd>
    </div>
  );
}

async function OrderBody({ params }: Props) {
  const { number } = await params;
  const order = isOrderNumber(number) ? await openAdminOrder(number) : null;
  if (!order) notFound();

  const profit = orderProfit(order);
  const whatsapp = customerWhatsappUrl(order.phone, statusMessage(order));
  const place = [order.city, order.address].filter(Boolean).join(", ");

  return (
    <>
      <Link href="/admin/orders" className="text-sm font-semibold text-brand hover:underline">
        ← შეკვეთები
      </Link>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">
          {order.number}
        </h1>
        <p className="text-sm text-muted">
          <time dateTime={order.createdAt}>{orderDate.format(new Date(order.createdAt))}</time>
          {order.kind === "offer" && ` · შეთავაზება ${order.offerId ?? ""}`}
          {order.hasAccount ? " · ანგარიშით" : " · სტუმარი"}
        </p>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
        <div className="min-w-0 space-y-5">
          <section
            aria-labelledby="items-title"
            className="rounded-2xl border border-line p-4 sm:p-6"
          >
            <h2 id="items-title" className="text-lg font-extrabold tracking-tight">
              პროდუქტები
            </h2>
            <ul className="mt-2 divide-y divide-line">
              {order.items.map((item, index) => (
                <li key={index} className="flex items-baseline justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold break-words">{item.name}</p>
                    <p className="text-[13px] text-muted tabular-nums">
                      {item.qty} × {formatGel(item.price)}
                      {item.cost !== null && ` · თვითღირ. ${formatGel(item.cost)}`}
                    </p>
                  </div>
                  <p className="shrink-0 font-bold tabular-nums">
                    {formatGel(item.price * item.qty)}
                  </p>
                </li>
              ))}
            </ul>
            <dl className="mt-2 border-t border-line pt-2 tabular-nums">
              <Fact label="პროდუქტები">{formatGel(order.subtotal)}</Fact>
              {order.discount > 0 && (
                <Fact label={order.promoCode ? `ფასდაკლება (${order.promoCode})` : "ფასდაკლება"}>
                  −{formatGel(order.discount)}
                </Fact>
              )}
              <Fact label="მიწოდება">
                {order.deliveryFee > 0 ? formatGel(order.deliveryFee) : "უფასო"}
              </Fact>
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <dt className="font-extrabold">სულ</dt>
                <dd
                  data-testid="admin-order-total"
                  className="text-2xl font-extrabold tracking-tight"
                >
                  {formatGel(order.total)}
                </dd>
              </div>
              <div className="mt-2 flex justify-between text-[13px] text-muted">
                <dt>მოგება (მიწოდების გარეშე)</dt>
                <dd data-testid="admin-order-profit" className="font-semibold">
                  {profit === null ? "თვითღირებულება უცნობია" : formatGel(profit)}
                </dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="customer-title"
            className="rounded-2xl border border-line p-4 sm:p-6"
          >
            <h2 id="customer-title" className="text-lg font-extrabold tracking-tight">
              მყიდველი
            </h2>
            <dl className="mt-2 divide-y divide-line">
              <Fact label="სახელი">{order.customerName}</Fact>
              <Fact label="ტელეფონი">{order.phone}</Fact>
              {order.email && <Fact label="ელ. ფოსტა">{order.email}</Fact>}
              <Fact label="მისამართი">{place || "—"}</Fact>
              {order.company && <Fact label="კომპანია">{order.company}</Fact>}
              {order.taxId && <Fact label="ს/კ ან პ/ნ">{order.taxId}</Fact>}
              {order.note && <Fact label="კომენტარი">{order.note}</Fact>}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href={`tel:${order.phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-faint/70"
              >
                <PhoneIcon className="size-4 text-brand" />
                დარეკვა
              </a>
              {whatsapp && (
                <a
                  href={whatsapp}
                  data-testid="customer-whatsapp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-faint/70"
                >
                  <WhatsAppIcon className="size-4.5 text-whatsapp" />
                  WhatsApp
                </a>
              )}
            </div>
          </section>
        </div>

        <section
          aria-label="სტატუსი და გადახდა"
          className="rounded-2xl border border-line p-4 sm:p-6 lg:sticky lg:top-24"
        >
          {/* Keyed so the form starts from the stored status after a reload. */}
          <StatusForm key={order.status} orderId={order.id} status={order.status} />
          <dl className="mt-4 divide-y divide-line border-t border-line">
            <Fact label="გადახდა">{order.payment}</Fact>
            {order.invoiceNo && (
              <Fact label="ინვოისი">
                <Link
                  href={`/admin/orders/${order.number}/invoice`}
                  data-testid="admin-invoice-link"
                  className="text-brand underline underline-offset-2"
                >
                  {order.invoiceNo} — ბეჭდვა
                </Link>
              </Fact>
            )}
            <Fact label="ბოლო ცვლილება">
              <time dateTime={order.updatedAt}>{orderDate.format(new Date(order.updatedAt))}</time>
            </Fact>
          </dl>
          <p className="mt-3 text-[13px] leading-relaxed text-faint">
            სტატუსის შეცვლისას მყიდველი წერილს იღებს, თუ შეკვეთაში ელ. ფოსტა მიუთითა. შენახვის
            შემდეგ აქვე ჩანს, გაიგზავნა თუ არა.
          </p>
        </section>
      </div>
    </>
  );
}

export default function AdminOrderPage(props: Props) {
  return (
    <Suspense
      fallback={
        <div aria-hidden="true" className="animate-shimmer space-y-5">
          <div className="h-9 w-56 rounded-lg bg-surface" />
          <div className="h-80 rounded-2xl bg-surface" />
        </div>
      }
    >
      <OrderBody {...props} />
    </Suspense>
  );
}
