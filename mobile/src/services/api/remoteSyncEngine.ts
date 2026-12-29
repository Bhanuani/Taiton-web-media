import type {
  CategoryMediaRecord,
  CategoryRecord,
  ProductRecord,
} from '../../domain/catalogModels';
import {
  CATALOG_CHANGED_EVENT,
  localPersistenceAdapter,
} from '../../repositories/localPersistenceAdapter';
import {
  persistCatalogSnapshotToNativeStorage,
  readCatalogSnapshotFromNativeStorage,
} from '../offline/androidOfflineCache';
import {
  getApiBaseUrl,
  remoteCatalogClient,
  type CatalogSyncPayload,
  type RemoteCategoryDto,
  type RemoteMediaDto,
  type RemoteProductDto,
} from './remoteCatalogClient';

const REMOTE_SYNC_META_KEY = 'taiton_remote_sync_meta_v1';
const OFFLINE_INQUIRY_QUEUE_KEY = 'taiton_offline_inquiries_v1';
export const SYNC_STATUS_EVENT = 'taiton:sync-status-changed';

export interface RemoteSyncState {
  lastSyncVersion: number;
  lastSyncedAt: number;
  lastError: string | null;
  isSyncing: boolean;
  knownRemoteCategoryIds: string[];
  knownRemoteProductIds: string[];
  knownRemoteMediaIds: string[];
}

export interface QueuedInquiryItem {
  clientRequestId: string;
  name: string;
  email: string;
  category: string;
  message: string;
  source: 'web' | 'android';
  createdAt: number;
  status: 'pending_sync' | 'synced';
}

function readSyncMeta(): RemoteSyncState {
  const empty: RemoteSyncState = {
    lastSyncVersion: 0,
    lastSyncedAt: 0,
    lastError: null,
    isSyncing: false,
    knownRemoteCategoryIds: [],
    knownRemoteProductIds: [],
    knownRemoteMediaIds: [],
  };
  if (typeof window === 'undefined' || !window.localStorage) return empty;
  try {
    const raw = window.localStorage.getItem(REMOTE_SYNC_META_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<RemoteSyncState>;
    return {
      lastSyncVersion: Number(parsed.lastSyncVersion || 0),
      lastSyncedAt: Number(parsed.lastSyncedAt || 0),
      lastError: parsed.lastError || null,
      isSyncing: false,
      knownRemoteCategoryIds: Array.isArray(parsed.knownRemoteCategoryIds)
        ? parsed.knownRemoteCategoryIds
        : [],
      knownRemoteProductIds: Array.isArray(parsed.knownRemoteProductIds)
        ? parsed.knownRemoteProductIds
        : [],
      knownRemoteMediaIds: Array.isArray(parsed.knownRemoteMediaIds)
        ? parsed.knownRemoteMediaIds
        : [],
    };
  } catch {
    return empty;
  }
}

function writeSyncMeta(state: RemoteSyncState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(REMOTE_SYNC_META_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota limits
  }
  window.dispatchEvent(new CustomEvent(SYNC_STATUS_EVENT, { detail: state }));
}

function toCategoryRecord(dto: RemoteCategoryDto): CategoryRecord {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    description: dto.description || '',
    image: dto.image || dto.thumbnail || '',
    thumbnail: dto.thumbnail || dto.image || '',
    bannerImage: dto.bannerImage || dto.image || '',
    imageRef: dto.image
      ? {
          url: dto.image,
          alt: dto.name,
          storageKey: dto.storageKey || undefined,
          isPlaceholder: false,
        }
      : dto.imageRef,
    accentColor: dto.accentColor || '#1E3A5F',
    filterGroup: dto.filterGroup || 'doors-pivots',
    sortOrder: dto.sortOrder ?? 0,
    isActive: dto.isActive !== false,
    createdAt: dto.createdAt || Date.now(),
    updatedAt: dto.updatedAt || Date.now(),
  };
}

