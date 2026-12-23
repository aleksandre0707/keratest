import {
  PRODUCT_IMAGES_BUCKET,
  productImageBase,
  unusedImages,
  type StoredImage,
} from "@/lib/images";
import { requireAdmin } from "@/lib/supabase/admin";

type Admin = Awaited<ReturnType<typeof requireAdmin>>;

const FOLDER = "products";
const PAGE = 1000;
const MAX_PAGES = 20;

/**
 * Uploaded photos that no product uses. Null when the bucket or the catalogue
 * could not be read in full: then nothing is offered for removal.
 */
export async function findUnusedImages({ supabase }: Admin): Promise<StoredImage[] | null> {
  const bucket = supabase.storage.from(PRODUCT_IMAGES_BUCKET);
  const stored: StoredImage[] = [];
  for (let page = 0; ; page += 1) {
    if (page === MAX_PAGES) return null;
    const { data, error } = await bucket.list(FOLDER, {
      limit: PAGE,
      offset: page * PAGE,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) {
      console.error("listing product images failed:", error.message);
      return null;
    }
    for (const file of data) {
      // Folders come back without an id.
      if (!file.id || !file.created_at) continue;
      stored.push({
        path: `${FOLDER}/${file.name}`,
        createdAt: file.created_at,
        bytes: Number((file.metadata as { size?: number } | null)?.size ?? 0),
      });
    }
    if (data.length < PAGE) break;
  }
  if (stored.length === 0) return [];

  // Every product counts, hidden ones too.
  const urls: string[] = [];
  for (let page = 0; ; page += 1) {
    if (page === MAX_PAGES) return null;
    const { data, error } = await supabase
      .from("products")
      .select("image_url, images")
      .order("id")
      .range(page * PAGE, (page + 1) * PAGE - 1);
    if (error) {
      console.error("reading product images failed:", error.message);
      return null;
    }
    for (const row of data) {
      urls.push(row.image_url);
      if (Array.isArray(row.images)) {
        urls.push(...row.images.filter((url): url is string => typeof url === "string"));
      }
    }
    if (data.length < PAGE) break;
  }

  const base = productImageBase(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  return unusedImages(stored, urls, base, Date.now());
}

export async function getUnusedImages(): Promise<StoredImage[] | null> {
  return findUnusedImages(await requireAdmin());
}
