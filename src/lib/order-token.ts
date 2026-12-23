import { createHmac, timingSafeEqual } from "node:crypto";
import { isOrderNumber, isValidPhone } from "./checkout";

// The value of the guest's order cookie: which order this browser may see,
// signed by the server. Without the signature anyone could write the cookie
// themselves and try phone numbers against an order number, page by page,
// without ever meeting the captcha on the look-up form.

export type OrderAccess = { number: string; phone: string };

const sign = (payload: string, key: string) =>
  createHmac("sha256", key).update(`order-access:${payload}`).digest("base64url");

export function sealOrderAccess(access: OrderAccess, key: string): string {
  const payload = Buffer.from(JSON.stringify([access.number, access.phone])).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

/** The access a cookie grants, or null when it was not issued by this server. */
export function openOrderAccess(value: string | undefined, key: string): OrderAccess | null {
  if (!value || !key) return null;
  const [payload, signature, ...rest] = value.split(".");
  if (!payload || !signature || rest.length > 0) return null;
  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!Array.isArray(data) || data.length !== 2) return null;
    const [number, phone] = data as unknown[];
    if (typeof number !== "string" || typeof phone !== "string") return null;
    return isOrderNumber(number) && isValidPhone(phone) ? { number, phone } : null;
  } catch {
    return null;
  }
}
