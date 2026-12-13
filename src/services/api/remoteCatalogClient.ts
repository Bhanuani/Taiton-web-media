import type {
  CategoryMediaRecord,
  CategoryRecord,
  ProductDocumentRecord,
  ProductFinishRecord,
  ProductRecord,
  ProductSpecItem,
} from '../../domain/catalogModels';

export type VisibilityStatus = 'published' | 'draft' | 'archived';

export interface RemoteCategoryDto extends CategoryRecord {
  visibility?: VisibilityStatus;
  version?: number;
  storageKey?: string | null;
}

export interface RemoteProductDto
  extends Omit<ProductRecord, 'pdfUrl' | 'subtitle' | 'model3dUrl' | 'availabilityLabel'> {
  subtitle?: string | null;
  model3dUrl?: string | null;
  availabilityLabel?: string | null;
  visibility?: VisibilityStatus;
  version?: number;
  pdfUrl?: string | null;
  documents?: ProductDocumentRecord[];
}

export interface RemoteMediaDto
  extends Omit<
    CategoryMediaRecord,
    'mediaType' | 'storageKey' | 'productId' | 'mimeType' | 'fileSize' | 'durationSeconds' | 'releaseYear'
  > {
  productId?: string | null;
  mediaType: 'image' | 'video' | 'pdf' | 'model3d';
  mimeType?: string | null;
  fileSize?: number | null;
  durationSeconds?: number | null;
  releaseYear?: number | null;
  storageKey?: string | null;
  visibility?: VisibilityStatus;
  version?: number;
}

export interface CatalogSyncPayload {
  version: number;
  previousSinceVersion: number;
  fullSync: boolean;
  serverTimeIso: string;
  categories: RemoteCategoryDto[];
  products: RemoteProductDto[];
  media: RemoteMediaDto[];
  deleted: {
    categories: string[];
    products: string[];
    media: string[];
  };
}

export interface AdminUserProfile {
  id: string;
  email: string;
  role: 'catalog_admin' | 'content_editor' | 'viewer';
}

export interface InquirySubmissionRecord {
  id: string;
  name: string;
  email: string;
  category: string;
  message: string;
  source: 'web' | 'android';
  clientRequestId?: string | null;
  status: 'new' | 'reviewed';
  createdAt: number;
}

export const API_URL_OVERRIDE_KEY = 'taiton_api_base_url_override';
const ADMIN_SESSION_STORAGE_KEY = 'taiton_admin_session_v1';
const MULTIPART_THRESHOLD_BYTES = 10 * 1024 * 1024; // 10 MB

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.localStorage) {
    const override = window.localStorage.getItem(API_URL_OVERRIDE_KEY)?.trim();
    if (override) return override.replace(/\/+$/, '');
  }
  const envUrl =
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_API_BASE_URL || '';
  return envUrl.trim().replace(/\/+$/, '');
}

export function setApiBaseUrlOverride(url: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) {
    window.localStorage.removeItem(API_URL_OVERRIDE_KEY);
  } else {
    window.localStorage.setItem(API_URL_OVERRIDE_KEY, clean);
  }
}

export function getStoredAdminSession(): { token: string; user: AdminUserProfile } | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; user?: AdminUserProfile };
    if (parsed?.token && parsed?.user?.email) {
      return { token: parsed.token, user: parsed.user };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearAdminSession(): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  }
}

