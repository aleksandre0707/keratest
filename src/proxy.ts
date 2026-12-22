import { NextResponse, type NextRequest } from "next/server";
import { isCategoryId } from "@/lib/catalog";
import { isInfoSlug } from "@/lib/info";
import { parseProductParam } from "@/lib/product";

// Pages stream, so a notFound() raised while rendering arrives after the
// response has already started with a 200. For URLs we can reject cheaply,
// do it here so crawlers get a real 404 status.

const FOUND_TTL_MS = 60_000;
// Short, so a product that was just published is reachable almost at once.
const MISSING_TTL_MS = 5_000;
const MAX_ENTRIES = 5_000;
const known = new Map<number, { exists: boolean; until: number }>();

/**
 * Whether an active product with this id exists. One tiny query per product,
 * remembered briefly. Answers `true` whenever the check itself cannot be
 * made, so an outage here never hides a page that the renderer could show.
 */
async function productExists(id: number): Promise<boolean> {
  const cached = known.get(id);
  if (cached && cached.until > Date.now()) return cached.exists;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return true;

  try {
    const response = await fetch(
      `${url}/rest/v1/products?select=id&id=eq.${id}&active=eq.true&limit=1`,
      {
        headers: { apikey: anonKey, authorization: `Bearer ${anonKey}` },
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      },
    );
    if (!response.ok) return true;
    const rows: unknown = await response.json();
    const exists = Array.isArray(rows) && rows.length > 0;

    if (known.size >= MAX_ENTRIES) known.clear();
    known.set(id, { exists, until: Date.now() + (exists ? FOUND_TTL_MS : MISSING_TTL_MS) });
    return exists;
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const [, section, param = ""] = request.nextUrl.pathname.split("/");

  let found = true;
  if (section === "c") {
    found = isCategoryId(param);
  } else if (section === "page") {
    found = isInfoSlug(param);
  } else if (section === "p") {
    const id = parseProductParam(param);
    found = id !== null && (await productExists(id));
  }

  // No route matches this path, so Next renders the not-found page with a 404.
  if (!found) return NextResponse.rewrite(new URL("/_not-found", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/c/:category", "/p/:slug", "/page/:slug"],
};