function toProductRecord(dto: RemoteProductDto): ProductRecord {
  const dtoWithCode = dto as RemoteProductDto & { productCode?: string };
  return {
    id: dto.id,
    categoryId: dto.categoryId,
    productCode: dtoWithCode.productCode || dto.title,
    title: dto.title,
    subtitle: dto.subtitle || undefined,
    description: dto.description || '',
    thumbnail: dto.thumbnail || dto.mediaUrl || '',
    mediaUrl: dto.mediaUrl || dto.thumbnail || '',
    images: Array.isArray(dto.images) && dto.images.length > 0 ? dto.images : undefined,
    finishes: Array.isArray(dto.finishes) && dto.finishes.length > 0 ? dto.finishes : undefined,
    specifications:
      Array.isArray(dto.specifications) && dto.specifications.length > 0
        ? dto.specifications
        : undefined,
    frames360: Array.isArray(dto.frames360) && dto.frames360.length > 0 ? dto.frames360 : undefined,
    model3dUrl: dto.model3dUrl || undefined,
    pdfUrl: dto.pdfUrl || undefined,
    documents:
      Array.isArray(dto.documents) && dto.documents.length > 0 ? dto.documents : undefined,
    availability: dto.availability || 'sample_only',
    availabilityLabel: dto.availabilityLabel || undefined,
    mediaType: dto.mediaType === 'video' ? 'video' : 'image',
    aspectHint: dto.aspectHint || 'portrait',
    isPlaceholder: Boolean(dto.isPlaceholder),
    sortOrder: dto.sortOrder ?? 0,
    isActive: dto.isActive !== false,
    createdAt: dto.createdAt || Date.now(),
    updatedAt: dto.updatedAt || Date.now(),
  };
}

function toMediaRecord(dto: RemoteMediaDto): CategoryMediaRecord {
  return {
    id: dto.id,
    categoryId: dto.categoryId,
    productId: dto.productId || undefined,
    title: dto.title,
    description: dto.description || '',
    thumbnail: dto.thumbnail || dto.mediaUrl,
    mediaUrl: dto.mediaUrl,
    mediaType: dto.mediaType,
    mimeType: dto.mimeType || undefined,
    fileSize: dto.fileSize ?? undefined,
    durationSeconds: dto.durationSeconds ?? undefined,
    releaseYear: dto.releaseYear ?? undefined,
    previewTime: dto.previewTime ?? undefined,
    filename: dto.filename || undefined,
    storageKey: dto.storageKey || undefined,
    isPlaceholder: Boolean(dto.isPlaceholder),
    sortOrder: dto.sortOrder ?? 0,
    isActive: dto.isActive !== false,
    createdAt: dto.createdAt || Date.now(),
    updatedAt: dto.updatedAt || Date.now(),
  };
}

