import type { HomepageCategory } from '../data/homepageCatalog';

/**
 * Abstract image reference supporting bundled local assets, generated SVG/data placeholders,
 * or future cloud storage URLs without hardcoding paths in UI components.
 */
export interface ImageAssetRef {
  url: string;
  alt: string;
  storageKey?: string;
  isPlaceholder?: boolean;
}

export interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Primary display image URL (kept synced cleanly with imageRef when replaced) */
  image: string;
  thumbnail: string;
  bannerImage: string;
  imageRef?: ImageAssetRef;
  accentColor: string;
  /** Studio backdrop theme reference */
  filterGroup: Exclude<HomepageCategory, 'all'>;
  sortOrder: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export type CatalogMediaType = 'image' | 'video' | 'pdf' | 'model3d';

export interface CategoryMediaRecord {
  id: string;
  categoryId: string;
  productId?: string;
  title: string;
  description: string;
  thumbnail: string;
  mediaUrl: string;
  mediaType: CatalogMediaType;
  mimeType?: string;
  fileSize?: number;
  durationSeconds?: number;
  releaseYear?: number;
  previewTime?: number;
  filename?: string;
  storageKey?: string;
  isPlaceholder?: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ShopCardAspect = 'tall' | 'portrait' | 'square';

export type ProductAvailability =
  | 'in_stock'
  | 'made_to_order'
  | 'sample_only'
  | 'unavailable';

export interface ProductFinishRecord {
  id: string;
  name: string;
  code?: string;
  /** Selectable thumbnail showing actual surface finish texture/photo (never a generic colour dot) */
  thumbnail: string;
  /** Main product image displayed when this finish is selected */
  image: string;
  isPlaceholder?: boolean;
}

export interface ProductSpecItem {
  label: string;
  value: string;
}

export interface ProductDocumentRecord {
  id: string;
  title: string;
  url: string;
  fileSize?: number;
  mimeType?: string;
}

export interface ProductRecord {
  id: string;
  categoryId: string;
  productCode: string;
  title: string;
  subtitle?: string;
  description: string;
  thumbnail: string;
  mediaUrl: string;
  /** Optional multi-image gallery supporting future high-res TAITON photography swaps */
  images?: string[];
  /** Selectable colour/finish gallery with surface imagery and linked product preview */
  finishes?: ProductFinishRecord[];
  specifications?: ProductSpecItem[];
  /** Optional multi-frame sequence for image-based 360-degree turntable viewing */
  frames360?: string[];
  /** Optional GLB/GLTF 3D model URL rendered via Three.js / React Three Fiber when provided */
  model3dUrl?: string;
  /** Optional product technical specification PDF & downloadable documents */
  pdfUrl?: string;
  documents?: ProductDocumentRecord[];
  availability?: ProductAvailability;
  availabilityLabel?: string;
  mediaType: CatalogMediaType;
  aspectHint: ShopCardAspect;
  isPlaceholder: boolean;
  /** Internal provenance metadata from imported official TAITON PDF catalogues */
  sourceCatalogue?: string;
  sourcePage?: number;
  needsManualReview?: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CreateCategoryInput {
  id?: string;
  slug?: string;
  name: string;
  description?: string;
  image: string;
  thumbnail?: string;
  bannerImage?: string;
  accentColor?: string;
  filterGroup?: Exclude<HomepageCategory, 'all'>;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateCategoryInput {
  slug?: string;
  name?: string;
  description?: string;
  accentColor?: string;
  filterGroup?: Exclude<HomepageCategory, 'all'>;
  sortOrder?: number;
  isActive?: boolean;
}

export interface ReplaceCategoryImagesInput {
  image?: string;
  thumbnail?: string;
  bannerImage?: string;
  storageKey?: string;
  isPlaceholder?: boolean;
}

export interface CreateMediaInput {
  id?: string;
  categoryId: string;
  title: string;
  description?: string;
  thumbnail: string;
  mediaUrl: string;
  mediaType: CatalogMediaType;
  previewTime?: number;
  filename?: string;
  isPlaceholder?: boolean;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateMediaInput {
  categoryId?: string;
  title?: string;
  description?: string;
  thumbnail?: string;
  mediaUrl?: string;
  mediaType?: CatalogMediaType;
  isPlaceholder?: boolean;
  sortOrder?: number;
  isActive?: boolean;
}

export interface CreateProductInput {
  id?: string;
  categoryId: string;
  productCode?: string;
  title: string;
  subtitle?: string;
  description?: string;
  thumbnail: string;
  mediaUrl?: string;
  images?: string[];
  finishes?: ProductFinishRecord[];
  specifications?: ProductSpecItem[];
  frames360?: string[];
  model3dUrl?: string;
  availability?: ProductAvailability;
  availabilityLabel?: string;
  mediaType?: CatalogMediaType;
  aspectHint?: ShopCardAspect;
  isPlaceholder?: boolean;
  sourceCatalogue?: string;
  sourcePage?: number;
  needsManualReview?: boolean;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateProductInput {
  categoryId?: string;
  productCode?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  thumbnail?: string;
  mediaUrl?: string;
  images?: string[];
  finishes?: ProductFinishRecord[];
  specifications?: ProductSpecItem[];
  frames360?: string[];
  model3dUrl?: string;
  availability?: ProductAvailability;
  availabilityLabel?: string;
  aspectHint?: ShopCardAspect;
  isPlaceholder?: boolean;
  sourceCatalogue?: string;
  sourcePage?: number;
  needsManualReview?: boolean;
  sortOrder?: number;
  isActive?: boolean;
}

export interface ReplaceProductImagesInput {
  thumbnail?: string;
  mediaUrl?: string;
  images?: string[];
  frames360?: string[];
  isPlaceholder?: boolean;
}

export interface ReplaceProductFinishesInput {
  finishes: ProductFinishRecord[];
}

export interface ReplaceProductModelInput {
  model3dUrl?: string;
  frames360?: string[];
}
