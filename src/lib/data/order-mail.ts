import { after } from "next/server";
import type { OrderAccess } from "@/lib/order-cookie";
import { mailConfig, sendMail } from "@/lib/mailer";
import { orderPlacedEmail } from "@/lib/order-email";
import type { Locale } from "@/lib/i18n/locale";
import { SITE_URL } from "@/lib/store";
import { findOrder } from "./orders";

/**
 * E-mails the customer what they just ordered. Call it after the order is
 * stored: the content is read back from the database, never from the form,
 * and it is sent once the response is on its way, so a slow mail server
 * cannot hold the customer up or fail the order.
 */
export async function mailOrderPlaced(
  access: OrderAccess,
  email: string,
  locale: Locale,
): Promise<void> {
  if (!email || !mailConfig()) return;
  try {
    const order = await findOrder(access);
    if (!order) return;
    const message = orderPlacedEmail(order, SITE_URL, locale);
    after(() => sendMail(email, message).then(() => undefined));
  } catch (error) {
    console.error("order e-mail was not prepared:", error instanceof Error ? error.message : error);
  }
}
