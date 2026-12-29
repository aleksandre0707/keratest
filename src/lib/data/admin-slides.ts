import type { AdminSlide } from "@/lib/admin-slides";
import { requireAdmin } from "@/lib/supabase/admin";

// Runs as the signed-in admin: row level security shows hidden slides to no one else.

export async function getAdminSlides(): Promise<AdminSlide[]> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("slides")
    .select("id, label, title, note, href, image_url, sort, active")
    .order("sort")
    .order("id")
    .limit(200);
  if (error) throw new Error(`Failed to load slides: ${error.message}`);
  return data;
}

export async function getAdminSlide(id: number): Promise<AdminSlide | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("slides")
    .select("id, label, title, note, href, image_url, sort, active")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load slide ${id}: ${error.message}`);
  return data;
}
