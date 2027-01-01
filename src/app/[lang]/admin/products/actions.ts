"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  readProductFields,
  readQuickEdit,
  validateProduct,
  type ProductErrors,
  type ProductFields,
} from "@/lib/admin-products";
import {
  MAX_UPLOAD_BYTES,
  PRODUCT_IMAGES_BUCKET,
  productImageBase,
  sniffImage,
} from "@/lib/images";
import { getAdmin } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

// Every action re-checks the admin, and the database checks again: row level
// security refuses product, cost and supplier price writes from anyone else.

const SIGNED_OUT = "სესია დასრულდა. შედით თავიდან.";

type Client = SupabaseClient<Database>;

/** Storefront pages cache the catalogue; show the change at once. */
function refreshStorefront(id: number) {
  updateTag("products");
  updateTag(`product-${id}`);
}

/** An empty value removes the figure; cost and supplier price each live in an admin-only table. */
async function saveCost(supabase: Client, id: number, cost: number | null) {
  const { error } =
    cost === null
      ? await supabase.from("product_costs").delete().eq("product_id", id)
      : await supabase
          .from("product_costs")
          .upsert({ product_id: id, cost, updated_at: new Date().toISOString() });
  return error;
}

async function saveSupplierPrice(supabase: Client, id: number, price: number | null) {
  const { error } =
    price === null
      ? await supabase.from("product_supplier_prices").delete().eq("product_id", id)
      : await supabase
          .from("product_supplier_prices")
          .upsert({ product_id: id, supplier_price: price, updated_at: new Date().toISOString() });
  return error;
}

/** The page the price follows. Changing it forgets what the old page said. */
async function saveSource(supabase: Client, id: number, url: string) {
  if (!url) return (await supabase.from("product_sources").delete().eq("product_id", id)).error;
  const { data, error } = await supabase
    .from("product_sources")
    .select("url")
    .eq("product_id", id)
    .maybeSingle();
  if (error) return error;
  if (data?.url === url) return null;
  return (
    await supabase
      .from("product_sources")
      .upsert({ product_id: id, url, pending_price: null, fails: 0, last_error: "" })
  ).error;
}

const likeExact = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

export type ProductState = {
  fields?: ProductFields;
  errors?: ProductErrors;
  error?: string;
  saved?: boolean;
};

/** Creates a product, or saves the one whose id the form carries. */
export async function saveProduct(
  _previous: ProductState,
  formData: FormData,
): Promise<ProductState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };
  const { supabase } = admin;

  const rawId = String(formData.get("id") ?? "");
  const id = rawId ? Number(rawId) : null;
  if (id !== null && (!Number.isSafeInteger(id) || id <= 0))
    return { error: "არასწორი მონაცემები." };

  const fields = readProductFields((field) => formData.get(field));
  const result = validateProduct(
    fields,
    productImageBase(process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""),
  );
  if ("errors" in result) return { fields, errors: result.errors };

  // Imports match products by brand and model, so the pair has to stay unique.
  const { data: twins, error: twinError } = await supabase
    .from("products")
    .select("id")
    .ilike("brand", likeExact(result.row.brand))
    .ilike("model", likeExact(result.row.model))
    .limit(2);
  if (twinError) {
    console.error("product duplicate check failed:", twinError.code, twinError.message);
    return { fields, error: "ვერ შეინახა. სცადეთ თავიდან." };
  }
  const twin = twins.find((row) => row.id !== id);
  if (twin) {
    return { fields, errors: { model: `ეს ბრენდი და მოდელი უკვე არის (პროდუქტი №${twin.id}).` } };
  }

  const query =
    id === null
      ? supabase.from("products").insert(result.row)
      : supabase.from("products").update(result.row).eq("id", id);
  const { data, error } = await query.select("id").maybeSingle();
  if (error || !data) {
    if (error) console.error("product save failed:", error.code, error.message);
    return { fields, error: "პროდუქტი ვერ შეინახა. სცადეთ თავიდან." };
  }

  const costError = await saveCost(supabase, data.id, result.cost);
  const supplierError =
    (await saveSupplierPrice(supabase, data.id, result.supplierPrice)) ??
    (await saveSource(supabase, data.id, result.sourceUrl));
  refreshStorefront(data.id);
  if (costError || supplierError) {
    console.error("product cost save failed:", costError?.message, supplierError?.message);
    if (id === null) redirect(`/admin/products/${data.id}?saved=partial`);
    return {
      fields,
      error:
        "პროდუქტი შეინახა, მაგრამ თვითღირებულება, მომწოდებლის ფასი ან წყაროს ბმული — ვერა. სცადეთ თავიდან.",
    };
  }

  if (id === null) redirect(`/admin/products/${data.id}?saved=new`);
  return { saved: true };
}

export type QuickState = { saved?: boolean; error?: string };

/** Price, cost, stock and visibility straight from the list. */
export async function quickSaveProduct(
  _previous: QuickState,
  formData: FormData,
): Promise<QuickState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const edit = readQuickEdit((field) => formData.get(field));
  if ("error" in edit) return { error: edit.error };

  // A sale price must stay above the new price; when it no longer does, the sale is over.
  const { data: current, error: readError } = await admin.supabase
    .from("products")
    .select("old_price")
    .eq("id", edit.id)
    .maybeSingle();
  if (readError || !current) return { error: "ვერ შეინახა. სცადეთ თავიდან." };
  const oldPrice =
    current.old_price !== null && Number(current.old_price) > edit.price ? current.old_price : null;

  const { data, error } = await admin.supabase
    .from("products")
    .update({
      price: edit.price,
      old_price: oldPrice,
      stock_status: edit.stock_status,
      active: edit.active,
    })
    .eq("id", edit.id)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("product quick save failed:", error.code, error.message);
    return { error: "ვერ შეინახა. სცადეთ თავიდან." };
  }

  const costError = await saveCost(admin.supabase, edit.id, edit.cost);
  refreshStorefront(edit.id);
  if (costError) {
    console.error("product cost save failed:", costError.message);
    return { error: "ფასი შეინახა, თვითღირებულება — ვერა." };
  }
  return { saved: true };
}

export type UploadResult = { url: string } | { error: string };

/**
 * Stores one product photo and returns its public address. The file is
 * checked here by its actual bytes, and the bucket itself refuses uploads
 * from anyone who is not an admin.
 */
export async function uploadProductImage(formData: FormData): Promise<UploadResult> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "ფაილი ვერ მივიღეთ." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "ფაილი ძალიან დიდია (მაქს. 4 მბ)." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { error: "ეს სურათი არ არის. მიიღება JPG, PNG, WebP და AVIF." };

  // A random name: nothing from the uploaded file's own name reaches the address.
  const path = `products/${randomUUID()}.${type.ext}`;
  const { error } = await admin.supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, bytes, { contentType: type.mime, cacheControl: "31536000", upsert: false });
  if (error) {
    console.error("product image upload failed:", error.message);
    return { error: "სურათი ვერ აიტვირთა. სცადეთ თავიდან." };
  }
  return { url: `${productImageBase(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")}/${path}` };
}