function mergeEntities<T extends { id: string; sortOrder: number; createdAt: number }>(
  existing: T[],
  incoming: T[],
  deletedIds: Set<string>,
  fullSyncRemoteRemovedIds: Set<string>,
): T[] {
  const byId = new Map<string, T>();
  for (const item of existing) {
    if (deletedIds.has(item.id) || fullSyncRemoteRemovedIds.has(item.id)) continue;
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort(
    (a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt,
  );
}

let inFlightSync: Promise<RemoteSyncState> | null = null;

export function applySyncPayloadToLocalCache(payload: CatalogSyncPayload): RemoteSyncState {
  const prevMeta = readSyncMeta();
  const prevKnownCats = new Set(prevMeta.knownRemoteCategoryIds);
  const prevKnownProds = new Set(prevMeta.knownRemoteProductIds);
  const prevKnownMedia = new Set(prevMeta.knownRemoteMediaIds);

  const incomingCats = payload.categories.map(toCategoryRecord);
  const incomingProds = payload.products.map(toProductRecord);
  const incomingMedia = payload.media.map(toMediaRecord);

  const incomingCatIds = new Set(incomingCats.map((c) => c.id));
  const incomingProdIds = new Set(incomingProds.map((p) => p.id));
  const incomingMediaIds = new Set(incomingMedia.map((m) => m.id));

  const deletedCats = new Set(payload.deleted.categories);
  const deletedProds = new Set(payload.deleted.products);
  const deletedMedia = new Set(payload.deleted.media);

  // If fullSync occurred, any item that was previously known from remote but absent now was unpublished/deleted
  const fullSyncRemovedCats = payload.fullSync
    ? new Set(prevMeta.knownRemoteCategoryIds.filter((id) => !incomingCatIds.has(id)))
    : new Set<string>();
  const fullSyncRemovedProds = payload.fullSync
    ? new Set(prevMeta.knownRemoteProductIds.filter((id) => !incomingProdIds.has(id)))
    : new Set<string>();
  const fullSyncRemovedMedia = payload.fullSync
    ? new Set(prevMeta.knownRemoteMediaIds.filter((id) => !incomingMediaIds.has(id)))
    : new Set<string>();

  const hasCategoryChanges =
    incomingCats.length > 0 || deletedCats.size > 0 || fullSyncRemovedCats.size > 0;
  const hasProductChanges =
    incomingProds.length > 0 || deletedProds.size > 0 || fullSyncRemovedProds.size > 0;
  const hasMediaChanges =
    incomingMedia.length > 0 || deletedMedia.size > 0 || fullSyncRemovedMedia.size > 0;
  const hasAnyEntityChange = hasCategoryChanges || hasProductChanges || hasMediaChanges;

  if (!hasAnyEntityChange) {
    const noopState: RemoteSyncState = {
      ...prevMeta,
      lastSyncVersion: payload.version,
      lastSyncedAt: Date.now(),
      lastError: null,
      isSyncing: false,
    };
    writeSyncMeta(noopState);
    return noopState;
  }

  const nextCats = hasCategoryChanges
    ? mergeEntities(
        localPersistenceAdapter.readCategories(),
        incomingCats,
        deletedCats,
        fullSyncRemovedCats,
      )
    : localPersistenceAdapter.readCategories();
  const nextProds = hasProductChanges
    ? mergeEntities(
        localPersistenceAdapter.readProducts(),
        incomingProds,
        deletedProds,
        fullSyncRemovedProds,
      )
    : localPersistenceAdapter.readProducts();
  const nextMedia = hasMediaChanges
    ? mergeEntities(
        localPersistenceAdapter.readMedia(),
        incomingMedia,
        deletedMedia,
        fullSyncRemovedMedia,
      )
    : localPersistenceAdapter.readMedia();

  // Also strip deleted/unpublished categories & products from cached remote IDs
  incomingCatIds.forEach((id) => prevKnownCats.add(id));
  deletedCats.forEach((id) => prevKnownCats.delete(id));
  fullSyncRemovedCats.forEach((id) => prevKnownCats.delete(id));

  incomingProdIds.forEach((id) => prevKnownProds.add(id));
  deletedProds.forEach((id) => prevKnownProds.delete(id));
  fullSyncRemovedProds.forEach((id) => prevKnownProds.delete(id));

  incomingMediaIds.forEach((id) => prevKnownMedia.add(id));
  deletedMedia.forEach((id) => prevKnownMedia.delete(id));
  fullSyncRemovedMedia.forEach((id) => prevKnownMedia.delete(id));

  if (hasCategoryChanges) {
    localPersistenceAdapter.writeCategories(nextCats);
  }
  if (hasProductChanges) {
    localPersistenceAdapter.writeProducts(nextProds);
  }
  if (hasMediaChanges) {
    localPersistenceAdapter.writeMedia(nextMedia);
  }

  void persistCatalogSnapshotToNativeStorage({
    version: payload.version,
    syncedAt: Date.now(),
    categories: nextCats,
    products: nextProds,
    media: nextMedia,
  });

  const nextState: RemoteSyncState = {
    lastSyncVersion: payload.version,
    lastSyncedAt: Date.now(),
    lastError: null,
    isSyncing: false,
    knownRemoteCategoryIds: Array.from(prevKnownCats),
    knownRemoteProductIds: Array.from(prevKnownProds),
    knownRemoteMediaIds: Array.from(prevKnownMedia),
  };
  writeSyncMeta(nextState);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CATALOG_CHANGED_EVENT));
  }

  return nextState;
}

export async function pullCatalogSync(options?: { forceFull?: boolean }): Promise<RemoteSyncState> {
  if (!getApiBaseUrl()) {
    return readSyncMeta();
  }
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    const current = readSyncMeta();
    const sinceVersion = options?.forceFull ? 0 : current.lastSyncVersion;
    try {
      const payload = await remoteCatalogClient.syncCatalog(sinceVersion);
      return applySyncPayloadToLocalCache(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sync failed';
      const failedState: RemoteSyncState = {
        ...current,
        isSyncing: false,
        lastError: message,
      };
      writeSyncMeta(failedState);
      return failedState;
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}

// ── Offline Inquiry Queue ─────────────────────────────────────────────────────
export function readQueuedInquiries(): QueuedInquiryItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_INQUIRY_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedInquiryItem[]) : [];
  } catch {
    return [];
  }
}

