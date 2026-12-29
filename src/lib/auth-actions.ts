"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/lib/store";
import {
  NOTICE_COOKIE,
  type NoticeKey,
  admin2faPath,
  isAdminPath,
  authErrorMessage,
  isEmail,
  readProfile,
  readReview,
  safeNext,
  validateLogin,
  validateNewPassword,
  validateProfile,
  validateRegistration,
  validateReview,
  type AuthErrors,
  type Profile,
  type ProfileErrors,
} from "@/lib/auth";
import { captchaToken } from "@/lib/captcha-server";
import { createClient } from "@/lib/supabase/server";

const text = (value: FormDataEntryValue | null, max = 300) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export type AuthState = {
  error?: string;
  fieldErrors?: AuthErrors;
  /** Set when a message was e-mailed and the visitor should check their inbox. */
  sentTo?: string;
  /** What was typed, so a failed submit does not empty the form (never the password). */
  values?: { name?: string; phone?: string; email?: string };
};

/** Shown once on the page the visitor lands on; readable by the page script, so not httpOnly. */
async function leaveNotice(key: NoticeKey): Promise<void> {
  (await cookies()).set(NOTICE_COOKIE, key, { path: "/", maxAge: 60, sameSite: "lax" });
}

export async function login(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const email = text(formData.get("email")).toLowerCase();
  const password =
    typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  const values = { email };

  const fieldErrors = validateLogin(email, password);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    // Checked by the auth service itself, when the captcha is on there.
    options: { captchaToken: captchaToken(formData) },
  });
  if (error) return { error: authErrorMessage(error), values };

  const next = safeNext(formData.get("next"));
  // A password sign-in never carries the second factor, so an admin heading
  // for the panel goes straight to the code page.
  if (isAdminPath(next) && data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profile?.is_admin) redirect(admin2faPath(next));
  }
  await leaveNotice("signed-in");
  redirect(next);
}

export async function register(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const input = {
    name: text(formData.get("name"), 100),
    phone: text(formData.get("phone"), 30),
    email: text(formData.get("email")).toLowerCase(),
    password: typeof formData.get("password") === "string" ? String(formData.get("password")) : "",
  };
  const values = { name: input.name, phone: input.phone, email: input.email };

  const fieldErrors = validateRegistration(input);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    // Copied into the profile row by the handle_new_user() trigger.
    options: {
      data: { full_name: input.name, phone: input.phone },
      captchaToken: captchaToken(formData),
      // Where Supabase's own confirmation link comes back to (our templates
      // build the address themselves and ignore this).
      emailRedirectTo: `${SITE_URL}/auth/confirm`,
    },
  });
  if (error) return { error: authErrorMessage(error), values };

  // With e-mail confirmation on there is no session yet: the visitor must open the link first.
  if (!data.session) return { sentTo: input.email };
  await leaveNotice("welcome");
  redirect(safeNext(formData.get("next")));
}

export async function requestPasswordReset(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = text(formData.get("email")).toLowerCase();
  if (!isEmail(email)) {
    return { fieldErrors: { email: "ჩაწერეთ სწორი ელ. ფოსტა." }, values: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    captchaToken: captchaToken(formData),
    redirectTo: `${SITE_URL}/auth/confirm?flow=recovery`,
  });
  if (error?.status === 429) return { error: authErrorMessage(error), values: { email } };
  if (error) console.error("resetPasswordForEmail failed:", error.code);

  // Same answer whether or not the address has an account.
  return { sentTo: email };
}

export async function setNewPassword(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const password =
    typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  const fieldErrors = validateNewPassword(password);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: authErrorMessage(error) };

  redirect("/account?password=changed");
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  // This browser only; other devices stay signed in.
  await supabase.auth.signOut({ scope: "local" });
  await leaveNotice("signed-out");
  redirect("/");
}

export type ProfileState = {
  saved?: boolean;
  error?: string;
  fieldErrors?: ProfileErrors;
  values?: Profile;
};

export async function updateProfile(
  _previous: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const values = readProfile((field) => formData.get(field));
  const fieldErrors = validateProfile(values);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  // RLS limits this to the caller's own row, and column grants keep is_admin out of reach.
  const { error } = await supabase.from("profiles").update(values).eq("id", userId);
  if (error) {
    console.error("profile update failed:", error.code, error.message);
    return { error: "შენახვა ვერ მოხერხდა. სცადეთ თავიდან.", values };
  }
  return { saved: true, values };
}

export type ReviewState = { sent?: boolean; error?: string };

export async function submitReview(
  _previous: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const productId = Number(formData.get("product_id"));
  if (!Number.isSafeInteger(productId) || productId <= 0)
    return { error: "პროდუქტი ვერ მოიძებნა." };

  const review = readReview(formData.get("rating"), formData.get("body"));
  const invalid = validateReview(review);
  if (invalid) return { error: invalid };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { error: "შეფასების დასაწერად შედით ანგარიშში." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", userId)
    .maybeSingle();

  // RLS only accepts the caller's own, unapproved review; it appears after moderation.
  const { error } = await supabase.from("reviews").insert({
    product_id: productId,
    user_id: userId,
    author: profile?.full_name?.trim() || "მყიდველი",
    rating: review.rating,
    body: review.body,
  });
  if (error?.code === "23505") return { error: "ამ პროდუქტზე შეფასება უკვე დაწერილი გაქვთ." };
  if (error?.code === "23503") return { error: "პროდუქტი ვერ მოიძებნა." };
  if (error) {
    console.error("review insert failed:", error.code, error.message);
    return { error: "შეფასება ვერ გაიგზავნა. სცადეთ თავიდან." };
  }
  return { sent: true };
}
