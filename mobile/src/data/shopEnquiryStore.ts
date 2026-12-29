import { useSyncExternalStore } from 'react';

const SHOP_ENQUIRY_STORAGE_KEY = 'taiton_shop_enquiry_list_v1';
const SHOP_ENQUIRY_EVENT = 'taiton:shop-enquiry-changed';
const EMPTY_ENQUIRY_LIST: ShopEnquiryItem[] = [];

export interface ShopEnquiryItem {
  key: string;
  productId: string;
  productCode?: string;
  title: string;
  productName?: string;
  categoryName: string;
  finishId?: string;
  finishName?: string;
  finishCode?: string;
  image: string;
  quantity: number;
  addedAt: number;
}

export type BucketItemInput = Omit<ShopEnquiryItem, 'key' | 'addedAt' | 'quantity'>;

function sanitizeQuantity(qty: unknown): number {
  const num = typeof qty === 'number' && Number.isFinite(qty) ? Math.floor(qty) : 1;
  return num >= 1 ? num : 1;
}

function readEnquiryList(): ShopEnquiryItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(SHOP_ENQUIRY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: ShopEnquiryItem[] = [];
    for (const item of parsed) {
      if (
        typeof item === 'object' &&
        item !== null &&
        typeof (item as ShopEnquiryItem).productId === 'string' &&
        typeof (item as ShopEnquiryItem).title === 'string'
      ) {
        const entry = item as ShopEnquiryItem;
        valid.push({
          ...entry,
          key: entry.key || makeEnquiryKey(entry.productId, entry.finishId),
          quantity: sanitizeQuantity(entry.quantity),
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

function writeEnquiryList(items: ShopEnquiryItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const normalized = items
      .filter((item) => item.quantity >= 1)
      .map((item) => ({ ...item, quantity: sanitizeQuantity(item.quantity) }));
    window.localStorage.setItem(SHOP_ENQUIRY_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent(SHOP_ENQUIRY_EVENT));
  } catch {
    // Ignore storage quota limits
  }
}

export function makeEnquiryKey(productId: string, finishId?: string): string {
  return finishId ? `${productId}::${finishId}` : productId;
}

export function getBucketQuantity(
  items: readonly ShopEnquiryItem[],
  productId: string,
  finishId?: string,
): number {
  const key = makeEnquiryKey(productId, finishId);
  const found = items.find((item) => item.key === key);
  return found ? sanitizeQuantity(found.quantity) : 0;
}

export function getBucketTotalUnits(items: readonly ShopEnquiryItem[]): number {
  return items.reduce((sum, item) => sum + sanitizeQuantity(item.quantity), 0);
}

export function setBucketItemQuantity(input: BucketItemInput, nextQuantity: number): number {
  const key = makeEnquiryKey(input.productId, input.finishId);
  const existing = readEnquiryList();
  const clamped = Math.floor(nextQuantity);

  if (clamped <= 0) {
    writeEnquiryList(existing.filter((item) => item.key !== key));
    return 0;
  }

  const idx = existing.findIndex((item) => item.key === key);
  if (idx >= 0) {
    const updated = [...existing];
    updated[idx] = {
      ...updated[idx],
      ...input,
      key,
      quantity: clamped,
    };
    writeEnquiryList(updated);
    return clamped;
  }

  writeEnquiryList([
    {
      ...input,
      key,
      quantity: clamped,
      addedAt: Date.now(),
    },
    ...existing,
  ]);
  return clamped;
}

export function updateBucketQuantityByKey(key: string, nextQuantity: number): number {
  const existing = readEnquiryList();
  const clamped = Math.floor(nextQuantity);
  if (clamped <= 0) {
    writeEnquiryList(existing.filter((item) => item.key !== key));
    return 0;
  }
  const idx = existing.findIndex((item) => item.key === key);
  if (idx < 0) return 0;
  const updated = [...existing];
  updated[idx] = {
    ...updated[idx],
    quantity: clamped,
  };
  writeEnquiryList(updated);
  return clamped;
}

export function incrementBucketItem(input: BucketItemInput): number {
  const existing = readEnquiryList();
  const key = makeEnquiryKey(input.productId, input.finishId);
  const found = existing.find((item) => item.key === key);
  const nextQty = found ? sanitizeQuantity(found.quantity) + 1 : 1;
  return setBucketItemQuantity(input, nextQty);
}

export function decrementBucketItemByKey(key: string): number {
  const existing = readEnquiryList();
  const found = existing.find((item) => item.key === key);
  if (!found) return 0;
  const current = sanitizeQuantity(found.quantity);
  if (current <= 1) {
    writeEnquiryList(existing.filter((item) => item.key !== key));
    return 0;
  }
  return updateBucketQuantityByKey(key, current - 1);
}

export function addShopEnquiryItem(input: BucketItemInput): boolean {
  const key = makeEnquiryKey(input.productId, input.finishId);
  const existing = readEnquiryList();
  if (existing.some((item) => item.key === key)) {
    return false;
  }
  setBucketItemQuantity(input, 1);
  return true;
}

export function toggleShopEnquiryItem(input: BucketItemInput): boolean {
  const key = makeEnquiryKey(input.productId, input.finishId);
  const existing = readEnquiryList();
  const exists = existing.some((item) => item.key === key);
  if (exists) {
    writeEnquiryList(existing.filter((item) => item.key !== key));
    return false;
  }
  setBucketItemQuantity(input, 1);
  return true;
}

export function removeShopEnquiryItem(key: string): void {
  writeEnquiryList(readEnquiryList().filter((item) => item.key !== key));
}

export function clearShopEnquiryList(): void {
  writeEnquiryList([]);
}

let cachedEnquirySnapshot: ShopEnquiryItem[] | null = null;
let cachedTotalUnitsSnapshot = 0;
const enquirySubscribers = new Set<() => void>();
let enquiryWindowTeardown: (() => void) | null = null;

function refreshEnquirySnapshot(): void {
  const next = readEnquiryList();
  cachedEnquirySnapshot = next;
  cachedTotalUnitsSnapshot = getBucketTotalUnits(next);
  enquirySubscribers.forEach((listener) => listener());
}

function ensureEnquiryWindowListeners(): void {
  if (typeof window === 'undefined' || enquiryWindowTeardown) return;
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === SHOP_ENQUIRY_STORAGE_KEY) {
      refreshEnquirySnapshot();
    }
  };
  window.addEventListener(SHOP_ENQUIRY_EVENT, refreshEnquirySnapshot);
  window.addEventListener('storage', onStorage);
  enquiryWindowTeardown = () => {
    window.removeEventListener(SHOP_ENQUIRY_EVENT, refreshEnquirySnapshot);
    window.removeEventListener('storage', onStorage);
    enquiryWindowTeardown = null;
  };
}

function subscribeEnquiryList(listener: () => void): () => void {
  ensureEnquiryWindowListeners();
  enquirySubscribers.add(listener);
  return () => {
    enquirySubscribers.delete(listener);
    if (enquirySubscribers.size === 0) {
      enquiryWindowTeardown?.();
      cachedEnquirySnapshot = null;
      cachedTotalUnitsSnapshot = 0;
    }
  };
}

function getEnquiryListSnapshot(): ShopEnquiryItem[] {
  if (!cachedEnquirySnapshot) {
    cachedEnquirySnapshot = readEnquiryList();
    cachedTotalUnitsSnapshot = getBucketTotalUnits(cachedEnquirySnapshot);
  }
  return cachedEnquirySnapshot;
}

function getTotalUnitsSnapshot(): number {
  if (!cachedEnquirySnapshot) {
    cachedEnquirySnapshot = readEnquiryList();
    cachedTotalUnitsSnapshot = getBucketTotalUnits(cachedEnquirySnapshot);
  }
  return cachedTotalUnitsSnapshot;
}

export function useShopEnquiryList(): ShopEnquiryItem[] {
  return useSyncExternalStore(
    subscribeEnquiryList,
    getEnquiryListSnapshot,
    () => EMPTY_ENQUIRY_LIST,
  );
}

/**
 * Primitive integer selector so badges/headers only re-render when total units
 * actually changes without re-rendering full feed trees on item metadata updates.
 */
export function useBucketTotalUnits(): number {
  return useSyncExternalStore(
    subscribeEnquiryList,
    getTotalUnitsSnapshot,
    () => 0,
  );
}
