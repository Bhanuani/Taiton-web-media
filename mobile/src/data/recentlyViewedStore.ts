import { useSyncExternalStore } from 'react';

const RECENTLY_VIEWED_STORAGE_KEY = 'taiton_recently_viewed_products_v1';
const RECENTLY_VIEWED_EVENT = 'taiton:recently-viewed-changed';
const MAX_RECENTLY_VIEWED_PRODUCTS = 10;
const EMPTY_IDS: string[] = [];

let cachedRaw: string | null | undefined = undefined;
let cachedList: string[] = EMPTY_IDS;

function readRecentlyViewedIds(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return EMPTY_IDS;
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY_IDS;
      return cachedList;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedList = EMPTY_IDS;
      return cachedList;
    }
    const seen = new Set<string>();
    const valid: string[] = [];
    for (const entry of parsed) {
      if (typeof entry === 'string') {
        const trimmed = entry.trim();
        if (trimmed && !seen.has(trimmed)) {
          seen.add(trimmed);
          valid.push(trimmed);
          if (valid.length >= MAX_RECENTLY_VIEWED_PRODUCTS) break;
        }
      }
    }
    cachedList = valid.length > 0 ? valid : EMPTY_IDS;
    return cachedList;
  } catch {
    return EMPTY_IDS;
  }
}

export function getRecentlyViewedProductIds(): string[] {
  return readRecentlyViewedIds();
}

export function recordRecentlyViewedProduct(productId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const normalized = productId.trim();
  if (!normalized) return;

  try {
    const existing = readRecentlyViewedIds();
    if (existing[0] === normalized) return;
    const updated = [normalized, ...existing.filter((id) => id !== normalized)].slice(
      0,
      MAX_RECENTLY_VIEWED_PRODUCTS,
    );
    const nextRaw = JSON.stringify(updated);
    cachedRaw = nextRaw;
    cachedList = updated;
    window.localStorage.setItem(RECENTLY_VIEWED_STORAGE_KEY, nextRaw);
    window.dispatchEvent(new CustomEvent(RECENTLY_VIEWED_EVENT));
  } catch {
    // Non-fatal storage quota error
  }
}

function subscribeRecentlyViewed(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === RECENTLY_VIEWED_STORAGE_KEY) {
      cachedRaw = undefined;
      listener();
    }
  };
  const onCustom = () => listener();
  window.addEventListener(RECENTLY_VIEWED_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(RECENTLY_VIEWED_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function useRecentlyViewedProductIds(): readonly string[] {
  return useSyncExternalStore(
    subscribeRecentlyViewed,
    readRecentlyViewedIds,
    () => EMPTY_IDS,
  );
}
