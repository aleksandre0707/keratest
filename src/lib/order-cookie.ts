import { cookies } from "next/headers";
import { isOrderNumber, isValidPhone } from "./checkout";

// Guests have no account, so the order page needs something to prove the
// visitor may see an order. The database only shows an order to whoever knows
// both its number and the phone it was placed with (track_order). This cookie
// remembers that pair for the browser that placed or looked up the order.
// It is httpOnly and holds nothing the visitor did not type themselves.

const COOKIE = "kera-order";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export type OrderAccess = { number: string; phone: string };

export async function rememberOrder(access: OrderAccess): Promise<void> {
  (await cookies()).set(COOKIE, JSON.stringify(access), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE_SECONDS,
    path: "/",
  });
}

export async function readOrderAccess(): Promise<OrderAccess | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const { number, phone } = data as Record<string, unknown>;
    if (typeof number !== "string" || typeof phone !== "string") return null;
    return isOrderNumber(number) && isValidPhone(phone) ? { number, phone } : null;
  } catch {
    return null;
  }
}
