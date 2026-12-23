import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Database } from "./database.types";
import { siteGateSecret } from "@/lib/site-secret";
import { supabaseEnv } from "./env";

/**
 * Supabase client for Server Components, Route Handlers and Server Actions.
 * Runs as the signed-in user (anon key + session cookies), so RLS applies.
 */
export async function createClient(options: { fromSite?: boolean } = {}) {
  // Session work belongs to a real request: the auth client reads the clock
  // (token expiry), which Next refuses while prerendering or prefetching a page.
  await connection();
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseEnv();

  const secret = options.fromSite ? siteGateSecret() : "";
  return createServerClient<Database>(url, anonKey, {
    ...(secret ? { global: { headers: { "x-kera-site": secret } } } : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies; src/proxy.ts refreshes the
          // session before they render.
        }
      },
    },
  });
}

/**
 * For the few guest operations the database accepts only from this site:
 * placing an order, looking one up, sending a request. Use it only after the
 * sender passed the captcha, or proved access with a signed cookie.
 */
export async function createSiteClient() {
  return createClient({ fromSite: true });
}
