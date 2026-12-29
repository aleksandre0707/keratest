import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { NOTICE_COOKIE, type NoticeKey, safeNext } from "@/lib/auth";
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
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));

  const code = params.get("code");
  if (code) {
    const recovery = params.get("flow") === "recovery";
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (recovery) return to(error ? "/forgot?link=expired" : "/reset");
    // Shown once on the next page (src/components/notice.tsx).
    const notice: NoticeKey = error ? "link-expired" : "confirmed";
    const response = to(error ? "/login" : safeNext(params.get("next")));
    response.cookies.set(NOTICE_COOKIE, notice, { path: "/", maxAge: 60, sameSite: "lax" });
    return response;
  }

  if (!tokenHash || !type || !TYPES.includes(type)) return to("/forgot?link=expired");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return to(type === "recovery" ? "/forgot?link=expired" : "/login");

  return to(type === "recovery" ? "/reset" : safeNext(params.get("next")));
}
