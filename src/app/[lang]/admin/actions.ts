"use server";

import { refresh } from "next/cache";
import { webcrypto } from "node:crypto";
import { customerWhatsappUrl, isOrderStatus } from "@/lib/admin-orders";
import {
  addDays,
  DEFAULT_OFFER_DAYS,
  isOfferId,
  offerId,
  offerMessage,
  readOfferFields,
  readRequestReply,
  tbilisiToday,
  validateOffer,
  type OfferErrors,
  type OfferFields,
} from "@/lib/admin-requests";
import { changeOrderStatus } from "@/lib/data/admin-orders";
import { siteOrigin } from "@/lib/data/admin-requests";
import { sendMail } from "@/lib/mailer";
import { mailLocale, orderStatusEmail } from "@/lib/order-email";
import { SITE_URL } from "@/lib/store";
import { getAdmin } from "@/lib/supabase/admin";

// Every action re-checks the admin here, and the database checks again:
// row level security refuses these writes for anyone who is not an admin.

const SIGNED_OUT = "სესია დასრულდა. შედით თავიდან.";

/** What became of the e-mail to the customer: "none" when the order has no address. */
export type StatusMail = "sent" | "failed" | "off" | "none";
export type StatusState = { saved?: string; mail?: StatusMail; error?: string };

/** Changes an order's status and tells the customer by e-mail. */
export async function setOrderStatus(
  _previous: StatusState,
  formData: FormData,
): Promise<StatusState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const id = Number(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  if (!Number.isSafeInteger(id) || id <= 0 || !isOrderStatus(status)) {
    return { error: "არასწორი მონაცემები." };
  }

  let result;
  try {
    result = await changeOrderStatus(id, status);
  } catch (error) {
    console.error("order status update failed:", error instanceof Error ? error.message : error);
  }
  if (!result) return { error: "სტატუსი ვერ შეიცვალა. სცადეთ თავიდან." };

  const { order, changed } = result;
  if (!changed) return { saved: order.status };
  // The status is stored whatever happens to the e-mail; the admin is told which it was.
  const mail = order.email
    ? await sendMail(order.email, orderStatusEmail(order, SITE_URL, mailLocale(order.lang)))
    : "none";
  return { saved: order.status, mail };
}

export type ReplyState = { saved?: boolean; error?: string };

/** Saves a request's status and the shop's answer (shown in the customer's account). */
export async function saveRequestReply(
  _previous: ReplyState,
  formData: FormData,
): Promise<ReplyState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const reply = readRequestReply((field) => formData.get(field));
  if ("error" in reply) return { error: reply.error };

  const { data, error } = await admin.supabase
    .from("requests")
    .update({ status: reply.status, admin_note: reply.adminNote })
    .eq("id", reply.id)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("request reply failed:", error.code, error.message);
    return { error: "ვერ შეინახა. სცადეთ თავიდან." };
  }
  refresh();
  return { saved: true };
}

export type OfferState = {
  fields?: OfferFields;
  errors?: OfferErrors;
  error?: string;
  created?: { id: string; url: string; whatsapp: string | null };
};

/** Creates a single-use offer link. */
export async function createOffer(_previous: OfferState, formData: FormData): Promise<OfferState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const fields = readOfferFields((field) => formData.get(field));
  const today = tbilisiToday();
  const result = validateOffer(fields, today);
  if ("errors" in result) return { fields, errors: result.errors };

  // The id is short so it can be read out over the phone; on the rare clash, draw again.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const id = offerId(today, webcrypto.getRandomValues(new Uint8Array(4)));
    const { data, error } = await admin.supabase
      .from("offers")
      .insert({ id, ...result.row })
      .select("id, token")
      .maybeSingle();
    if (error?.code === "23505") continue;
    if (error || !data) {
      if (error) console.error("offer insert failed:", error.code, error.message);
      break;
    }

    const url = `${await siteOrigin()}/offer/${data.token}`;
    const message = offerMessage(
      {
        customerName: result.row.customer_name,
        name: result.row.name,
        note: result.row.note,
        price: result.row.price,
        qty: result.row.qty,
        expiresAt: result.row.expires_at,
      },
      url,
    );
    refresh();
    return { created: { id: data.id, url, whatsapp: customerWhatsappUrl(fields.phone, message) } };
  }
  return { fields, error: "შეთავაზება ვერ შეიქმნა. სცადეთ თავიდან." };
}

/** Cancels an active offer, or gives a cancelled or expired one another week. Used offers stay used. */
export async function changeOffer(formData: FormData): Promise<void> {
  const admin = await getAdmin();
  if (!admin) return;

  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "");
  if (!isOfferId(id)) return;

  const query =
    intent === "cancel"
      ? admin.supabase.from("offers").update({ status: "cancelled" }).eq("status", "active")
      : intent === "reactivate"
        ? admin.supabase
            .from("offers")
            .update({ status: "active", expires_at: addDays(tbilisiToday(), DEFAULT_OFFER_DAYS) })
            .neq("status", "used")
        : null;
  if (!query) return;

  const { error } = await query.eq("id", id);
  if (error) console.error("offer update failed:", error.code, error.message);
  refresh();
}
