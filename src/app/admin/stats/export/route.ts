import type { NextRequest } from "next/server";
import { tbilisiToday } from "@/lib/admin-requests";
import { parsePeriod, periodRange, salesCsv } from "@/lib/admin-stats";
import { getOrdersForStats } from "@/lib/data/admin-orders";
import { getAdmin } from "@/lib/supabase/admin";

/**
 * The period's sales as CSV, one row per order line. Contains customers'
 * names and costs: admins only.
 */
export async function GET(request: NextRequest) {
  if (!(await getAdmin())) return new Response("Not found", { status: 404 });

  const period = parsePeriod(
    { m: request.nextUrl.searchParams.get("m") ?? undefined },
    tbilisiToday(),
  );
  const { orders } = await getOrdersForStats(periodRange(period));

  return new Response(salesCsv(orders), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="kera-sales-${period}.csv"`,
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
