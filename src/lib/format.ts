/**
 * Formats an amount in Georgian lari: thousands separated by a space,
 * at most two decimals, e.g. 1249 -> "1 249 ₾". Display only — totals
 * are always computed on the server.
 */
export function formatGel(amount: number | string | null | undefined): string {
  const n = Number(amount ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  const text = safe.toLocaleString("en-US", { maximumFractionDigits: 2 }).replace(/,/g, " ");
  return `${text} ₾`;
}
