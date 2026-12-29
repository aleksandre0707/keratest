"use server";

import { redirect } from "next/navigation";
import { humanCheck } from "@/lib/captcha-server";
import { isOrderNumber, isValidPhone, normalizeOrderNumber } from "@/lib/checkout";
import { findOrder } from "@/lib/data/orders";
import { actionText } from "@/lib/i18n/action";
import { rememberOrder } from "@/lib/order-cookie";

export type TrackState = { error?: string; number?: string; phone?: string };

/** Guest order lookup: number + phone. On a match the order page opens. */
export async function trackOrder(_previous: TrackState, formData: FormData): Promise<TrackState> {
  const { locale, t, to } = actionText(formData.get("lang"));
  const typedNumber = String(formData.get("number") ?? "").slice(0, 30);
  const phone = String(formData.get("phone") ?? "")
    .trim()
    .slice(0, 30);
  const number = normalizeOrderNumber(typedNumber);
  const values = { number: typedNumber, phone };

  if (!isOrderNumber(number)) {
    return { ...values, error: t.errors.trackNumber };
  }
  if (!isValidPhone(phone)) {
    return { ...values, error: t.errors.trackPhone };
  }

  const notHuman = await humanCheck(formData, locale);
  if (notHuman) return { ...values, error: notHuman };

  let found;
  try {
    found = await findOrder({ number, phone });
  } catch (error) {
    console.error(error);
    return { ...values, error: t.errors.trackFailed };
  }
  // One answer for "no such order" and "wrong phone", so numbers cannot be probed.
  if (!found) {
    return { ...values, error: t.errors.trackNotFound };
  }

  await rememberOrder({ number, phone });
  redirect(to(`/order/${number}`));
}
