import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_2FA_PATH, admin2faPath, adminNext, loginPath, safeNext } from "@/lib/auth";
import { isCategoryId } from "@/lib/catalog";
import {
  DEFAULT_LOCALE,
  GONE_SEGMENT,
  LANG_COOKIE,
  MISSING_SEGMENT,
  type Locale,
  isKnownRoute,
  isLocale,
  isPlainRoute,
  isUnlocalized,
  localePath,
  localizeHref,
  splitLocale,
} from "@/lib/i18n/locale";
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

const MISSING_TTL = 5 * 60_000;
const missingPages = new Map<Locale, { html: string; until: number }>();

/**
 * The 404 page of a language as HTML. It is an ordinary prerendered page, so
 * it is read once from this same site and remembered; null if that fails.
 */
async function missingPage(locale: Locale, request: NextRequest): Promise<string | null> {
  const cached = missingPages.get(locale);
  if (cached && cached.until > Date.now()) return cached.html;
  try {
    const url = new URL(localePath(locale, `/${MISSING_SEGMENT}`), request.url);
    // No cookies: the page is the same for everyone.
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (!response.ok) return null;
    const html = await response.text();
    missingPages.set(locale, { html, until: Date.now() + MISSING_TTL });
    return html;
  } catch {
    return null;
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
  const { search } = request.nextUrl;
  // The language comes from the address; everything below works on the path without it.
  const { locale, path: pathname, prefixed } = splitLocale(request.nextUrl.pathname);
  const [, section, param = ""] = pathname.split("/");
  const session = await refreshSession(request);
  if (!prefixed && isPlainRoute(pathname)) {
    const plain = NextResponse.next({ request });
    for (const { name, value, options } of session.cookies) plain.cookies.set(name, value, options);
    for (const [key, value] of Object.entries(session.headers)) plain.headers.set(key, value);
    return plain;
  }
  const remembered = request.cookies.get(LANG_COOKIE)?.value;
  const to = (path: string) => new URL(localizeHref(locale, path), request.url);

  // An admin without the second factor sees one page of the panel: the code page.
  const onCodePage = pathname === ADMIN_2FA_PATH;
  let response: NextResponse | null = null;
  if (prefixed && (locale === DEFAULT_LOCALE || isUnlocalized(pathname))) {
    // One address per page: Georgian has no prefix, and the panel has no English copy.
    response = NextResponse.redirect(new URL(pathname + search, request.url), 308);
  } else if (
    !prefixed &&
    request.method === "GET" &&
    !isUnlocalized(pathname) &&
    isKnownRoute(pathname) &&
    isLocale(remembered) &&
    remembered !== DEFAULT_LOCALE
  ) {
    // The visitor chose another language with the switch: a plain address opens in it.
    response = NextResponse.redirect(
      new URL(localePath(remembered, pathname) + search, request.url),
    );
  } else if (section === "admin" && session.signedIn && (await session.isAdmin())) {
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
    response = NextResponse.redirect(to(loginPath(pathname + search)));
  } else if (GUEST_ONLY.has(section) && session.signedIn) {
    const next = safeNext(request.nextUrl.searchParams.get("next"));
    response = NextResponse.redirect(to(next));
  } else {
    let found = isKnownRoute(pathname);
    if (!found) {
      // Nothing lives at this address.
    } else if (section === "admin") {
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
    // Pages live under a [lang] segment, which the address does not show.
    const internal = (path: string) =>
      new URL(`/${locale}${path === "/" ? "" : path}${search}`, request.url);
    if (found) {
      response = NextResponse.rewrite(internal(pathname), { request });
    } else {
      // A real 404 status with the whole page in the visitor's language.
      const html = await missingPage(locale, request);
      response =
        html === null
          ? NextResponse.rewrite(internal(`/${GONE_SEGMENT}`), { request })
          : new NextResponse(html, {
              status: 404,
              headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
            });
    }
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
