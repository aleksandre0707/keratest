"use server";

import { refresh, updateTag } from "next/cache";
import { randomUUID } from "node:crypto";
import { isImageUrl } from "@/lib/admin-products";
import {
  readSlideFields,
  slideUploadPath,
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
  /** Set after an existing slide was changed. */
  saved?: boolean;
};

/** Adds a slide, or changes the one named by the form's hidden id. */
export async function saveSlide(
  _previous: SlideFormState,
  formData: FormData,
): Promise<SlideFormState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const fields = readSlideFields((field) => formData.get(field));
  const bucket = ownBucket();
  const result = validateSlide(fields, (url) => isImageUrl(url, bucket));
  if ("errors" in result) return { fields, errors: result.errors };

  const rawId = formData.get("id");
  if (typeof rawId === "string" && rawId !== "") {
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id <= 0) return { fields, error: "სლაიდი ვერ მოიძებნა." };
    const { data, error } = await admin.supabase
      .from("slides")
      .update(result.row)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("slide update failed:", error.code, error.message);
      return { fields, error: "სლაიდი ვერ შეინახა. სცადეთ თავიდან." };
    }
    updateTag("slides");
    refresh();
    return { fields, saved: true };
  }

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
  if (intent === "on" || intent === "off") {
    const { error } = await table.update({ active: intent === "on" }).eq("id", id);
    if (error) console.error("slide change failed:", error.code, error.message);
  } else if (intent === "delete") {
    const { data, error } = await table.delete().eq("id", id).select("image_url").maybeSingle();
    if (error) console.error("slide delete failed:", error.code, error.message);
    // An uploaded picture goes with its slide, unless another slide shows it too.
    const path = data ? slideUploadPath(data.image_url, ownBucket()) : null;
    if (data && path) {
      const { count, error: usedError } = await admin.supabase
        .from("slides")
        .select("id", { count: "exact", head: true })
        .eq("image_url", data.image_url);
      if (!usedError && count === 0) {
        const { error: removeError } = await admin.supabase.storage
          .from(PRODUCT_IMAGES_BUCKET)
          .remove([path]);
        if (removeError) console.error("slide image removal failed:", removeError.message);
      }
    }
  } else {
    return;
  }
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
