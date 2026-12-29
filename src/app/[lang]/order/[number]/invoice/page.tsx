import type { Metadata } from "next";
import { Link } from "@/components/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { InvoiceSheet } from "@/components/invoice/invoice-sheet";
import { PrintButton } from "@/components/invoice/print-button";
import { findVisitorOrder } from "@/lib/data/order-access";
import { fmt } from "@/lib/i18n/format";
import { localePath } from "@/lib/i18n/locale";
import { getDict, getLocale } from "@/lib/i18n/server";
import { buildInvoice } from "@/lib/invoice";
import { seller } from "@/lib/store";

type Props = PageProps<"/[lang]/order/[number]/invoice">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).invoice.title, robots: { index: false, follow: false } };
}

async function InvoiceBody({ params }: Props) {
  const [{ number }, dict, locale] = await Promise.all([params, getDict(), getLocale()]);
  const { order } = await findVisitorOrder(number);
  const invoice = order && buildInvoice(order, seller(), dict.invoice, locale);
  // No access, or an order paid another way: the order page explains either.
  if (!invoice) redirect(localePath(locale, `/order/${encodeURIComponent(number)}`));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/order/${invoice.orderNumber}`}
          className="text-sm font-semibold text-brand hover:underline"
        >
          {fmt(dict.order.backToOrder, { number: invoice.orderNumber })}
        </Link>
        <PrintButton label={dict.invoice.print} />
      </div>
      <InvoiceSheet invoice={invoice} />
    </>
  );
}

export default function InvoicePage(props: Props) {
  return (
    <div className="container-page py-8 sm:py-12 print:p-0">
      <div className="mx-auto max-w-3xl">
        <Suspense
          fallback={
            <div aria-hidden="true" className="animate-shimmer h-[36rem] rounded-2xl bg-surface" />
          }
        >
          <InvoiceBody {...props} />
        </Suspense>
      </div>
    </div>
  );
}
