import type { SyncEntry, SyncKind, SyncProblem, SyncRun, SyncStatus } from "@/lib/admin-price-sync";
import { requireAdmin } from "@/lib/supabase/admin";

// Runs as the signed-in admin; row level security hides all of this from anyone else.

type One<T> = T | T[] | null;
const one = <T>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);
type Named = One<{ id: number; brand: string; model: string; price?: number; active?: boolean }>;

export type PriceSyncView = {
  status: SyncStatus;
  runs: SyncRun[];
  entries: SyncEntry[];
  problems: SyncProblem[];
  /** False when a part could not be read; the page says so instead of showing "nothing". */
  complete: boolean;
};

export async function getPriceSync(): Promise<PriceSyncView> {
  const { supabase } = await requireAdmin();
  const [status, runs, entries, problems] = await Promise.all([
    supabase.rpc("admin_price_sync_status"),
    supabase
      .from("price_sync_runs")
      .select("id, ran_at, checked, changed, held, failed")
      .order("id", { ascending: false })
      .limit(12),
    supabase
      .from("price_sync_log")
      .select(
        "id, run_id, kind, old_price, new_price, note, price_sync_runs(ran_at), products(id, brand, model)",
      )
      .neq("kind", "failed")
      .order("id", { ascending: false })
      .limit(60),
    supabase
      .from("product_sources")
      .select(
        "product_id, url, fails, last_error, pending_price, products(id, brand, model, price, active)",
      )
      .or("fails.gt.0,pending_price.not.is.null")
      .order("fails", { ascending: false })
      .limit(100),
  ]);
  for (const part of [status, runs, entries, problems]) {
    if (part.error) console.error("price sync view failed:", part.error.code, part.error.message);
  }

  const raw = (status.data ?? {}) as { key?: boolean; sources?: number; last_run?: string | null };
  return {
    status: {
      key: raw.key === true,
      sources: Number(raw.sources ?? 0),
      lastRun: raw.last_run ?? null,
    },
    runs: (runs.data ?? []).map((run) => ({
      id: run.id,
      ranAt: run.ran_at,
      checked: run.checked,
      changed: run.changed,
      held: run.held,
      failed: run.failed,
    })),
    entries: (entries.data ?? []).map((entry) => {
      const product = one(entry.products as Named);
      return {
        id: entry.id,
        runId: entry.run_id,
        ranAt: one(entry.price_sync_runs as One<{ ran_at: string }>)?.ran_at ?? "",
        kind: entry.kind as SyncKind,
        oldPrice: entry.old_price === null ? null : Number(entry.old_price),
        newPrice: entry.new_price === null ? null : Number(entry.new_price),
        note: entry.note,
        product: product ? { id: product.id, name: `${product.brand} ${product.model}` } : null,
      };
    }),
    problems: (problems.data ?? []).flatMap((source) => {
      const product = one(source.products as Named);
      if (!product || product.active === false) return [];
      return [
        {
          productId: source.product_id,
          name: `${product.brand} ${product.model}`,
          url: source.url,
          fails: source.fails,
          lastError: source.last_error,
          pendingPrice: source.pending_price === null ? null : Number(source.pending_price),
          price: Number(product.price ?? 0),
        },
      ];
    }),
    complete: !(status.error || runs.error || entries.error || problems.error),
  };
}
