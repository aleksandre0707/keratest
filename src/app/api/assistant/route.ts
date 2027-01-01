import { NextResponse, type NextRequest } from "next/server";
import { converse, systemPrompt } from "@/lib/assistant";
import { assistantDailyLimit, assistantMode } from "@/lib/assistant-config";
import { PASS_COOKIE, PASS_SECONDS, openPass, sealPass } from "@/lib/assistant-pass";
import { parseChat, type ChatError, type ChatEvent } from "@/lib/assistant-text";
import { verifyCaptcha } from "@/lib/captcha";
import { getDeliverySettings } from "@/lib/data/catalog";
import { catalogue, fakeTurn, liveTurn, turnError } from "@/lib/data/assistant";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locale";
import { cookieKey } from "@/lib/site-secret";
import { createSiteClient } from "@/lib/supabase/server";

// Room for a couple of look-ups and the answer.
export const maxDuration = 60;

const refuse = (error: ChatError, status: number) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * The shop assistant's chat. The browser sends the conversation as plain
 * text; the answer comes back as lines of JSON while it is written.
 *
 * Every answer costs money, so before the model is called the sender must
 * hold a chat pass (given after the person check) and today's message must
 * fit under the daily limit kept in the database.
 */
export async function POST(request: NextRequest) {
  const mode = assistantMode();
  if (mode === "off") return refuse("off", 404);
  // Other sites' pages may not use the visitor's pass.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return refuse("invalid", 403);

  let body: { lang?: unknown; messages?: unknown; captcha?: unknown };
  try {
    const raw = await request.text();
    if (raw.length > 60_000) return refuse("invalid", 413);
    body = JSON.parse(raw) as typeof body;
  } catch {
    return refuse("invalid", 400);
  }
  const history = parseChat(body?.messages);
  if (!history) return refuse("invalid", 400);
  const locale = isLocale(body.lang) ? body.lang : DEFAULT_LOCALE;

  const now = Math.floor(Date.now() / 1000);
  let pass = openPass(request.cookies.get(PASS_COOKIE)?.value, cookieKey(), now);
  if (!pass) {
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (secret) {
      const result = await verifyCaptcha(typeof body.captcha === "string" ? body.captcha : "", {
        secret,
        ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined,
      });
      if (result !== "ok") return refuse("captcha", 401);
    }
    pass = { exp: now + PASS_SECONDS, used: 0 };
  }

  // The sender holds a pass, so this request may carry the site's header.
  const supabase = await createSiteClient(locale);
  const { data: allowed, error } = await supabase.rpc("assistant_take", {
    p_limit: assistantDailyLimit(),
  });
  if (error) {
    console.error("assistant: the daily counter is unavailable", error.code);
    return refuse("busy", 503);
  }
  if (!allowed) return refuse("limit", 429);

  const turn =
    mode === "live" ? liveTurn(systemPrompt(locale, await getDeliverySettings())) : fakeTurn;
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: ChatEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        await converse({ history, turn, catalogue, emit });
      } catch (failure) {
        emit({ t: "error", v: turnError(failure) });
      }
      controller.close();
    },
  });

  const response = new NextResponse(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
  response.cookies.set(PASS_COOKIE, sealPass({ exp: pass.exp, used: pass.used + 1 }, cookieKey()), {
    httpOnly: true,
    sameSite: "strict",
    secure: request.nextUrl.protocol === "https:",
    path: "/api/assistant",
    maxAge: Math.max(1, pass.exp - now),
  });
  return response;
}
