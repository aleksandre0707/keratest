"use server";

import { redirect } from "next/navigation";
import { adminNext, readTotpCode } from "@/lib/auth";
import { getAdminCandidate } from "@/lib/supabase/admin";

// Open to an admin who has signed in with the password only. The auth
// service itself decides whether a code is right and limits the attempts.

const SIGNED_OUT = "სესია დასრულდა. შედით თავიდან.";

type Candidate = NonNullable<Awaited<ReturnType<typeof getAdminCandidate>>>;

/** The authenticator already set up for this account, if any. */
async function verifiedFactor({ supabase }: Candidate): Promise<string | null | undefined> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) return undefined;
  return data.totp[0]?.id ?? null;
}

export type EnrollState = {
  factorId?: string;
  /** The QR code as an image address, and the same secret as text. */
  qr?: string;
  secret?: string;
  error?: string;
};

/** Starts setting up an authenticator app: makes a new secret to scan. */
export async function startEnrollment(): Promise<EnrollState> {
  const admin = await getAdminCandidate();
  if (!admin) return { error: SIGNED_OUT };

  const existing = await verifiedFactor(admin);
  if (existing === undefined) return { error: "ვერ მოხერხდა. სცადეთ თავიდან." };
  // With an authenticator in place, a second one is never added from here.
  if (existing) return { error: "აპი უკვე დაყენებულია. გვერდი განაახლეთ და შეიყვანეთ კოდი." };

  // Secrets from attempts that were never finished are dropped first.
  const { data: factors } = await admin.supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.status === "unverified") {
      await admin.supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await admin.supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `kera-admin-${Date.now()}`,
    issuer: "kera.ge",
  });
  if (error || !data) {
    console.error("2fa enrolment failed:", error?.message);
    return { error: "ვერ მოხერხდა. სცადეთ თავიდან." };
  }
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export type CodeState = { error?: string };

/**
 * Checks a code. With an authenticator already set up, the code must come
 * from it; otherwise from the one being set up right now. On success the
 * session is confirmed and the admin goes on into the panel.
 */
export async function verifyCode(_previous: CodeState, formData: FormData): Promise<CodeState> {
  const admin = await getAdminCandidate();
  if (!admin) return { error: SIGNED_OUT };

  const code = readTotpCode(formData.get("code"));
  if (!code) return { error: "შეიყვანეთ 6-ნიშნა კოდი აპიდან." };

  const existing = await verifiedFactor(admin);
  if (existing === undefined) return { error: "ვერ შემოწმდა. სცადეთ თავიდან." };
  const pending = String(formData.get("factor") ?? "");
  const factorId = existing ?? (/^[0-9a-f-]{36}$/i.test(pending) ? pending : "");
  if (!factorId) return { error: "ჯერ დაასკანერეთ QR კოდი." };

  const { error } = await admin.supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) {
    return {
      error:
        error.status === 429
          ? "ძალიან ბევრი მცდელობა. მოიცადეთ რამდენიმე წუთი."
          : "კოდი არასწორია ან ვადა გაუვიდა. სცადეთ ახალი კოდით.",
    };
  }
  redirect(adminNext(formData.get("next")));
}
