import { randomBytes } from "node:crypto";

// One server-only secret with two jobs: it is sent to the database to show
// that a guest request came through this site (see the site_gate migration),
// and it signs the guest's order cookie. Never NEXT_PUBLIC_, never in the repo.

let fallback: string | null = null;

/** The configured secret, or "" when there is none. */
export function siteGateSecret(): string {
  return process.env.SITE_GATE_SECRET ?? "";
}

/**
 * Key for signing cookies. Without a configured secret a random one is used,
 * so cookies still cannot be forged; they just stop working at a restart.
 */
export function cookieKey(): string {
  const secret = siteGateSecret();
  if (secret) return secret;
  if (!fallback) {
    fallback = randomBytes(32).toString("base64url");
    console.warn("SITE_GATE_SECRET is not set: guest order cookies will not survive a restart.");
  }
  return fallback;
}
