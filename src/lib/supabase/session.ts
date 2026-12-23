import { cookies } from "next/headers";
import { createClient } from "./server";

/** `secondFactor`: the session was confirmed with a code from an authenticator app. */
export type SessionUser = { id: string; email: string; secondFactor: boolean };

/**
 * The signed-in customer, or null. The token is verified, not just decoded.
 * Visitors without a session cookie cost nothing here.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const hasSession = (await cookies()).getAll().some(({ name }) => name.startsWith("sb-"));
  if (!hasSession) return null;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || claims.is_anonymous) return null;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    secondFactor: claims.aal === "aal2",
  };
}
