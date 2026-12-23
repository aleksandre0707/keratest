import { csvCell, IMPORT_COLUMNS } from "@/lib/admin-import";
import { getAdminProducts } from "@/lib/data/admin-products";
import { getAdmin } from "@/lib/supabase/admin";

/**
 * The whole catalogue as CSV, in the same columns the import reads, so it can
 * be edited in Excel and imported back. Contains costs: admins only.
 */
export async function GET() {
  if (!(await getAdmin())) return new Response("Not found", { status: 404 });

  const products = await getAdminProducts();
  const lines = products.map((product) =>
    [
      product.category,
      product.sub,
      product.brand,
      product.model,
      product.note,
      product.price,
      product.oldPrice,
      product.supplierPrice,
      product.cost,
      product.stockStatus,
      product.leadDays,
      product.warranty,
      product.imageUrl,
      product.description,
      product.specs.map(([label, value]) => `${label}: ${value}`).join(" | "),
    ]
      .map(csvCell)
      .join(","),
  );
  // The byte order mark makes Excel read Georgian text correctly.
  const body = `\ufeff${[IMPORT_COLUMNS.join(","), ...lines].join("\r\n")}\r\n`;
  const date = new Date().toISOString().slice(0, 10);

  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="kera-products-${date}.csv"`,
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
