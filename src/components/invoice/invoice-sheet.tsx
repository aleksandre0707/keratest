import { formatGel } from "@/lib/format";
import type { Invoice } from "@/lib/invoice";
import { STORE } from "@/lib/store";

const STATE = {
  due: null,
  paid: { label: "გადახდილია", className: "border-ok text-ok" },
  cancelled: { label: "შეკვეთა გაუქმებულია", className: "border-faint text-muted" },
} as const;

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-bold tracking-widest text-muted uppercase">{children}</p>;
}

/**
 * The invoice as a sheet of paper. On screen it sits in a frame; printed,
 * everything around it disappears (see `[data-invoice]` in globals.css).
 */
export function InvoiceSheet({ invoice }: { invoice: Invoice }) {
  const state = STATE[invoice.state];
  return (
    <article
      data-invoice
      aria-labelledby="invoice-title"
      className="rounded-2xl border border-line bg-white p-5 text-sm sm:p-8 print:rounded-none print:border-0 print:p-0"
    >
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-b-[3px] border-brand pb-5">
        <div>
          <h1 id="invoice-title" className="text-3xl font-extrabold tracking-tight">
            ინვოისი
          </h1>
          <p className="mt-1">
            №{" "}
            <span data-testid="invoice-no" className="font-bold">
              {invoice.invoiceNo}
            </span>
            <span className="text-muted"> · შეკვეთა {invoice.orderNumber}</span>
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
          <Label>მყიდველი</Label>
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
              <Label>თარიღი</Label>
            </dt>
            <dd className="mt-1 font-semibold">{invoice.issued}</dd>
          </div>
          {invoice.due && (
            <div>
              <dt>
                <Label>გადახდის ვადა</Label>
              </dt>
              <dd className="mt-1 font-semibold" data-testid="invoice-due">
                {invoice.due}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <table className="w-full border-collapse tabular-nums">
        <caption className="sr-only">პროდუქტები</caption>
        <thead>
          <tr className="border-b border-line text-left text-[11px] tracking-wider text-muted uppercase">
            <th
              scope="col"
              className="hidden w-8 py-2 pr-2 font-bold sm:table-cell print:table-cell"
            >
              #
            </th>
            <th scope="col" className="py-2 pr-2 font-bold">
              დასახელება
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-bold">
              რაოდ.
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-bold">
              ფასი
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-bold">
              ჯამი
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
          <dt className="text-muted">პროდუქტები</dt>
          <dd>{formatGel(invoice.subtotal)}</dd>
        </div>
        {invoice.discount > 0 && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              ფასდაკლება{invoice.promoCode ? ` (${invoice.promoCode})` : ""}
            </dt>
            <dd>−{formatGel(invoice.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <dt className="text-muted">მიწოდება</dt>
          <dd>{invoice.deliveryFee > 0 ? formatGel(invoice.deliveryFee) : "უფასო"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t-2 border-ink pt-2">
          <dt className="font-extrabold">{invoice.state === "due" ? "სულ გადასახდელი" : "სულ"}</dt>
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
            <Label>გადარიცხვის რეკვიზიტები</Label>
          </h2>
          {invoice.transfer ? (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">მიმღები</dt>
              <dd className="font-semibold break-words">{invoice.transfer.recipient}</dd>
              <dt className="text-muted">ბანკი</dt>
              <dd className="font-semibold break-words">{invoice.transfer.bank}</dd>
              <dt className="text-muted">IBAN</dt>
              <dd className="font-mono font-semibold break-all">{invoice.transfer.iban}</dd>
              <dt className="text-muted">თანხა</dt>
              <dd className="font-semibold">{formatGel(invoice.total)}</dd>
              <dt className="text-muted">დანიშნულება</dt>
              <dd className="font-semibold">{invoice.purpose}</dd>
            </dl>
          ) : (
            <p className="mt-2">
              საბანკო რეკვიზიტებს ოპერატორი გამოგიგზავნით მითითებულ ნომერზე სამუშაო საათებში (
              {STORE.hours}). გადარიცხვის დანიშნულებაში მიუთითეთ:{" "}
              <span className="font-semibold">{invoice.purpose}</span>.
            </p>
          )}
        </section>
      )}

      <p className="mt-6 text-[13px] text-muted">
        {invoice.state === "due" && "პროდუქცია გაიგზავნება თანხის ჩარიცხვის შემდეგ. "}
        კითხვებისთვის: {STORE.phone}, {STORE.email}
      </p>
    </article>
  );
}
