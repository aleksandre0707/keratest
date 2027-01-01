import { createHmac, timingSafeEqual } from "node:crypto";

// The chat pass: a signed cookie saying "this browser passed the person check
// and has sent this many messages". With it the visitor is not asked again for
// every message, and without it the paid endpoint cannot be called in a loop.
// A copied old cookie can be replayed until it expires, so the hard stop on
// spending is the daily counter in the database, not this.

export const PASS_COOKIE = "kera-chat";
export const PASS_SECONDS = 2 * 60 * 60;
/** Messages one pass covers before the person check runs again. */
export const PASS_MESSAGES = 30;

export type ChatPass = { exp: number; used: number };

const sign = (payload: string, key: string) =>
  createHmac("sha256", key).update(`chat-pass:${payload}`).digest("base64url");

export function sealPass(pass: ChatPass, key: string): string {
  const payload = `${pass.exp}-${pass.used}`;
  return `${payload}.${sign(payload, key)}`;
}

/** The pass a cookie carries, or null when it is forged, expired or used up. */
export function openPass(value: string | undefined, key: string, now: number): ChatPass | null {
  if (!value || !key) return null;
  const [payload, signature, ...rest] = value.split(".");
  if (!payload || !signature || rest.length > 0) return null;
  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const match = /^(\d{1,12})-(\d{1,4})$/.exec(payload);
  if (!match) return null;
  const pass = { exp: Number(match[1]), used: Number(match[2]) };
  return pass.exp > now && pass.used < PASS_MESSAGES ? pass : null;
}
