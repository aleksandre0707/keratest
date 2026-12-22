import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Cookie-less anon client for public catalogue data. It carries no user
 * session, so it is safe to use inside `use cache` functions; RLS still
 * limits it to what an anonymous visitor may read.
 */
export function createPublicClient() {
  const { url, anonKey } = supabaseEnv();
  return createSupabaseClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
