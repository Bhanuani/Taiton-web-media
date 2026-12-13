import type { CategoryMediaRecord, CategoryRecord, ProductRecord } from '../../domain/catalogModels';
import type { CategoryRepository, MediaRepository, ProductRepository } from '../../repositories/contracts';

/**
 * Clean GCP Cloud / Admin API boundary contracts (not connected yet).
 * Zero secrets, zero live GCP/Firebase/Supabase connections, zero network calls.
 * When TAITON moves from local storage to Cloud Run + Cloud SQL / Firestore + GCS,
 * implement these repository adapters and inject them into CategoryService & MediaService.
 */
export interface CloudApiClientConfig {
  baseUrl: string;
  region?: string;
  timeoutMs?: number;
}

export interface AdminAuthContext {
  adminUserId: string;
  role: 'catalog_admin' | 'content_editor';
  bearerTokenProvider: () => Promise<string>;
}

export interface SignedUploadUrlRequest {
  entityType: 'category' | 'media' | 'product';
  entityId: string;
  fileName: string;
  contentType: string;
  byteSize: number;
}

export interface SignedUploadUrlResponse {
  uploadUrl: string;
  publicAssetUrl: string;
  objectKey: string;
  expiresAtIso: string;
}

export interface CloudCatalogTransport {
  readonly isConfigured: false;
  requestSignedImageUpload(
    req: SignedUploadUrlRequest,
    auth: AdminAuthContext,
  ): Promise<SignedUploadUrlResponse>;
  fetchRemoteCatalogSnapshot(): Promise<{
    categories: CategoryRecord[];
    media: CategoryMediaRecord[];
    products: ProductRecord[];
    syncedAtIso: string;
  }>;
}

export interface CloudRepositoryBundle {
  categoryRepository: CategoryRepository;
  mediaRepository: MediaRepository;
  productRepository: ProductRepository;
}

/**
 * Unconfigured placeholder boundary: safely throws clear diagnostic errors if invoked
 * before a real GCP backend adapter is wired in.
 */
export const unconfiguredCloudCatalogTransport: CloudCatalogTransport = {
  isConfigured: false,
  async requestSignedImageUpload() {
    throw new Error(
      'Cloud upload transport is not configured. Configure CloudCatalogTransport with a backend endpoint before uploading.',
    );
  },
  async fetchRemoteCatalogSnapshot() {
    throw new Error(
      'Remote cloud catalog sync is not configured. App is operating on local storage.',
    );
  },
};
