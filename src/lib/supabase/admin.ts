import { notFound, redirect } from "next/navigation";
import { admin2faPath } from "@/lib/auth";
import { createClient } from "./server";
import { getSessionUser } from "./session";

/**
 * The signed-in user whose profile is marked as admin, whether or not the
 * second factor was given yet. Only the code page and links to the panel use
 * this; it grants nothing by itself.
 */
export async function getAdminCandidate() {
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
 * The signed-in admin, confirmed with a second factor, and a database client
 * acting as them, or null. The client carries the admin's own session: what
 * it may read and write is decided by row level security in the database
 * (which checks the second factor too), never by a service key.
 */
export async function getAdmin() {
  const admin = await getAdminCandidate();
  return admin?.user.secondFactor ? admin : null;
}

/**
 * For admin pages. The proxy already turns everyone else away; this covers a
 * session that ended or lost its rights since. Customers get a plain 404, so
 * the panel's existence is not advertised.
 */
export async function requireAdmin() {
  const admin = await getAdminCandidate();
  if (admin?.user.secondFactor) return admin;
  if (admin) redirect(admin2faPath());
  if (!(await getSessionUser())) redirect("/login?next=%2Fadmin");
  notFound();
}
