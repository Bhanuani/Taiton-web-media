import type { ProductRecord } from '../domain/catalogModels';
import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';

let detailChunkPreloaded = false;
const prewarmedImageUrls = new Set<string>();

/**
 * Warms the lazy ProductDetailScreen JS chunk and decodes the selected product's
 * high-resolution hero image immediately on card tap so handoff never stalls on frame decode.
 */
export function preloadProductTransitionTarget(product: ProductRecord | null | undefined): void {
  if (!detailChunkPreloaded) {
    detailChunkPreloaded = true;
    void import('../components/ProductDetailScreen');
  }
  if (!product || typeof window === 'undefined') return;

  const rawPrimary = product.mediaUrl || product.thumbnail;
  const primaryUrl = imageStorageAdapter.resolveImageUrl(rawPrimary, SAFE_FALLBACK_PLACEHOLDER);
  if (primaryUrl && primaryUrl !== SAFE_FALLBACK_PLACEHOLDER && !prewarmedImageUrls.has(primaryUrl)) {
    prewarmedImageUrls.add(primaryUrl);
    const img = new window.Image();
    img.decoding = 'async';
    img.src = primaryUrl;
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => {});
    }
  }
}
