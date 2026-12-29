"use server";

import { updateTag } from "next/cache";
import {
  planImport,
  productKey,
  readMarkup,
  type ImportIssue,
  type ImportPlan,
} from "@/lib/admin-import";
import { productImageBase } from "@/lib/images";
import { getAdmin } from "@/lib/supabase/admin";

// Prices are changed by the database itself (apply_markup, admin_import_products);
// both refuse anyone who is not an admin, whatever this code does.

const SIGNED_OUT = "სესია დასრულდა. შედით თავიდან.";
const SHOWN_ISSUES = 50;

export type MarkupState = { changed?: number; error?: string };

/** Recalculates shop prices from supplier prices. */
export async function applyMarkup(
  _previous: MarkupState,
  formData: FormData,
): Promise<MarkupState> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const markup = readMarkup((field) => formData.get(field));
  if ("error" in markup) return { error: markup.error };
  if (formData.get("confirm") !== "on") {
    return { error: "დაადასტურეთ, რომ ფასები უნდა შეიცვალოს." };
  }

  const { data, error } = await admin.supabase.rpc("apply_markup", {
    p_category: markup.category,
    p_percent: markup.percent,
    p_fixed: markup.fixed,
    p_round9: markup.round9,
  });
  if (error) {
    console.error("apply_markup failed:", error.code, error.message);
    return { error: "ფასები ვერ განახლდა. სცადეთ თავიდან." };
  }
  updateTag("products");
  return { changed: Number(data) };
}

export type ImportPreview = {
  add: number;
  update: number;
  issues: ImportIssue[];
  issueCount: number;
  error?: string;
};

type Planned =
  | { error: string }
  | { admin: NonNullable<Awaited<ReturnType<typeof getAdmin>>>; plan: ImportPlan };

async function plan(text: string): Promise<Planned> {
  const admin = await getAdmin();
  if (!admin) return { error: SIGNED_OUT };

  const { data, error } = await admin.supabase.from("products").select("brand, model").limit(10000);
  if (error) {
    console.error("import: reading products failed:", error.code, error.message);
    return { error: "კატალოგი ვერ წავიკითხეთ. სცადეთ თავიდან." };
  }
  const existing = new Set(data.map((product) => productKey(product.brand, product.model)));
  const ownBucket = productImageBase(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  return { admin, plan: planImport(text, existing, ownBucket) };
}

/** Reads the file and says what an import would do. Changes nothing. */
export async function previewImport(text: string): Promise<ImportPreview> {
  const empty = { add: 0, update: 0, issues: [], issueCount: 0 };
  if (typeof text !== "string") return { ...empty, error: "ფაილი ვერ წავიკითხეთ." };
  const result = await plan(text);
  if ("error" in result) return { ...empty, error: result.error };
  return {
    add: result.plan.add,
    update: result.plan.update,
    issues: result.plan.issues.slice(0, SHOWN_ISSUES),
    issueCount: result.plan.issues.length,
    error: result.plan.error,
  };
}

export type ImportResult = { added: number; updated: number; skipped: number } | { error: string };

/** Imports the usable rows of the file, all in one transaction. The file is read again here. */
export async function runImport(text: string): Promise<ImportResult> {
  if (typeof text !== "string") return { error: "ფაილი ვერ წავიკითხეთ." };
  const result = await plan(text);
  if ("error" in result) return { error: result.error };
  if (result.plan.error) return { error: result.plan.error };
  if (result.plan.rows.length === 0) return { error: "ფაილში გამოსადეგი ხაზი არ არის." };

  const { data, error } = await result.admin.supabase.rpc("admin_import_products", {
    p_rows: result.plan.rows,
  });
  if (error) {
    console.error("admin_import_products failed:", error.code, error.message);
    return { error: "იმპორტი ვერ შესრულდა — არაფერი შეცვლილა. შეამოწმეთ ფაილი და სცადეთ თავიდან." };
  }
  updateTag("products");
  const counts = data as { added?: number; updated?: number } | null;
  return {
    added: counts?.added ?? 0,
    updated: counts?.updated ?? 0,
    skipped: result.plan.issues.length,
  };
}
