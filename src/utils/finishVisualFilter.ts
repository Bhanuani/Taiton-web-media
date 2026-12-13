import type { ProductFinishRecord } from '../domain/catalogModels';

/**
 * Computes consistent finish tonal filter when all finishes of a product share a single base photo.
 * Returns undefined whenever a dedicated finish photo is available.
 */
export function getFinishVisualFilter(
  finishId?: string,
  finishCode?: string,
  hasDedicatedImage = false,
): string | undefined {
  if (hasDedicatedImage) return undefined;
  const id = (finishId || '').toLowerCase();
  const code = (finishCode || '').toUpperCase();

  if (code === 'ANO-MB' || id.includes('matte-black')) {
    return 'brightness(0.56) contrast(1.28) saturate(0.15)';
  }
  if (code === 'PVD-BB' || id.includes('brushed-brass')) {
    return 'sepia(0.75) saturate(1.75) hue-rotate(-8deg) brightness(0.96) contrast(1.06)';
  }
  if (code === 'PVD-BZ' || id.includes('smoked-bronze')) {
    return 'sepia(0.82) saturate(1.45) hue-rotate(-18deg) brightness(0.76) contrast(1.12)';
  }
  if (code === 'SSS-316' || id.includes('satin-steel')) {
    return 'brightness(1.02) contrast(1.04) saturate(0.82)';
  }
  return undefined;
}

/**
 * Picks the real product photo for a finish thumbnail rather than flat SVG metallic swatches.
 */
export function resolveProductFinishThumbRawUrl(
  finish: ProductFinishRecord,
  productImageFallback: string,
): { rawUrl: string; hasDedicatedImage: boolean } {
  const finishPhoto =
    finish.thumbnail && !finish.thumbnail.startsWith('data:image/svg+xml')
      ? finish.thumbnail
      : finish.image;
  const rawUrl = finishPhoto || productImageFallback;
  const hasDedicatedImage =
    Boolean(finish.thumbnail && !finish.thumbnail.startsWith('data:image/svg+xml')) ||
    (Boolean(finish.image) && finish.image !== productImageFallback);

  return { rawUrl, hasDedicatedImage };
}
