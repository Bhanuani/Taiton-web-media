import type { CategoryRecord } from '../domain/catalogModels';
import catAllSystemsFull from '../assets/categories/all-systems.jpg';
import catDoorsPivotsFull from '../assets/categories/doors-pivots.jpg';
import catPartitionsFull from '../assets/categories/partitions.jpg';
import catProfilesGlassFull from '../assets/categories/profiles-glass.jpg';
import catShowerEnclosuresFull from '../assets/categories/shower-enclosures.jpg';

import catAllSystemsThumb from '../assets/categories/thumbs/all-systems-thumb.webp';
import catDoorsPivotsThumb from '../assets/categories/thumbs/doors-pivots-thumb.webp';
import catPartitionsThumb from '../assets/categories/thumbs/partitions-thumb.webp';
import catProfilesGlassThumb from '../assets/categories/thumbs/profiles-glass-thumb.webp';
import catShowerEnclosuresThumb from '../assets/categories/thumbs/shower-enclosures-thumb.webp';

// Shop-only 3D category icons converted cleanly from the 9 supplied assets
// (Hinges keeps its existing Shop placeholder until 4. Hinges.png is provided).
import shopGlassDoorIcon from '../assets/categories/thumbs/glass-door-fittings-thumb.webp';
import shopShowerCubicleIcon from '../assets/categories/thumbs/shower-cubicle-fittings-thumb.webp';
import shopDoorControlIcon from '../assets/categories/thumbs/door-control-hardware-thumb.webp';
import shopAutoSensorIcon from '../assets/categories/thumbs/automatic-sensor-doors-thumb.webp';
import shopRfidLocksIcon from '../assets/categories/thumbs/rfid-card-locks-thumb.webp';
import shopTavicIcon from '../assets/categories/thumbs/tavic-thumb.webp';
import shopOfficePartitionIcon from '../assets/categories/thumbs/office-partition-thumb.webp';
import shopRailingsIcon from '../assets/categories/thumbs/railings-thumb.webp';
import shop5dEmbossedIcon from '../assets/categories/thumbs/5d-embossed-glass-thumb.webp';

import {
  imageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';

/** Categories whose supplied original Shop icon has a solid black (#020202) background. */
const DARK_STUDIO_CATEGORY_IDS = new Set([
  'office-partition',
  '5d-embossed-glass-printing',
]);

export function isDarkStudioCategory(categoryId: string | undefined): boolean {
  return Boolean(categoryId && DARK_STUDIO_CATEGORY_IDS.has(categoryId));
}

/**
 * Supplied 3D category icon mapping used ONLY inside the Shop section Categories area
 * (Collections grid & Shop/Category filter pills). Home page never reads this map.
 */
const SHOP_CATEGORY_ICON_BY_ID = new Map<string, string>([
  ['glass-door-fittings', shopGlassDoorIcon],
  ['shower-cubicle-fittings', shopShowerCubicleIcon],
  ['door-control-hardware', shopDoorControlIcon],
  // 'hinges': intentionally omitted until 4. Hinges.png is provided
  ['automatic-sensor-doors', shopAutoSensorIcon],
  ['rfid-card-locks-digital-locks', shopRfidLocksIcon],
  ['tavic', shopTavicIcon],
  ['office-partition', shopOfficePartitionIcon],
  ['railing', shopRailingsIcon],
  ['5d-embossed-glass-printing', shop5dEmbossedIcon],
]);

export function hasShopCategoryIcon(categoryId: string | undefined): boolean {
  return Boolean(categoryId && SHOP_CATEGORY_ICON_BY_ID.has(categoryId));
}

const EXACT_THUMB_MAP = new Map<string, string>([
  [catAllSystemsFull, catAllSystemsThumb],
  [catDoorsPivotsFull, catDoorsPivotsThumb],
  [catPartitionsFull, catPartitionsThumb],
  [catProfilesGlassFull, catProfilesGlassThumb],
  [catShowerEnclosuresFull, catShowerEnclosuresThumb],
]);

const STEM_THUMB_ENTRIES: Array<[RegExp, string]> = [
  [/\/all-systems(?:-[^/.]+)?\.jpg(?:[?#]|$)/i, catAllSystemsThumb],
  [/\/doors-pivots(?:-[^/.]+)?\.jpg(?:[?#]|$)/i, catDoorsPivotsThumb],
  [/\/partitions(?:-[^/.]+)?\.jpg(?:[?#]|$)/i, catPartitionsThumb],
  [/\/profiles-glass(?:-[^/.]+)?\.jpg(?:[?#]|$)/i, catProfilesGlassThumb],
  [/\/shower-enclosures(?:-[^/.]+)?\.jpg(?:[?#]|$)/i, catShowerEnclosuresThumb],
];

const BUILT_IN_SEED_URL_RE =
  /(?:all-systems|doors-pivots|partitions|profiles-glass|shower-enclosures)(?:-[^.]+)?\.jpg/i;

function isBuiltInOrEmptyCategoryRaw(rawUrl: string | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return true;
  if (
    rawUrl.startsWith('data:image/svg+xml') &&
    (rawUrl.includes('DUMMY%20PLACEHOLDER') || rawUrl.includes('DUMMY PLACEHOLDER'))
  ) {
    return true;
  }
  return BUILT_IN_SEED_URL_RE.test(rawUrl) || EXACT_THUMB_MAP.has(rawUrl);
}

/**
 * Resolves a Shop category icon for the Shop section only.
 * Preserves user-customized category icons and keeps unmapped categories (including Hinges)
 * on their existing Shop placeholder/thumbnail.
 */
export function resolveShopCategoryIcon(
  category: Pick<CategoryRecord, 'id' | 'image' | 'thumbnail'>,
  fallback = SAFE_FALLBACK_PLACEHOLDER,
  preferredField: 'image' | 'thumbnail' = 'image',
): string {
  const shopIcon = SHOP_CATEGORY_ICON_BY_ID.get(category.id);
  const rawPreferred =
    preferredField === 'thumbnail'
      ? category.thumbnail || category.image
      : category.image || category.thumbnail;

  if (shopIcon && isBuiltInOrEmptyCategoryRaw(rawPreferred)) {
    return shopIcon;
  }

  return resolveCategoryMiniThumb(rawPreferred, fallback);
}

/**
 * Resolves a lightweight bundled WebP mini-thumbnail (160x160, ~2-4KB) for small
 * category pills and collection tiles when available, avoiding 896x1200/1200x1200
 * JPEG synchronous decodes during cold first Shop opening.
 */
export function resolveCategoryMiniThumb(
  rawUrl: string | undefined,
  fallback = SAFE_FALLBACK_PLACEHOLDER,
): string {
  const resolved = imageStorageAdapter.resolveImageUrl(rawUrl, fallback);
  const exact = EXACT_THUMB_MAP.get(resolved);
  if (exact) return exact;
  for (const [re, thumb] of STEM_THUMB_ENTRIES) {
    if (re.test(resolved)) return thumb;
  }
  return resolved;
}
