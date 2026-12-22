import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const TYPES: readonly EmailOtpType[] = ["recovery", "email", "signup", "email_change"];

/**
 * Landing point of the links in our e-mails (see supabase/templates). The
 * one-time token is exchanged for a session here, on the server, so the link
 * works in whichever browser opens it.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));

  if (!tokenHash || !type || !TYPES.includes(type)) return to("/forgot?link=expired");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return to(type === "recovery" ? "/forgot?link=expired" : "/login");

  return to(type === "recovery" ? "/reset" : safeNext(params.get("next")));
}
