import { NextResponse, type NextRequest } from "next/server";
import { getProduct } from "@/lib/data/catalog";
import { MAX_COMPARE, parseIdsParam, type CompareProduct } from "@/lib/lists";

/**
 * Details of the products a visitor is comparing (at most four). The list
 * itself lives in the browser. Products that are gone are simply absent.
 */
export async function GET(request: NextRequest) {
  const ids = parseIdsParam(request.nextUrl.searchParams.get("ids"), MAX_COMPARE);
  const found = await Promise.all(ids.map((id) => getProduct(id)));
  // Description and gallery are not shown in the table, so they are not sent.
  const products = found.flatMap((product): CompareProduct[] => {
    if (!product) return [];
    const rest: Partial<typeof product> = { ...product };
    delete rest.description;
    delete rest.images;
    return [rest as CompareProduct];
  });
  return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
}
