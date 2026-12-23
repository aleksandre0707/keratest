import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_2FA_PATH, admin2faPath, adminNext, loginPath, safeNext } from "@/lib/auth";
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

type RefreshedCookie = { name: string; value: string; options?: Record<string, unknown> };

/**
 * Keeps a signed-in session alive. Access tokens last an hour; Server
 * Components cannot write cookies, so the refresh has to happen here.
 * Visitors without a session cookie skip this entirely.
 */
async function refreshSession(request: NextRequest) {
  const none = {
    signedIn: false,
    secondFactor: false,
    cookies: [] as RefreshedCookie[],
    headers: {} as Record<string, string>,
    isAdmin: async () => false,
  };
  if (!request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) return none;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return none;

  let cookies: RefreshedCookie[] = [];
  let headers: Record<string, string> = {};
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, extraHeaders) {
        // Seen by the Server Components rendering this same request…
        for (const { name, value } of list) request.cookies.set(name, value);
        // …and sent back to the browser on the response below.
        cookies = list;
        headers = extraHeaders ?? {};
      },
    },
  });

  // Asked only for /admin. Any doubt (no row, an error) means "not an admin".
  let userId = "";
  const isAdmin = async () => {
    if (!userId) return false;
    try {
      const { data } = await supabase
        .from("profiles")
        .select("is_admin")
        .eq("id", userId)
        .maybeSingle();
      return data?.is_admin === true;
    } catch {
      return false;
    }
  };

  try {
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    userId = claims?.sub && !claims.is_anonymous ? claims.sub : "";
    return {
      signedIn: Boolean(claims?.sub),
      secondFactor: claims?.aal === "aal2",
      cookies,
      headers,
      isAdmin,
    };
  } catch {
    return { signedIn: false, secondFactor: false, cookies, headers, isAdmin };
  }
}

const ACCOUNT_ONLY = new Set(["account", "admin"]);
const GUEST_ONLY = new Set(["login", "register", "forgot"]);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const [, section, param = ""] = pathname.split("/");
  const session = await refreshSession(request);

  // An admin without the second factor sees one page of the panel: the code page.
  const onCodePage = pathname === ADMIN_2FA_PATH;
  let response: NextResponse | null = null;
  if (section === "admin" && session.signedIn && (await session.isAdmin())) {
    if (!session.secondFactor && !onCodePage) {
      response = NextResponse.redirect(new URL(admin2faPath(pathname + search), request.url));
    } else if (session.secondFactor && onCodePage) {
      const next = adminNext(request.nextUrl.searchParams.get("next"));
      response = NextResponse.redirect(new URL(next, request.url));
    }
  }

  if (response) {
    // Decided above.
  } else if (ACCOUNT_ONLY.has(section) && !session.signedIn) {
    response = NextResponse.redirect(new URL(loginPath(pathname + search), request.url));
  } else if (GUEST_ONLY.has(section) && session.signedIn) {
    const next = safeNext(request.nextUrl.searchParams.get("next"));
    response = NextResponse.redirect(new URL(next, request.url));
  } else {
    let found = true;
    if (section === "admin") {
      // Customers get the ordinary 404: the panel does not announce itself.
      found = await session.isAdmin();
    } else if (section === "c") {
      found = isCategoryId(param);
    } else if (section === "page") {
      found = isInfoSlug(param);
    } else if (section === "p") {
      const id = parseProductParam(param);
      found = id !== null && (await productExists(id));
    }
    // No route matches /_not-found, so Next renders the not-found page with a 404.
    response = found
      ? NextResponse.next({ request })
      : NextResponse.rewrite(new URL("/_not-found", request.url), { request });
  }

  for (const { name, value, options } of session.cookies) {
    response.cookies.set(name, value, options);
  }
  for (const [key, value] of Object.entries(session.headers)) response.headers.set(key, value);
  return response;
}

export const config = {
  // Every page, but not build assets, images or the cart API (which needs no session).
  matcher: [
    "/((?!_next/|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|json|webmanifest)$).*)",
  ],
};
