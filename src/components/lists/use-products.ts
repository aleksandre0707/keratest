"use client";

import { useEffect, useState } from "react";

type State<T> = { key: string; products: T[] } | { key: string; failed: true } | null;

/**
 * Loads current data for a browser-kept list of product ids. Refetches only
 * when the set of ids changes. `products` is null while loading.
 */
export function useListProducts<T extends { id: number }>(
  endpoint: "/api/cart" | "/api/compare",
  ids: readonly number[],
): { products: T[] | null; failed: boolean } {
  const key = [...ids].sort((a, b) => a - b).join(",");
  const [state, setState] = useState<State<T>>(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch(`${endpoint}?ids=${key}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data: { products: T[] }) => setState({ key, products: data.products }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, failed: true });
      });
    return () => controller.abort();
  }, [endpoint, key]);

  if (!key) return { products: [], failed: false };
  if (!state || state.key !== key) return { products: null, failed: false };
  if ("failed" in state) return { products: null, failed: true };
  // In the order the visitor added them.
  const byId = new Map(state.products.map((product) => [product.id, product]));
  return {
    products: ids.flatMap((id) => byId.get(id) ?? []),
    failed: false,
  };
}
