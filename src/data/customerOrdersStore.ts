import { useSyncExternalStore } from 'react';

const CUSTOMER_ORDERS_PREFIX = 'taiton_customer_orders_v1_';
const CUSTOMER_ORDERS_EVENT = 'taiton:customer-orders-changed';
const EMPTY_ORDERS: CustomerOrderRecord[] = [];

export interface CustomerOrderLineItem {
  productId: string;
  productCode: string;
  productName: string;
  finishName?: string;
  image?: string;
  quantity: number;
}

export interface CustomerOrderRecord {
  id: string;
  userId: string;
  items: CustomerOrderLineItem[];
  totalUnits: number;
  status: 'confirmed' | 'processing' | 'delivered';
  createdAt: number;
  source: 'android' | 'web';
}

function getOrdersStorageKey(userId: string): string {
  const cleanId = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${CUSTOMER_ORDERS_PREFIX}${cleanId}`;
}

export function readCustomerOrders(userId: string | null | undefined): CustomerOrderRecord[] {
  if (!userId || typeof window === 'undefined' || !window.localStorage) {
    return EMPTY_ORDERS;
  }
  try {
    const raw = window.localStorage.getItem(getOrdersStorageKey(userId));
    if (!raw) return EMPTY_ORDERS;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_ORDERS;
    return parsed.filter(
      (item): item is CustomerOrderRecord =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CustomerOrderRecord).id === 'string' &&
        (item as CustomerOrderRecord).userId === userId &&
        Array.isArray((item as CustomerOrderRecord).items),
    );
  } catch {
    return EMPTY_ORDERS;
  }
}

/**
 * Future backend integration point for confirmed customer orders.
 * Returns empty array until an authenticated backend customer-orders API is configured.
 */
export async function syncCustomerOrdersFromApi(
  userId: string | null | undefined,
): Promise<CustomerOrderRecord[]> {
  return readCustomerOrders(userId);
}

let cachedUserId: string | null = null;
let cachedOrdersSnapshot: CustomerOrderRecord[] = EMPTY_ORDERS;
const orderListeners = new Set<() => void>();
let teardownListeners: (() => void) | null = null;

function ensureOrderListeners() {
  if (typeof window === 'undefined' || teardownListeners) return;
  const notify = () => {
    cachedOrdersSnapshot = cachedUserId ? readCustomerOrders(cachedUserId) : EMPTY_ORDERS;
    orderListeners.forEach((fn) => fn());
  };
  window.addEventListener(CUSTOMER_ORDERS_EVENT, notify);
  window.addEventListener('storage', notify);
  teardownListeners = () => {
    window.removeEventListener(CUSTOMER_ORDERS_EVENT, notify);
    window.removeEventListener('storage', notify);
    teardownListeners = null;
  };
}

export function useCustomerOrders(userId: string | null | undefined): CustomerOrderRecord[] {
  const normalizedId = userId?.trim() || null;
  if (normalizedId !== cachedUserId) {
    cachedUserId = normalizedId;
    cachedOrdersSnapshot = normalizedId ? readCustomerOrders(normalizedId) : EMPTY_ORDERS;
  }
  return useSyncExternalStore(
    (listener) => {
      ensureOrderListeners();
      orderListeners.add(listener);
      return () => {
        orderListeners.delete(listener);
        if (orderListeners.size === 0) {
          teardownListeners?.();
        }
      };
    },
    () => cachedOrdersSnapshot,
    () => EMPTY_ORDERS,
  );
}
