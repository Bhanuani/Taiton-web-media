import { useEffect, useMemo, useRef, useState } from 'react';
import type { CategoryRecord, ProductRecord } from '../domain/catalogModels';
import { filterAndRankProducts } from './voiceSearchMatcher';
import type { CatalogWorkerRequest, CatalogWorkerResponse } from '../workers/catalogIndex.worker';

let sharedWorker: Worker | null = null;
let workerFailed = false;
let nextReqId = 1;
let lastIndexedGeneration = -1;
let lastIndexedProductCount = -1;
const pendingResolvers = new Map<number, (orderedIds: string[]) => void>();

function ensureSearchWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (sharedWorker) return sharedWorker;
  try {
    sharedWorker = new Worker(
      new URL('../workers/catalogIndex.worker.ts', import.meta.url),
      { type: 'module' },
    );
    sharedWorker.onmessage = (ev: MessageEvent<CatalogWorkerResponse>) => {
      const msg = ev.data;
      if (msg.type === 'result') {
        const resolve = pendingResolvers.get(msg.reqId);
        if (resolve) {
          pendingResolvers.delete(msg.reqId);
          resolve(msg.orderedIds);
        }
      }
    };
    sharedWorker.onerror = () => {
      workerFailed = true;
      sharedWorker?.terminate();
      sharedWorker = null;
      pendingResolvers.forEach((resolve) => resolve([]));
      pendingResolvers.clear();
    };
    return sharedWorker;
  } catch {
    workerFailed = true;
    return null;
  }
}

export function indexCatalogInWorker(
  products: ProductRecord[],
  categoryById: Map<string, CategoryRecord>,
  generation = 0,
): void {
  const worker = ensureSearchWorker();
  if (!worker) return;
  if (lastIndexedGeneration === generation && lastIndexedProductCount === products.length) {
    return;
  }
  lastIndexedGeneration = generation;
  lastIndexedProductCount = products.length;

  const categoryNames: Record<string, string> = {};
  categoryById.forEach((cat, id) => {
    categoryNames[id] = cat.name;
  });

  const payload: CatalogWorkerRequest = {
    type: 'index',
    generation,
    products: products.map((p) => ({
      id: p.id,
      categoryId: p.categoryId,
      productCode: p.productCode,
      title: p.title,
      subtitle: p.subtitle,
      description: p.description,
      availabilityLabel: p.availabilityLabel,
      specifications: p.specifications?.map((s) => ({ label: s.label, value: s.value })),
      finishes: p.finishes?.map((f) => ({ name: f.name, code: f.code })),
    })),
    categoryNames,
  };
  worker.postMessage(payload);
}

/**
 * Keeps instant synchronous results for current ~280-item catalogues and seamlessly
 * offloads large-catalogue (>400 items) indexing & ranking to a dedicated Web Worker.
 */
export function useWorkerProductSearch(
  products: ProductRecord[],
  query: string,
  categoryById: Map<string, CategoryRecord>,
): ProductRecord[] {
  const trimmed = query.trim();
  const useOffload = trimmed.length > 0 && products.length > 400 && typeof Worker !== 'undefined' && !workerFailed;

  const [workerRanked, setWorkerRanked] = useState<ProductRecord[] | null>(null);
  const latestReqRef = useRef(0);

  const productById = useMemo(() => {
    const map = new Map<string, ProductRecord>();
    for (let i = 0; i < products.length; i++) {
      map.set(products[i].id, products[i]);
    }
    return map;
  }, [products]);

  useEffect(() => {
    if (!useOffload) {
      setWorkerRanked(null);
      return;
    }
    const worker = ensureSearchWorker();
    if (!worker) return;
    indexCatalogInWorker(products, categoryById, products.length);

    const reqId = nextReqId++;
    latestReqRef.current = reqId;
    pendingResolvers.set(reqId, (orderedIds) => {
      if (latestReqRef.current !== reqId) return;
      const mapped: ProductRecord[] = [];
      for (let i = 0; i < orderedIds.length; i++) {
        const match = productById.get(orderedIds[i]);
        if (match) mapped.push(match);
      }
      setWorkerRanked(mapped);
    });

    const searchReq: CatalogWorkerRequest = {
      type: 'search',
      reqId,
      query: trimmed,
    };
    worker.postMessage(searchReq);

    return () => {
      pendingResolvers.delete(reqId);
    };
  }, [useOffload, trimmed, products, categoryById, productById]);

  return useMemo(() => {
    if (!trimmed) return products;
    if (useOffload && workerRanked !== null) return workerRanked;
    return filterAndRankProducts(products, query, categoryById);
  }, [trimmed, useOffload, workerRanked, products, query, categoryById]);
}