function writeQueuedInquiries(items: QueuedInquiryItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(OFFLINE_INQUIRY_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage limits
  }
}

export async function flushOfflineInquiryQueue(): Promise<{ flushed: number; remaining: number }> {
  if (!getApiBaseUrl()) {
    const items = readQueuedInquiries();
    return { flushed: 0, remaining: items.length };
  }
  const items = readQueuedInquiries();
  const pending = items.filter((item) => item.status === 'pending_sync');
  if (pending.length === 0) return { flushed: 0, remaining: 0 };

  let flushed = 0;
  const stillPending: QueuedInquiryItem[] = [];
  for (const item of pending) {
    try {
      await remoteCatalogClient.submitInquiry({
        name: item.name,
        email: item.email,
        category: item.category,
        message: item.message,
        source: item.source,
        clientRequestId: item.clientRequestId,
      });
      flushed += 1;
    } catch {
      stillPending.push(item);
    }
  }
  writeQueuedInquiries(stillPending);
  return { flushed, remaining: stillPending.length };
}

export async function submitInquiryWithOfflineSupport(input: {
  name: string;
  email: string;
  category: string;
  message: string;
  source: 'web' | 'android';
}): Promise<{ status: 'synced' | 'pending_sync'; clientRequestId: string }> {
  const clientRequestId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  if (getApiBaseUrl()) {
    try {
      await remoteCatalogClient.submitInquiry({
        ...input,
        clientRequestId,
      });
      return { status: 'synced', clientRequestId };
    } catch {
      // Fall through cleanly to offline pending_sync queue
    }
  }

  const existing = readQueuedInquiries();
  writeQueuedInquiries([
    ...existing,
    {
      clientRequestId,
      ...input,
      createdAt: Date.now(),
      status: 'pending_sync',
    },
  ]);
  return { status: 'pending_sync', clientRequestId };
}

export function startCatalogAutoSync(intervalMs = 30_000): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let nextDelayMs = intervalMs;
  let syncTimeoutId = 0;
  let stopped = false;

  const clearScheduledSync = () => {
    if (syncTimeoutId) {
      window.clearTimeout(syncTimeoutId);
      syncTimeoutId = 0;
    }
  };

  const scheduleNextSync = (delayMs: number) => {
    clearScheduledSync();
    if (stopped || !getApiBaseUrl()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    syncTimeoutId = window.setTimeout(() => {
      syncTimeoutId = 0;
      void runSync();
    }, delayMs);
  };

  const runSync = async () => {
    if (stopped) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!getApiBaseUrl()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const prevVersion = readSyncMeta().lastSyncVersion;
    const nextState = await pullCatalogSync();
    await flushOfflineInquiryQueue();

    if (nextState.lastSyncVersion > prevVersion) {
      nextDelayMs = intervalMs;
    } else {
      nextDelayMs = Math.min(300_000, Math.round(nextDelayMs * 2));
    }
    scheduleNextSync(nextDelayMs);
  };

  // Defer startup snapshot hydration & network sync off critical first-paint frames
  const initialSyncTimer = window.setTimeout(() => {
    void readCatalogSnapshotFromNativeStorage().then((snapshot) => {
      if (!snapshot) return;
      const current = readSyncMeta();
      if (snapshot.version > current.lastSyncVersion) {
        localPersistenceAdapter.writeCategories(snapshot.categories);
        localPersistenceAdapter.writeProducts(snapshot.products);
        localPersistenceAdapter.writeMedia(snapshot.media);
        writeSyncMeta({
          ...current,
          lastSyncVersion: snapshot.version,
          lastSyncedAt: snapshot.syncedAt,
        });
      }
    });
    void runSync();
  }, 1500);

  const onResumeSync = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      clearScheduledSync();
      return;
    }
    nextDelayMs = intervalMs;
    void runSync();
  };

  window.addEventListener('online', onResumeSync);
  window.addEventListener('focus', onResumeSync);
  document.addEventListener('visibilitychange', onResumeSync);

  return () => {
    stopped = true;
    window.clearTimeout(initialSyncTimer);
    clearScheduledSync();
    window.removeEventListener('online', onResumeSync);
    window.removeEventListener('focus', onResumeSync);
    document.removeEventListener('visibilitychange', onResumeSync);
  };
}
