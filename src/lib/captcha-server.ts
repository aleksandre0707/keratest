import { headers } from "next/headers";
import { CAPTCHA_FIELD, verifyCaptcha } from "./captcha";
import { dictFor } from "./i18n/dict";
import { DEFAULT_LOCALE, type Locale } from "./i18n/locale";

/** The token a form carried, for handing on to a service that checks it itself. */
export function captchaToken(formData: FormData): string | undefined {
  const token = formData.get(CAPTCHA_FIELD);
  return typeof token === "string" && token ? token : undefined;
}

/**
 * For server actions a guest can call: null when the sender passed the
 * check (or the check is not configured), otherwise the message to show.
 */
export async function humanCheck(
  formData: FormData,
  locale: Locale = DEFAULT_LOCALE,
): Promise<string | null> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return null;
  const forwarded = (await headers()).get("x-forwarded-for");
  const result = await verifyCaptcha(captchaToken(formData) ?? "", {
    secret,
    ip: forwarded?.split(",")[0]?.trim() || undefined,
  });
  if (result === "unavailable") console.error("captcha verification is unavailable");
  return result === "ok" ? null : dictFor(locale).errors.captcha;
}
