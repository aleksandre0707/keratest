// Cloudflare Turnstile: the "are you a person" check on the forms a guest can
// send. Off until both keys are configured, so local work needs no account.

export const CAPTCHA_FIELD = "cf-turnstile-response";
export const CAPTCHA_ORIGIN = "https://challenges.cloudflare.com";
const VERIFY_URL = `${CAPTCHA_ORIGIN}/turnstile/v0/siteverify`;

export const CAPTCHA_MESSAGE =
  "ვერ დავადასტურეთ, რომ რობოტი არ ხართ. განაახლეთ გვერდი და სცადეთ თავიდან, ან დაგვირეკეთ.";

export function captchaSiteKey(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
}

export type CaptchaResult = "ok" | "missing" | "rejected" | "unavailable";

/**
 * Asks Cloudflare whether the token from the form is genuine. A token works
 * once and for a few minutes. If Cloudflare cannot be reached the answer is
 * "unavailable" and the request is refused: a check that fails open is no check.
 */
export async function verifyCaptcha(
  token: string,
  options: { secret: string; ip?: string; fetcher?: typeof fetch },
): Promise<CaptchaResult> {
  if (!token || token.length > 2048) return "missing";
  const body = new URLSearchParams({ secret: options.secret, response: token });
  if (options.ip) body.set("remoteip", options.ip);
  try {
    const response = await (options.fetcher ?? fetch)(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return "unavailable";
    const data: unknown = await response.json();
    return (data as { success?: unknown } | null)?.success === true ? "ok" : "rejected";
  } catch {
    return "unavailable";
  }
}
