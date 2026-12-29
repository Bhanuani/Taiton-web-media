import type { ProductFinishRecord } from '../domain/catalogModels';
import { OFFICIAL_FINISH_META } from '../data/productPricingCatalogue';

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

  if (code === 'ANO-MB' || code === 'BM' || code === 'BLACK' || id.includes('matte-black')) {
    return 'brightness(0.56) contrast(1.28) saturate(0.15)';
  }
  if (
    code === 'PVD-BB' ||
    code === 'GP' ||
    code === 'BG' ||
    code === 'GM' ||
    code === 'AB' ||
    id.includes('brushed-brass')
  ) {
    return 'sepia(0.75) saturate(1.75) hue-rotate(-8deg) brightness(0.96) contrast(1.06)';
  }
  if (
    code === 'PVD-BZ' ||
    code === 'RGP' ||
    code === 'RG' ||
    code === 'CHM' ||
    code === 'CGP' ||
    code === 'COFFEE' ||
    id.includes('smoked-bronze')
  ) {
    return 'sepia(0.82) saturate(1.45) hue-rotate(-18deg) brightness(0.76) contrast(1.12)';
  }
  if (code === 'GRY' || code === 'GREY') {
    return 'brightness(0.78) contrast(1.14) saturate(0.22)';
  }
  if (code === 'PSS' || code === 'CP' || code === 'P/S') {
    return 'brightness(1.06) contrast(1.10) saturate(0.88)';
  }
  if (
    code === 'SSS-316' ||
    code === 'SSS' ||
    code === 'SILVER' ||
    code === 'MILL' ||
    id.includes('satin-steel')
  ) {
    return 'brightness(1.02) contrast(1.04) saturate(0.82)';
  }
  return undefined;
}

export function getFinishDotHex(finishCode?: string): string {
  const code = (finishCode || '').trim();
  if (code === 'ANO-MB') return '#2A2726';
  if (code === 'PVD-BB') return '#D8963C';
  if (code === 'PVD-BZ') return '#A85C32';
  if (OFFICIAL_FINISH_META[code]) return OFFICIAL_FINISH_META[code].dotHex;
  const upper = code.toUpperCase();
  if (OFFICIAL_FINISH_META[upper]) return OFFICIAL_FINISH_META[upper].dotHex;
  return '#D9DCE0';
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
  const hasDedicatedThumb = Boolean(
    finish.thumbnail &&
      !finish.thumbnail.startsWith('data:image/svg+xml') &&
      finish.thumbnail !== productImageFallback &&
      (!finish.image || finish.image !== productImageFallback || finish.thumbnail !== finish.image),
  );
  const hasDedicatedImage =
    hasDedicatedThumb || (Boolean(finish.image) && finish.image !== productImageFallback);

  return { rawUrl, hasDedicatedImage };
}
