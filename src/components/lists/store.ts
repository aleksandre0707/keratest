"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  COMPARE_STORAGE_KEY,
  MAX_COMPARE,
  MAX_WISH,
  parseIds,
  toggleId,
  WISH_STORAGE_KEY,
} from "@/lib/lists";

// The wishlist and the comparison list live in localStorage, like the cart:
// they survive reloads, are shared between tabs and need no account.

const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    // Storage can be blocked (private mode, strict settings); act as empty.
    return "";
  }
}

function write(key: string, ids: readonly number[]): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    return false;
  }
  emit();
  return true;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === WISH_STORAGE_KEY || event.key === COMPARE_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function useIds(key: string, max: number): number[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => "",
  );
  return useMemo(() => parseIds(raw, max), [raw, max]);
}

/** Wishlist ids, live. Empty during server rendering and until hydration. */
export const useWishlist = () => useIds(WISH_STORAGE_KEY, MAX_WISH);
/** Comparison ids, live. Empty during server rendering and until hydration. */
export const useCompare = () => useIds(COMPARE_STORAGE_KEY, MAX_COMPARE);

// ---- a short message for the comparison bar ("the list is full") ----

/** Which list refused another product; the bar words it in the page's language. */
export type ListNotice = "" | "wish-full" | "compare-full";
let notice: ListNotice = "";
let noticeTimer: number | undefined;

function setNotice(text: ListNotice): void {
  notice = text;
  window.clearTimeout(noticeTimer);
  if (text) noticeTimer = window.setTimeout(() => setNotice(""), 4000);
  emit();
}

export function useListNotice(): ListNotice {
  return useSyncExternalStore(
    subscribe,
    () => notice,
    () => "" as ListNotice,
  );
}

export function toggleWish(id: number): void {
  const { ids, full } = toggleId(parseIds(read(WISH_STORAGE_KEY), MAX_WISH), id, MAX_WISH);
  if (full) return setNotice("wish-full");
  write(WISH_STORAGE_KEY, ids);
}

export function toggleCompare(id: number): void {
  const { ids, full } = toggleId(parseIds(read(COMPARE_STORAGE_KEY), MAX_COMPARE), id, MAX_COMPARE);
  if (full) return setNotice("compare-full");
  setNotice("");
  write(COMPARE_STORAGE_KEY, ids);
}

export function clearCompare(): void {
  setNotice("");
  write(COMPARE_STORAGE_KEY, []);
}

/** Drops products that are no longer sold from a stored list. */
export function forget(key: typeof WISH_STORAGE_KEY | typeof COMPARE_STORAGE_KEY, gone: number[]) {
  if (gone.length === 0) return;
  const kept = parseIds(read(key), MAX_WISH).filter((id) => !gone.includes(id));
  write(key, kept);
}
