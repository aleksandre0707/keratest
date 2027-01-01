// Account logic that needs no server: validation, safe redirects and the
// wording of authentication errors. Kept pure so it can be unit-tested.

import { isValidPhone } from "./checkout";
import type { Dict } from "./i18n/dict";
import { fmt } from "./i18n/format";

/** Must match auth.minimum_password_length in supabase/config.jsonc. */
export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72; // bcrypt ignores anything longer

export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Where to go after signing in. Only paths inside this site are accepted, so
 * a crafted ?next= link cannot send a customer to another website.
 */
export function safeNext(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

/**
 * Confirmations for actions that end in a redirect. The action leaves the key
 * in a short-lived cookie and the next page shows the text once
 * (src/components/notice.tsx). Not a secret and not trusted for anything.
 */
export const NOTICE_COOKIE = "kera-notice";
export const NOTICE_TONES = {
  welcome: "ok",
  "signed-in": "ok",
  confirmed: "ok",
  "link-expired": "info",
  "signed-out": "info",
} as const satisfies Record<string, "ok" | "info">;
export type NoticeKey = keyof typeof NOTICE_TONES;

export const ADMIN_2FA_PATH = "/admin/2fa";

export function isAdminPath(path: string): boolean {
  return path === "/admin" || path.startsWith("/admin/") || path.startsWith("/admin?");
}

/** Where an admin goes after the second factor: somewhere inside the panel. */
export function adminNext(value: unknown): string {
  const next = safeNext(value, "/admin");
  return isAdminPath(next) && !next.startsWith(ADMIN_2FA_PATH) ? next : "/admin";
}

export function admin2faPath(next?: string): string {
  const target = adminNext(next);
  return target === "/admin"
    ? ADMIN_2FA_PATH
    : `${ADMIN_2FA_PATH}?next=${encodeURIComponent(target)}`;
}

/** Six digits, as authenticator apps show them; spaces are forgiven. */
export function readTotpCode(value: unknown): string | null {
  const code = typeof value === "string" ? value.replace(/\s/g, "") : "";
  return /^\d{6}$/.test(code) ? code : null;
}

export function loginPath(next?: string): string {
  return next && next !== "/account" ? `/login?next=${encodeURIComponent(next)}` : "/login";
}

export type AuthErrors = Partial<Record<"name" | "phone" | "email" | "password", string>>;

/**
 * The wording of every answer below, in the visitor's language. Passed in
 * rather than imported: this file also runs in the browser, and the dictionary
 * stays on the server.
 */
export type AuthMessages = Dict["authErrors"];

function passwordError(password: string, m: AuthMessages): string | undefined {
  if (password.length < MIN_PASSWORD) return fmt(m.passwordShort, { n: MIN_PASSWORD });
  if (password.length > MAX_PASSWORD) return fmt(m.passwordLong, { n: MAX_PASSWORD });
  return undefined;
}

export function validateLogin(email: string, password: string, m: AuthMessages): AuthErrors {
  const errors: AuthErrors = {};
  if (!isEmail(email)) errors.email = m.email;
  if (!password) errors.password = m.password;
  return errors;
}

export type Registration = { name: string; phone: string; email: string; password: string };

export function validateRegistration(input: Registration, m: AuthMessages): AuthErrors {
  const errors: AuthErrors = {};
  if (input.name.length < 2) errors.name = m.name;
  if (!isValidPhone(input.phone)) errors.phone = m.phone;
  if (!isEmail(input.email)) errors.email = m.emailValid;
  const password = passwordError(input.password, m);
  if (password) errors.password = password;
  return errors;
}

export function validateNewPassword(password: string, m: AuthMessages): AuthErrors {
  const error = passwordError(password, m);
  return error ? { password: error } : {};
}

/** Supabase Auth error → what the customer should read. Never the raw English text. */
export function authErrorMessage(
  error: { code?: string; status?: number },
  m: AuthMessages,
): string {
  switch (error.code) {
    case "invalid_credentials":
      return m.invalidCredentials;
    case "email_not_confirmed":
      return m.notConfirmed;
    case "user_already_exists":
    case "email_exists":
      return m.exists;
    case "weak_password":
      return fmt(m.weak, { n: MIN_PASSWORD });
    case "same_password":
      return m.same;
    case "email_address_invalid":
    case "validation_failed":
      return m.emailInvalid;
    case "captcha_failed":
      return m.captcha;
    case "signup_disabled":
      return m.signupOff;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return m.tooMany;
    case "session_not_found":
    case "otp_expired":
      return m.linkExpired;
    default:
      return error.status === 429 ? m.tooMany : m.generic;
  }
}

// ---- profile ----

export const PROFILE_FIELDS = [
  "full_name",
  "phone",
  "city",
  "address",
  "company",
  "tax_id",
] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];
export type Profile = Record<ProfileField, string>;

const PROFILE_MAX: Record<ProfileField, number> = {
  full_name: 100,
  phone: 30,
  city: 60,
  address: 200,
  company: 120,
  tax_id: 30,
};

export const EMPTY_PROFILE: Profile = {
  full_name: "",
  phone: "",
  city: "",
  address: "",
  company: "",
  tax_id: "",
};

export function readProfile(get: (field: ProfileField) => unknown): Profile {
  const profile = { ...EMPTY_PROFILE };
  for (const field of PROFILE_FIELDS) {
    const value = get(field);
    profile[field] = typeof value === "string" ? value.trim().slice(0, PROFILE_MAX[field]) : "";
  }
  return profile;
}

export type ProfileErrors = Partial<Record<ProfileField, string>>;

export function validateProfile(profile: Profile, m: AuthMessages): ProfileErrors {
  const errors: ProfileErrors = {};
  if (profile.full_name.length < 2) errors.full_name = m.name;
  // The phone may be left empty, but not half-typed.
  if (profile.phone && !isValidPhone(profile.phone)) {
    errors.phone = m.phone;
  }
  return errors;
}

// ---- reviews ----

export const REVIEW_MAX = 2000;

export type ReviewInput = { rating: number; body: string };

export function readReview(rating: unknown, body: unknown): ReviewInput {
  return {
    rating: Number(rating),
    body: typeof body === "string" ? body.trim().slice(0, REVIEW_MAX) : "",
  };
}

export function validateReview(review: ReviewInput, m: AuthMessages): string | null {
  if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5) {
    return m.reviewRating;
  }
  return null;
}
