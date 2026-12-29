"use server";

import { refresh, updateTag } from "next/cache";
import { randomUUID } from "node:crypto";
import { isImageUrl } from "@/lib/admin-products";
import {
  readSlideFields,
  validateSlide,
  type SlideErrors,
  type SlideFields,
} from "@/lib/admin-slides";
import {
  MAX_UPLOAD_BYTES,
  PRODUCT_IMAGES_BUCKET,
  productImageBase,
  sniffImage,
} from "@/lib/images";
import { getAdmin } from "@/lib/supabase/admin";

// The admin is re-checked here, and row level security refuses these writes
// for anyone else.

const SIGNED_OUT = "სესია დასრულდა. შედით თავიდან.";
const ownBucket = () => productImageBase(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");

export type SlideFormState = {
  fields?: SlideFields;
  errors?: SlideErrors;
  error?: string;
  created?: string;
};

export async function createSlide(
  _previous: SlideFormState,
  formData: FormData,
): Promise<SlideFormState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const fields = readSlideFields((field) => formData.get(field));
  const bucket = ownBucket();
  const result = validateSlide(fields, (url) => isImageUrl(url, bucket));
  if ("errors" in result) return { fields, errors: result.errors };

  const { error } = await admin.supabase.from("slides").insert(result.row);
  if (error) {
    console.error("slide insert failed:", error.code, error.message);
    return { fields, error: "სლაიდი ვერ შეინახა. სცადეთ თავიდან." };
  }
  updateTag("slides");
  refresh();
  return { created: result.row.title };
}

/** Shows or hides a slide, or deletes it. */
export async function changeSlide(formData: FormData): Promise<void> {
  const admin = await getAdmin();
  if (!admin) return;

  const id = Number(formData.get("id"));
  const intent = String(formData.get("intent") ?? "");
  if (!Number.isSafeInteger(id) || id <= 0) return;

  const table = admin.supabase.from("slides");
  const query =
    intent === "on" || intent === "off"
      ? table.update({ active: intent === "on" }).eq("id", id)
      : intent === "delete"
        ? table.delete().eq("id", id)
        : null;
  if (!query) return;

  const { error } = await query;
  if (error) console.error("slide change failed:", error.code, error.message);
  updateTag("slides");
  refresh();
}

export type SlideUpload = { url: string } | { error: string };

/** Stores a slide picture in the shop's bucket; the format is read from the bytes. */
export async function uploadSlideImage(formData: FormData): Promise<SlideUpload> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "ფაილი ვერ მივიღეთ." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "ფაილი ძალიან დიდია (მაქს. 4 მბ)." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { error: "ეს სურათი არ არის. მიიღება JPG, PNG, WebP და AVIF." };

  // Its own folder: the unused-photo clean-up only looks at product photos.
  const path = `slides/${randomUUID()}.${type.ext}`;
  const { error } = await admin.supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, bytes, { contentType: type.mime, cacheControl: "31536000", upsert: false });
  if (error) {
    console.error("slide image upload failed:", error.message);
    return { error: "სურათი ვერ აიტვირთა. სცადეთ თავიდან." };
  }
  return { url: `${ownBucket()}/${path}` };
}
