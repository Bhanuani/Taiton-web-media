import { useSyncExternalStore } from 'react';
import type { CategoryMediaRecord, CategoryRecord, ProductRecord } from '../domain/catalogModels';
import {
  CATALOG_CATEGORIES_STORAGE_KEY,
  CATALOG_CHANGED_EVENT,
  CATALOG_MEDIA_STORAGE_KEY,
  CATALOG_PRODUCTS_STORAGE_KEY,
  localPersistenceAdapter,
} from '../repositories/localPersistenceAdapter';
import { categoryService } from './categoryService';
import { mediaService } from './mediaService';

let catalogGeneration = 0;
let cachedCategoriesAll: CategoryRecord[] | null = null;
let cachedCategoriesActive: CategoryRecord[] | null = null;
const cachedProductsByCategory = new Map<string, ProductRecord[]>();
const cachedMediaByCategory = new Map<string, CategoryMediaRecord[]>();

function invalidateCatalogSnapshots() {
  catalogGeneration += 1;
  cachedCategoriesAll = null;
  cachedCategoriesActive = null;
  cachedProductsByCategory.clear();
  cachedMediaByCategory.clear();
}

const catalogListeners = new Set<() => void>();
let unsubscribeWindowListeners: (() => void) | null = null;

function ensureWindowSubscription() {
  if (typeof window === 'undefined' || unsubscribeWindowListeners) return;

  const notifyAll = () => {
    invalidateCatalogSnapshots();
    catalogListeners.forEach((listener) => listener());
  };

  const handleStorage = (event: StorageEvent) => {
    if (
      !event.key ||
      event.key === CATALOG_CATEGORIES_STORAGE_KEY ||
      event.key === CATALOG_MEDIA_STORAGE_KEY ||
      event.key === CATALOG_PRODUCTS_STORAGE_KEY
    ) {
      notifyAll();
    }
  };

  window.addEventListener(CATALOG_CHANGED_EVENT, notifyAll);
  window.addEventListener('storage', handleStorage);
  unsubscribeWindowListeners = () => {
    window.removeEventListener(CATALOG_CHANGED_EVENT, notifyAll);
    window.removeEventListener('storage', handleStorage);
    unsubscribeWindowListeners = null;
  };
}

function subscribeCatalogChanges(onUpdate: () => void): () => void {
  ensureWindowSubscription();
  catalogListeners.add(onUpdate);
  return () => {
    catalogListeners.delete(onUpdate);
  };
}

export function getCatalogGeneration(): number {
  return catalogGeneration;
}

function getCategoriesSnapshot(includeInactive: boolean): CategoryRecord[] {
  if (includeInactive) {
    if (!cachedCategoriesAll) {
      cachedCategoriesAll = categoryService.getAllCategories({ includeInactive: true });
    }
    return cachedCategoriesAll;
  }
  if (!cachedCategoriesActive) {
    cachedCategoriesActive = categoryService.getAllCategories({ includeInactive: false });
  }
  return cachedCategoriesActive;
}

function getProductsSnapshot(categoryId?: string): ProductRecord[] {
  const key = categoryId ?? '__ALL__';
  let cached = cachedProductsByCategory.get(key);
  if (!cached) {
    cached = mediaService.getActiveShopProducts(categoryId);
    cachedProductsByCategory.set(key, cached);
  }
  return cached;
}

function getMediaSnapshot(categoryId?: string): CategoryMediaRecord[] {
  const key = categoryId ?? '__ALL__';
  let cached = cachedMediaByCategory.get(key);
  if (!cached) {
    cached = categoryId ? mediaService.getMediaByCategory(categoryId) : mediaService.getAllMedia();
    cachedMediaByCategory.set(key, cached);
  }
  return cached;
}

export function useAllCategories(includeInactive = false): CategoryRecord[] {
  return useSyncExternalStore(
    subscribeCatalogChanges,
    () => getCategoriesSnapshot(includeInactive),
    () => getCategoriesSnapshot(includeInactive),
  );
}

export function useActiveCategories(): CategoryRecord[] {
  return useAllCategories(false);
}

export function useActiveProducts(categoryId?: string): ProductRecord[] {
  return useSyncExternalStore(
    subscribeCatalogChanges,
    () => getProductsSnapshot(categoryId),
    () => getProductsSnapshot(categoryId),
  );
}

export function useCategoryMedia(categoryId?: string): CategoryMediaRecord[] {
  return useSyncExternalStore(
    subscribeCatalogChanges,
    () => getMediaSnapshot(categoryId),
    () => getMediaSnapshot(categoryId),
  );
}

declare global {
  interface Window {
    __TAITON_CATALOG__?: {
      categoryService: typeof categoryService;
      mediaService: typeof mediaService;
      persistence: typeof localPersistenceAdapter;
    };
  }
}

if (typeof window !== 'undefined') {
  window.__TAITON_CATALOG__ = {
    categoryService,
    mediaService,
    persistence: localPersistenceAdapter,
  };
}
