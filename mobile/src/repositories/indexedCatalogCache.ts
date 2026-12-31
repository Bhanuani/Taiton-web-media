const IDB_NAME = 'taiton_catalog_idb_v1';
const IDB_STORE = 'collections';

export type CatalogIdbKey = 'categories' | 'media' | 'products';

const pendingWrites = new Map<CatalogIdbKey, unknown>();
let flushTimer = 0;
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openCatalogDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function flushPendingWritesNow(): Promise<void> {
  flushTimer = 0;
  if (pendingWrites.size === 0) return;
  const batch = Array.from(pendingWrites.entries());
  pendingWrites.clear();

  const db = await openCatalogDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      for (const [key, value] of batch) {
        store.put(value, key);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function scheduleCatalogIdbWrite(key: CatalogIdbKey, value: unknown): void {
  if (typeof window === 'undefined') return;
  pendingWrites.set(key, value);
  if (flushTimer) {
    window.clearTimeout(flushTimer);
  }
  flushTimer = window.setTimeout(() => {
    void flushPendingWritesNow();
  }, 120);
}

export async function writeCatalogIdbNow(key: CatalogIdbKey, value: unknown): Promise<boolean> {
  const db = await openCatalogDb();
  if (!db) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function readCatalogIdb<T>(key: CatalogIdbKey): Promise<T[] | null> {
  const db = await openCatalogDb();
  if (!db) return null;
  return new Promise<T[] | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const res = req.result;
        resolve(Array.isArray(res) ? (res as T[]) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function clearCatalogIdb(): Promise<void> {
  pendingWrites.clear();
  if (flushTimer && typeof window !== 'undefined') {
    window.clearTimeout(flushTimer);
    flushTimer = 0;
  }
  const db = await openCatalogDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
