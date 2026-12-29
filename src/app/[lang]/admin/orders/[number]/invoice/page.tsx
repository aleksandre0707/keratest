import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InvoiceSheet } from "@/components/invoice/invoice-sheet";
import { PrintButton } from "@/components/invoice/print-button";
import { isOrderNumber } from "@/lib/checkout";
import { openAdminOrder } from "@/lib/data/admin-orders";
import { buildInvoice } from "@/lib/invoice";
import { seller } from "@/lib/store";

type Props = PageProps<"/[lang]/admin/orders/[number]/invoice">;

export const metadata: Metadata = { title: "ინვოისი" };

async function InvoiceBody({ params }: Props) {
  const { number } = await params;
  const order = isOrderNumber(number) ? await openAdminOrder(number) : null;
  const invoice = order && buildInvoice(order, seller());
  if (!invoice) notFound();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/admin/orders/${invoice.orderNumber}`}
          className="text-sm font-semibold text-brand hover:underline"
        >
          ← შეკვეთა {invoice.orderNumber}
        </Link>
        <PrintButton label="ბეჭდვა / PDF-ად შენახვა" />
      </div>
      <InvoiceSheet invoice={invoice} />
    </>
  );
}

export default function AdminInvoicePage(props: Props) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense
        fallback={
          <div aria-hidden="true" className="animate-shimmer h-[36rem] rounded-2xl bg-surface" />
        }
      >
        <InvoiceBody {...props} />
      </Suspense>
    </div>
  );
}
