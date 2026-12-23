import { cookies } from "next/headers";
import { openOrderAccess, sealOrderAccess, type OrderAccess } from "./order-token";
import { cookieKey } from "./site-secret";

// Guests have no account, so the order page needs something to prove the
// visitor may see an order. The database only shows an order to whoever knows
// both its number and the phone it was placed with (track_order). This cookie
// remembers that pair for the browser that placed or looked up the order.
// It is httpOnly and signed: only a cookie this server issued is accepted.

const COOKIE = "kera-order";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export type { OrderAccess };

export async function rememberOrder(access: OrderAccess): Promise<void> {
  (await cookies()).set(COOKIE, sealOrderAccess(access, cookieKey()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE_SECONDS,
    path: "/",
  });
}

export async function readOrderAccess(): Promise<OrderAccess | null> {
  return openOrderAccess((await cookies()).get(COOKIE)?.value, cookieKey());
}
