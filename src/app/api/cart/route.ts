import { NextResponse, type NextRequest } from "next/server";
import { MAX_LINES } from "@/lib/cart";
import { getActiveProducts, getDeliverySettings } from "@/lib/data/catalog";

/**
 * Current data for the products in a visitor's cart, plus delivery rates.
 * The cart itself lives in the browser; this only supplies fresh names,
 * prices and stock for display. Products that are gone are simply absent.
 */
export async function GET(request: NextRequest) {
  const ids = new Set(
    (request.nextUrl.searchParams.get("ids") ?? "")
      .split(",")
      .filter((part) => /^[1-9]\d{0,14}$/.test(part))
      .slice(0, MAX_LINES)
      .map(Number),
  );

  const [all, delivery] = await Promise.all([getActiveProducts(), getDeliverySettings()]);
  return NextResponse.json(
    { products: all.filter((product) => ids.has(product.id)), delivery },
    { headers: { "Cache-Control": "no-store" } },
  );
}
