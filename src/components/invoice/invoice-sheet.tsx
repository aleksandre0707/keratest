import { formatGel } from "@/lib/format";
import { fmt } from "@/lib/i18n/format";
import { getDict } from "@/lib/i18n/server";
import type { Invoice } from "@/lib/invoice";
import { STORE } from "@/lib/store";

const STATE_STYLE = {
  due: null,
  paid: "border-ok text-ok",
  cancelled: "border-faint text-muted",
} as const;

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-bold tracking-widest text-muted uppercase">{children}</p>;
}

/**
 * The invoice as a sheet of paper. On screen it sits in a frame; printed,
 * everything around it disappears (see `[data-invoice]` in globals.css).
 */
export async function InvoiceSheet({ invoice }: { invoice: Invoice }) {
  const dict = await getDict();
  const t = dict.invoice;
  const style = STATE_STYLE[invoice.state];
  const state = style && {
    className: style,
    label: invoice.state === "paid" ? t.paid : t.cancelled,
  };
  return (
    <article
      data-invoice
      aria-labelledby="invoice-title"
      className="rounded-2xl border border-line bg-white p-5 text-sm sm:p-8 print:rounded-none print:border-0 print:p-0"
    >
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-b-[3px] border-brand pb-5">
        <div>
          <h1 id="invoice-title" className="text-3xl font-extrabold tracking-tight">
            {t.title}
          </h1>
          <p className="mt-1">
            №{" "}
            <span data-testid="invoice-no" className="font-bold">
              {invoice.invoiceNo}
            </span>
            <span className="text-muted"> · {fmt(t.order, { number: invoice.orderNumber })}</span>
          </p>
          {state && (
            <p
              data-testid="invoice-state"
              className={`mt-3 inline-block rounded-lg border-2 px-3 py-1 text-[13px] font-extrabold tracking-wide uppercase ${state.className}`}
            >
              {state.label}
            </p>
          )}
        </div>
        <address className="not-italic sm:text-right" data-testid="invoice-seller">
          <p className="font-bold">{invoice.seller.name}</p>
          {invoice.seller.lines.map((line) => (
            <p key={line} className="text-muted">
              {line}
            </p>
          ))}
        </address>
      </header>

      <div className="grid gap-5 py-5 sm:grid-cols-2">
        <div data-testid="invoice-buyer">
          <Label>{t.buyer}</Label>
          <p className="mt-1 font-bold break-words">{invoice.buyer.name}</p>
          {invoice.buyer.lines.map((line, index) => (
            <p key={index} className="break-words text-muted">
              {line}
            </p>
          ))}
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:block sm:space-y-3">
          <div>
            <dt>
              <Label>{t.date}</Label>
            </dt>
            <dd className="mt-1 font-semibold">{invoice.issued}</dd>
          </div>
          {invoice.due && (
            <div>
              <dt>
                <Label>{t.due}</Label>
              </dt>
              <dd className="mt-1 font-semibold" data-testid="invoice-due">
                {invoice.due}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <table className="w-full border-collapse tabular-nums">
        <caption className="sr-only">{t.products}</caption>
        <thead>
          <tr className="border-b border-line text-left text-[11px] tracking-wider text-muted uppercase">
            <th
              scope="col"
              className="hidden w-8 py-2 pr-2 font-bold sm:table-cell print:table-cell"
            >
              #
            </th>
            <th scope="col" className="py-2 pr-2 font-bold">
              {t.item}
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-bold">
              {t.qty}
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-bold">
              {t.price}
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-bold">
              {t.sum}
            </th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, index) => (
            <tr key={index} className="border-b border-line align-top break-inside-avoid">
              <td className="hidden py-2.5 pr-2 text-muted sm:table-cell print:table-cell">
                {index + 1}
              </td>
              <td className="py-2.5 pr-2 font-semibold break-words">{line.name}</td>
              <td className="py-2.5 pl-2 text-right">{line.qty}</td>
              <td className="py-2.5 pl-2 text-right whitespace-nowrap">{formatGel(line.price)}</td>
              <td className="py-2.5 pl-2 text-right font-semibold whitespace-nowrap">
                {formatGel(line.sum)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ml-auto max-w-xs space-y-1.5 tabular-nums break-inside-avoid">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t.products}</dt>
          <dd>{formatGel(invoice.subtotal)}</dd>
        </div>
        {invoice.discount > 0 && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              {t.discount}
              {invoice.promoCode ? ` (${invoice.promoCode})` : ""}
            </dt>
            <dd>−{formatGel(invoice.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t.delivery}</dt>
          <dd>{invoice.deliveryFee > 0 ? formatGel(invoice.deliveryFee) : t.free}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t-2 border-ink pt-2">
          <dt className="font-extrabold">{invoice.state === "due" ? t.totalDue : t.total}</dt>
          <dd data-testid="invoice-total" className="text-xl font-extrabold tracking-tight">
            {formatGel(invoice.total)}
          </dd>
        </div>
      </dl>

      {invoice.state === "due" && (
        <section
          aria-labelledby="invoice-transfer"
          data-testid="invoice-transfer"
          className="mt-6 rounded-xl bg-surface p-4 break-inside-avoid print:border print:border-line print:bg-white"
        >
          <h2 id="invoice-transfer">
            <Label>{t.requisites}</Label>
          </h2>
          {invoice.transfer ? (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">{t.recipient}</dt>
              <dd className="font-semibold break-words">{invoice.transfer.recipient}</dd>
              <dt className="text-muted">{t.bank}</dt>
              <dd className="font-semibold break-words">{invoice.transfer.bank}</dd>
              <dt className="text-muted">IBAN</dt>
              <dd className="font-mono font-semibold break-all">{invoice.transfer.iban}</dd>
              <dt className="text-muted">{t.amount}</dt>
              <dd className="font-semibold">{formatGel(invoice.total)}</dd>
              <dt className="text-muted">{t.purpose}</dt>
              <dd className="font-semibold">{invoice.purpose}</dd>
            </dl>
          ) : (
            <p className="mt-2">
              {fmt(t.requisitesLater, { hours: dict.store.hours })}{" "}
              <span className="font-semibold">{invoice.purpose}</span>.
            </p>
          )}
        </section>
      )}

      <p className="mt-6 text-[13px] text-muted">
        {invoice.state === "due" && `${t.shipsAfter} `}
        {fmt(t.questions, { phone: STORE.phone, email: STORE.email })}
      </p>
    </article>
  );
}
