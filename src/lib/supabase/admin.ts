import { notFound, redirect } from "next/navigation";
import { createClient } from "./server";
import { getSessionUser } from "./session";

/**
 * The signed-in admin and a database client acting as them, or null.
 * The client carries the admin's own session: what it may read and write is
 * decided by row level security in the database, never by a service key.
 */
export async function getAdmin() {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  return data?.is_admin ? { user, supabase } : null;
}

/**
 * For admin pages. The proxy already turns everyone else away; this covers a
 * session that ended or lost its rights since. Customers get a plain 404, so
 * the panel's existence is not advertised.
 */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (admin) return admin;
  if (!(await getSessionUser())) redirect("/login?next=%2Fadmin");
  notFound();
}
