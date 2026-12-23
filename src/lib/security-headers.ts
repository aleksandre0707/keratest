// HTTP security headers for every response. Used by next.config.ts, so this
// file must not import anything that needs the app's path aliases.

type Options = {
  /** `next dev`: the dev tools need eval and a websocket. */
  dev: boolean;
  /** The site's public address; https turns on HSTS and upgrade-insecure-requests. */
  siteUrl: string;
  /** Where product photos uploaded by the admin are served from. */
  supabaseUrl: string;
  /** The captcha is on: its script and frame come from Cloudflare. */
  captcha?: boolean;
  /** Where the browser posts error reports ("" when monitoring is off). */
  monitoring?: string;
};

const origin = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
};

/**
 * Pages are prerendered, so scripts cannot carry a per-request nonce; inline
 * scripts are allowed, but nothing may be loaded from another site, framed,
 * or posted elsewhere.
 */
const CAPTCHA = "https://challenges.cloudflare.com";

export function contentSecurityPolicy({
  dev,
  siteUrl,
  supabaseUrl,
  captcha,
  monitoring,
}: Options): string {
  const https = siteUrl.startsWith("https://");
  const storage = origin(supabaseUrl);
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}${captcha ? ` ${CAPTCHA}` : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // Product photos may still be linked from the supplier's site (any https host).
    `img-src 'self' data: blob: https:${storage && !storage.startsWith("https://") ? ` ${storage}` : ""}`,
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}${monitoring ? ` ${monitoring}` : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    `frame-src ${captcha ? CAPTCHA : "'none'"}`,
    "manifest-src 'self'",
  ];
  if (https) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export function securityHeaders(options: Options): { key: string; value: string }[] {
  const headers = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    // Other sites learn only that a visitor came from the shop, never the page
    // (offer links and order numbers are in the address).
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (options.siteUrl.startsWith("https://")) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
  }
  return headers;
}
