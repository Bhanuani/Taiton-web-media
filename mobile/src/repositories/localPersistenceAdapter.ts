import type {
  CategoryMediaRecord,
  CategoryRecord,
  ProductRecord,
} from '../domain/catalogModels';
import {
  DEFAULT_CATEGORIES_SEED,
  DEFAULT_MEDIA_SEED,
  DEFAULT_PRODUCTS_SEED,
} from '../data/catalogSeed';

import {
  clearCatalogIdb,
  readCatalogIdb,
  scheduleCatalogIdbWrite,
  writeCatalogIdbNow,
  type CatalogIdbKey,
} from './indexedCatalogCache';

export const CATALOG_CATEGORIES_STORAGE_KEY = 'taiton_catalog_categories_v1';
export const CATALOG_MEDIA_STORAGE_KEY = 'taiton_catalog_media_v1';
export const CATALOG_PRODUCTS_STORAGE_KEY = 'taiton_catalog_products_v2';
export const CATALOG_CHANGED_EVENT = 'taiton:catalog-changed';

export type CatalogCollectionKey = 'categories' | 'media' | 'products' | 'all';

const memoryCatalogCache: {
  categories: CategoryRecord[] | null;
  media: CategoryMediaRecord[] | null;
  products: ProductRecord[] | null;
} = {
  categories: null,
  media: null,
  products: null,
};

let idbHydrationStarted = false;

function dispatchCatalogChanged(collection: CatalogCollectionKey): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(CATALOG_CHANGED_EVENT, {
      detail: { collection, updatedAt: Date.now() },
    }),
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidCategoryRecord(value: unknown): value is CategoryRecord {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.slug === 'string' &&
    value.slug.length > 0 &&
    typeof value.name === 'string' &&
    typeof value.image === 'string' &&
    typeof value.thumbnail === 'string' &&
    typeof value.bannerImage === 'string' &&
    typeof value.sortOrder === 'number' &&
    typeof value.isActive === 'boolean'
  );
}

function isValidMediaRecord(value: unknown): value is CategoryMediaRecord {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.categoryId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.thumbnail === 'string' &&
    typeof value.mediaUrl === 'string' &&
    typeof value.isActive === 'boolean'
  );
}

function isValidProductRecord(value: unknown): value is ProductRecord {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.categoryId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.thumbnail === 'string' &&
    typeof value.mediaUrl === 'string' &&
    typeof value.isActive === 'boolean'
  );
}

function cloneRecords<T>(items: T[]): T[] {
  return items.slice();
}

function hydrateFromIdbOnce(): void {
  if (idbHydrationStarted || typeof window === 'undefined') return;
  idbHydrationStarted = true;
  const loadKey = async <T>(
    idbKey: CatalogIdbKey,
    storageKey: string,
    validator: (item: unknown) => item is T,
    memSlot: keyof typeof memoryCatalogCache,
  ) => {
    const idbItems = await readCatalogIdb<T>(idbKey);
    if (!idbItems || idbItems.length === 0) return;
    const valid = idbItems.filter(validator);
    if (valid.length === 0) return;
    const prev = memoryCatalogCache[memSlot] as T[] | null;
    if (prev && prev.length === valid.length && prev[0] === valid[0]) return;
    (memoryCatalogCache[memSlot] as T[] | null) = cloneRecords(valid);
    try {
      window.localStorage?.removeItem(storageKey);
    } catch {
      // ignore
    }
    dispatchCatalogChanged(idbKey);
  };
  void Promise.all([
    loadKey('categories', CATALOG_CATEGORIES_STORAGE_KEY, isValidCategoryRecord, 'categories'),
    loadKey('media', CATALOG_MEDIA_STORAGE_KEY, isValidMediaRecord, 'media'),
    loadKey('products', CATALOG_PRODUCTS_STORAGE_KEY, isValidProductRecord, 'products'),
  ]);
}

function safeReadCollection<T>(
  idbKey: CatalogIdbKey,
  storageKey: string,
  seed: T[],
  validator: (item: unknown) => item is T,
): T[] {
  const cached = memoryCatalogCache[idbKey] as T[] | null;
  if (cached) {
    return cloneRecords(cached);
  }
  if (typeof window === 'undefined') {
    return cloneRecords(seed);
  }
  hydrateFromIdbOnce();

  try {
    const raw = window.localStorage?.getItem(storageKey);
    if (!raw) {
      return cloneRecords(seed);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return cloneRecords(seed);
    }
    const validItems = parsed.filter(validator);
    if (parsed.length > 0 && validItems.length === 0) {
      return cloneRecords(seed);
    }
    (memoryCatalogCache[idbKey] as T[] | null) = cloneRecords(validItems);
    void writeCatalogIdbNow(idbKey, validItems).then((ok) => {
      if (ok) {
        try {
          window.localStorage?.removeItem(storageKey);
        } catch {
          // ignore
        }
      }
    });
    return cloneRecords(validItems);
  } catch {
    return cloneRecords(seed);
  }
}

function safeWriteCollection<T>(
  idbKey: CatalogIdbKey,
  storageKey: string,
  collection: CatalogCollectionKey,
  items: T[],
): void {
  (memoryCatalogCache[idbKey] as T[] | null) = cloneRecords(items);
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage?.getItem(storageKey) !== null) {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // ignore cleanup error
  }
  scheduleCatalogIdbWrite(idbKey, items);
  dispatchCatalogChanged(collection);
}

export const localPersistenceAdapter = {
  readCategories(): CategoryRecord[] {
    return safeReadCollection(
      'categories',
      CATALOG_CATEGORIES_STORAGE_KEY,
      DEFAULT_CATEGORIES_SEED,
      isValidCategoryRecord,
    );
  },

  writeCategories(categories: CategoryRecord[]): void {
    safeWriteCollection('categories', CATALOG_CATEGORIES_STORAGE_KEY, 'categories', categories);
  },

  readMedia(): CategoryMediaRecord[] {
    return safeReadCollection(
      'media',
      CATALOG_MEDIA_STORAGE_KEY,
      DEFAULT_MEDIA_SEED,
      isValidMediaRecord,
    );
  },

  writeMedia(media: CategoryMediaRecord[]): void {
    safeWriteCollection('media', CATALOG_MEDIA_STORAGE_KEY, 'media', media);
  },

  readProducts(): ProductRecord[] {
    return safeReadCollection(
      'products',
      CATALOG_PRODUCTS_STORAGE_KEY,
      DEFAULT_PRODUCTS_SEED,
      isValidProductRecord,
    );
  },

  writeProducts(products: ProductRecord[]): void {
    safeWriteCollection('products', CATALOG_PRODUCTS_STORAGE_KEY, 'products', products);
  },

  resetUserOverrides(): void {
    memoryCatalogCache.categories = null;
    memoryCatalogCache.media = null;
    memoryCatalogCache.products = null;
    void clearCatalogIdb();
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(CATALOG_CATEGORIES_STORAGE_KEY);
    window.localStorage.removeItem(CATALOG_MEDIA_STORAGE_KEY);
    window.localStorage.removeItem(CATALOG_PRODUCTS_STORAGE_KEY);
    dispatchCatalogChanged('all');
  },
};