function saveAdminSession(session: { token: string; user: AdminUserProfile }): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean; timeoutMs?: number } = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error('Backend API URL is not configured (set VITE_API_BASE_URL or override URL).');
  }

  const headers = new Headers(options.headers || {});
  if (options.requireAuth) {
    const session = getStoredAdminSession();
    if (!session?.token) {
      throw new Error('Admin session expired. Please sign in again.');
    }
    headers.set('Authorization', `Bearer ${session.token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
  if (options.signal) {
    options.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const text = await res.text();
    const json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    if (!res.ok) {
      if (res.status === 401 && options.requireAuth) {
        clearAdminSession();
      }
      throw new Error(
        typeof json.error === 'string' ? json.error : `Request failed (${res.status})`,
      );
    }
    return json as T;
  } finally {
    window.clearTimeout(timeout);
  }
}

function putBlobWithProgress(
  url: string,
  blob: Blob,
  headers: Record<string, string>,
  onProgress?: (loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal,
): Promise<{ eTag?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    Object.entries(headers).forEach(([k, v]) => {
      xhr.setRequestHeader(k, v);
    });

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(ev.loaded, ev.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const eTag = xhr.getResponseHeader('ETag') || xhr.getResponseHeader('etag') || undefined;
        resolve({ eTag });
      } else {
        reject(new Error(`Storage upload failed with HTTP ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading media binary.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    if (signal) {
      if (signal.aborted) {
        xhr.abort();
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.send(blob);
  });
}

export interface UploadProgressEvent {
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  stage: 'signing' | 'uploading' | 'completing';
}

export interface UploadedAssetResult {
  publicAssetUrl: string;
  objectKey: string;
  assetKind: 'image' | 'video' | 'pdf' | 'model3d';
  fileName: string;
  contentType: string;
  byteSize: number;
}

export interface SubmitQuotationPayload {
  clientRequestId: string;
  customerName: string;
  customerMobile: string;
  productId?: string | null;
  productName: string;
  productCode: string;
  productCategory: string;
  selectedFinish: string;
  estimatedQuantity: string;
  projectTimeline?: string;
  additionalNotes: string;
  source: 'web' | 'android';
}

export interface SubmitQuotationResponse {
  quotation: {
    id: string;
    whatsappStatus: string;
    whatsappMessageId?: string | null;
  };
  isDuplicate: boolean;
  whatsapp: {
    configured: boolean;
    attempted: boolean;
    sent: boolean;
    status: string;
    messageId: string | null;
    message: string;
  };
}

export const remoteCatalogClient = {
  isConfigured(): boolean {
    return Boolean(getApiBaseUrl());
  },

  async checkHealth(): Promise<{ ok: boolean; catalogVersion: number; storageProvider: string }> {
    return apiFetch('/api/v1/health', { timeoutMs: 8000 });
  },

  async submitQuotation(payload: SubmitQuotationPayload): Promise<SubmitQuotationResponse> {
    return apiFetch('/api/v1/quotations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async login(email: string, password: string): Promise<{ token: string; user: AdminUserProfile }> {
    const data = await apiFetch<{ token: string; user: AdminUserProfile }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    saveAdminSession(data);
    return data;
  },

  logout(): void {
    clearAdminSession();
  },

  async syncCatalog(sinceVersion = 0): Promise<CatalogSyncPayload> {
    return apiFetch(`/api/v1/catalog/sync?sinceVersion=${Math.max(0, Math.floor(sinceVersion))}`);
  },

  async fetchAdminCatalog(): Promise<{
    version: number;
    categories: RemoteCategoryDto[];
    products: RemoteProductDto[];
    media: RemoteMediaDto[];
  }> {
    return apiFetch('/api/v1/admin/catalog', { requireAuth: true });
  },

  async fetchAdminInquiries(): Promise<{ inquiries: InquirySubmissionRecord[] }> {
    return apiFetch('/api/v1/admin/inquiries', { requireAuth: true });
  },

  async submitInquiry(input: {
    name: string;
    email: string;
    category: string;
    message: string;
    source: 'web' | 'android';
    clientRequestId: string;
  }): Promise<{ inquiry: InquirySubmissionRecord }> {
    return apiFetch('/api/v1/inquiries', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async createCategory(input: Partial<RemoteCategoryDto> & { name: string }): Promise<RemoteCategoryDto> {
    const res = await apiFetch<{ category: RemoteCategoryDto }>('/api/v1/admin/categories', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(input),
    });
    return res.category;
  },

  async updateCategory(
    id: string,
    input: Partial<RemoteCategoryDto>,
  ): Promise<RemoteCategoryDto> {
    const res = await apiFetch<{ category: RemoteCategoryDto }>(
      `/api/v1/admin/categories/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify(input),
      },
    );
    return res.category;
  },

  async reorderCategories(orderedIds: string[]): Promise<RemoteCategoryDto[]> {
    const res = await apiFetch<{ categories: RemoteCategoryDto[] }>(
      '/api/v1/admin/categories/reorder',
      {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({ orderedIds }),
      },
    );
    return res.categories;
  },

  async deleteCategory(id: string): Promise<void> {
    await apiFetch(`/api/v1/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  async createProduct(
    input: Partial<RemoteProductDto> & {
      categoryId: string;
      title: string;
      thumbnail: string;
      finishes?: ProductFinishRecord[];
      specifications?: ProductSpecItem[];
    },
  ): Promise<RemoteProductDto> {
    const res = await apiFetch<{ product: RemoteProductDto }>('/api/v1/admin/products', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(input),
    });
    return res.product;
  },

  async updateProduct(id: string, input: Partial<RemoteProductDto>): Promise<RemoteProductDto> {
    const res = await apiFetch<{ product: RemoteProductDto }>(
      `/api/v1/admin/products/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify(input),
      },
    );
    return res.product;
  },

  async deleteProduct(id: string): Promise<void> {
    await apiFetch(`/api/v1/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  async createMedia(
    input: Partial<RemoteMediaDto> & {
      categoryId: string;
      title: string;
      mediaUrl: string;
      mediaType: 'image' | 'video' | 'pdf' | 'model3d';
    },
  ): Promise<RemoteMediaDto> {
    const res = await apiFetch<{ media: RemoteMediaDto }>('/api/v1/admin/media', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(input),
    });
    return res.media;
  },

  async updateMedia(id: string, input: Partial<RemoteMediaDto>): Promise<RemoteMediaDto> {
    const res = await apiFetch<{ media: RemoteMediaDto }>(
      `/api/v1/admin/media/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify(input),
      },
    );
    return res.media;
  },

  async deleteMedia(id: string): Promise<void> {
    await apiFetch(`/api/v1/admin/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  async uploadFile(params: {
    file: File;
    entityType: 'category' | 'product' | 'media';
    entityId: string;
    onProgress?: (event: UploadProgressEvent) => void;
    signal?: AbortSignal;
  }): Promise<UploadedAssetResult> {
    const { file, entityType, entityId, onProgress, signal } = params;
    const contentType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream');

    onProgress?.({ percent: 2, loadedBytes: 0, totalBytes: file.size, stage: 'signing' });

    if (file.size <= MULTIPART_THRESHOLD_BYTES) {
      const signed = await apiFetch<{
        assetKind: 'image' | 'video' | 'pdf' | 'model3d';
        uploadUrl: string;
        headers: Record<string, string>;
        publicAssetUrl: string;
        objectKey: string;
      }>('/api/v1/admin/uploads/presign', {
        method: 'POST',
        requireAuth: true,
        signal,
        body: JSON.stringify({
          entityType,
          entityId,
          fileName: file.name,
          contentType,
          byteSize: file.size,
        }),
      });

      await putBlobWithProgress(
        signed.uploadUrl,
        file,
        signed.headers || { 'Content-Type': contentType },
        (loaded, total) => {
          onProgress?.({
            percent: Math.min(99, Math.round((loaded / Math.max(1, total)) * 95) + 3),
            loadedBytes: loaded,
            totalBytes: total,
            stage: 'uploading',
          });
        },
        signal,
      );

      onProgress?.({
        percent: 100,
        loadedBytes: file.size,
        totalBytes: file.size,
        stage: 'completing',
      });

      return {
        publicAssetUrl: signed.publicAssetUrl,
        objectKey: signed.objectKey,
        assetKind: signed.assetKind,
        fileName: file.name,
        contentType,
        byteSize: file.size,
      };
    }

    // Multipart upload for large 1080p videos & GLB assets
    const init = await apiFetch<{
      uploadId: string;
      objectKey: string;
      publicAssetUrl: string;
      partSizeBytes: number;
    }>('/api/v1/admin/uploads/multipart/init', {
      method: 'POST',
      requireAuth: true,
      signal,
      body: JSON.stringify({
        entityType,
        entityId,
        fileName: file.name,
        contentType,
        byteSize: file.size,
      }),
    });

    const partSize = Math.max(5 * 1024 * 1024, init.partSizeBytes || 5 * 1024 * 1024);
    const totalParts = Math.ceil(file.size / partSize);
    const completedParts: Array<{ partNumber: number; eTag: string }> = [];
    let uploadedBeforePart = 0;

    try {
      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        const start = (partNumber - 1) * partSize;
        const end = Math.min(file.size, start + partSize);
        const chunk = file.slice(start, end);

        const { uploadUrl } = await apiFetch<{ uploadUrl: string }>(
          '/api/v1/admin/uploads/multipart/part-url',
          {
            method: 'POST',
            requireAuth: true,
            signal,
            body: JSON.stringify({
              uploadId: init.uploadId,
              objectKey: init.objectKey,
              partNumber,
            }),
          },
        );

        const { eTag } = await putBlobWithProgress(
          uploadUrl,
          chunk,
          {},
          (loaded) => {
            const totalLoaded = uploadedBeforePart + loaded;
            onProgress?.({
              percent: Math.min(98, Math.round((totalLoaded / file.size) * 95) + 3),
              loadedBytes: totalLoaded,
              totalBytes: file.size,
              stage: 'uploading',
            });
          },
          signal,
        );

        uploadedBeforePart += chunk.size;
        completedParts.push({
          partNumber,
          eTag: eTag || `"part-${partNumber}"`,
        });
      }

      onProgress?.({
        percent: 99,
        loadedBytes: file.size,
        totalBytes: file.size,
        stage: 'completing',
      });

      await apiFetch('/api/v1/admin/uploads/multipart/complete', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          uploadId: init.uploadId,
          objectKey: init.objectKey,
          parts: completedParts,
        }),
      });

      onProgress?.({
        percent: 100,
        loadedBytes: file.size,
        totalBytes: file.size,
        stage: 'completing',
      });

      return {
        publicAssetUrl: init.publicAssetUrl,
        objectKey: init.objectKey,
        assetKind: contentType.startsWith('video/') ? 'video' : 'model3d',
        fileName: file.name,
        contentType,
        byteSize: file.size,
      };
    } catch (err) {
      await apiFetch('/api/v1/admin/uploads/multipart/abort', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          uploadId: init.uploadId,
          objectKey: init.objectKey,
        }),
      }).catch(() => {});
      throw err;
    }
  },
};
