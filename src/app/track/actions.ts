"use server";

import { redirect } from "next/navigation";
import { humanCheck } from "@/lib/captcha-server";
import { isOrderNumber, isValidPhone, normalizeOrderNumber } from "@/lib/checkout";
import { findOrder } from "@/lib/data/orders";
import { rememberOrder } from "@/lib/order-cookie";

export type TrackState = { error?: string; number?: string; phone?: string };

/** Guest order lookup: number + phone. On a match the order page opens. */
export async function trackOrder(_previous: TrackState, formData: FormData): Promise<TrackState> {
  const typedNumber = String(formData.get("number") ?? "").slice(0, 30);
  const phone = String(formData.get("phone") ?? "")
    .trim()
    .slice(0, 30);
  const number = normalizeOrderNumber(typedNumber);
  const values = { number: typedNumber, phone };

  if (!isOrderNumber(number)) {
    return { ...values, error: "ჩაწერეთ შეკვეთის ნომერი — მაგ.: K-1001" };
  }
  if (!isValidPhone(phone)) {
    return { ...values, error: "ჩაწერეთ ტელეფონი, რომლითაც შეკვეთა გააფორმეთ." };
  }

  const notHuman = await humanCheck(formData);
  if (notHuman) return { ...values, error: notHuman };

  let found;
  try {
    found = await findOrder({ number, phone });
  } catch (error) {
    console.error(error);
    return { ...values, error: "შემოწმება ვერ მოხერხდა. სცადეთ თავიდან." };
  }
  // One answer for "no such order" and "wrong phone", so numbers cannot be probed.
  if (!found) {
    return { ...values, error: "ამ ნომრით და ტელეფონით შეკვეთა ვერ მოიძებნა." };
  }

  await rememberOrder({ number, phone });
  redirect(`/order/${number}`);
}
