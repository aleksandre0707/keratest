import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { NOTICE_COOKIE, type NoticeKey, safeNext } from "@/lib/auth";
import { DEFAULT_LOCALE, isLocale, localePath } from "@/lib/i18n/locale";
import { createClient } from "@/lib/supabase/server";

const TYPES: readonly EmailOtpType[] = ["recovery", "email", "signup", "email_change"];

/**
 * Landing point of the links in e-mails. Our own templates (supabase/templates)
 * carry a one-time token hash, exchanged here on the server, so the link works
 * in whichever browser opens it. Supabase's default templates (a project
 * without its own SMTP cannot change them) come back with `?code=` instead,
 * which only the browser that asked for the e-mail can exchange.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  // The language the e-mail was asked for in; without it the visitor's
  // remembered choice decides (src/proxy.ts).
  const lang = params.get("lang");
  const locale = isLocale(lang) ? lang : DEFAULT_LOCALE;
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const here = (path: string) => to(localePath(locale, path));
  const after = () => {
    const next = params.get("next");
    return next ? to(safeNext(next)) : here("/account");
  };

  const code = params.get("code");
  if (code) {
    const recovery = params.get("flow") === "recovery";
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (recovery) return here(error ? "/forgot?link=expired" : "/reset");
    // Shown once on the next page (src/components/notice.tsx).
    const notice: NoticeKey = error ? "link-expired" : "confirmed";
    const response = error ? here("/login") : after();
    response.cookies.set(NOTICE_COOKIE, notice, { path: "/", maxAge: 60, sameSite: "lax" });
    return response;
  }

  if (!tokenHash || !type || !TYPES.includes(type)) return here("/forgot?link=expired");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return here(type === "recovery" ? "/forgot?link=expired" : "/login");

  return type === "recovery" ? here("/reset") : after();
}
