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

export const CATALOG_CATEGORIES_STORAGE_KEY = 'taiton_catalog_categories_v1';
export const CATALOG_MEDIA_STORAGE_KEY = 'taiton_catalog_media_v1';
export const CATALOG_PRODUCTS_STORAGE_KEY = 'taiton_catalog_products_v2';
export const CATALOG_CHANGED_EVENT = 'taiton:catalog-changed';

export type CatalogCollectionKey = 'categories' | 'media' | 'products' | 'all';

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

function safeReadCollection<T>(
  storageKey: string,
  seed: T[],
  validator: (item: unknown) => item is T,
): T[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return cloneRecords(seed);
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return cloneRecords(seed);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return cloneRecords(seed);
    }
    const validItems = parsed.filter(validator);
    // Preserve intentional empty arrays; fallback only on corrupt payloads
    if (parsed.length > 0 && validItems.length === 0) {
      return cloneRecords(seed);
    }
    return cloneRecords(validItems);
  } catch {
    return cloneRecords(seed);
  }
}

function safeWriteCollection<T>(
  storageKey: string,
  collection: CatalogCollectionKey,
  items: T[],
): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    }
    window.dispatchEvent(
      new CustomEvent(CATALOG_CHANGED_EVENT, {
        detail: { collection, updatedAt: Date.now() },
      }),
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export const localPersistenceAdapter = {
  readCategories(): CategoryRecord[] {
    return safeReadCollection(
      CATALOG_CATEGORIES_STORAGE_KEY,
      DEFAULT_CATEGORIES_SEED,
      isValidCategoryRecord,
    );
  },

  writeCategories(categories: CategoryRecord[]): void {
    safeWriteCollection(CATALOG_CATEGORIES_STORAGE_KEY, 'categories', categories);
  },

  readMedia(): CategoryMediaRecord[] {
    return safeReadCollection(
      CATALOG_MEDIA_STORAGE_KEY,
      DEFAULT_MEDIA_SEED,
      isValidMediaRecord,
    );
  },

  writeMedia(media: CategoryMediaRecord[]): void {
    safeWriteCollection(CATALOG_MEDIA_STORAGE_KEY, 'media', media);
  },

  readProducts(): ProductRecord[] {
    return safeReadCollection(
      CATALOG_PRODUCTS_STORAGE_KEY,
      DEFAULT_PRODUCTS_SEED,
      isValidProductRecord,
    );
  },

  writeProducts(products: ProductRecord[]): void {
    safeWriteCollection(CATALOG_PRODUCTS_STORAGE_KEY, 'products', products);
  },

  resetUserOverrides(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(CATALOG_CATEGORIES_STORAGE_KEY);
    window.localStorage.removeItem(CATALOG_MEDIA_STORAGE_KEY);
    window.localStorage.removeItem(CATALOG_PRODUCTS_STORAGE_KEY);
    window.dispatchEvent(
      new CustomEvent(CATALOG_CHANGED_EVENT, {
        detail: { collection: 'all', updatedAt: Date.now() },
      }),
    );
  },
};
