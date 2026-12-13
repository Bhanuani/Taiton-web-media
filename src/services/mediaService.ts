import type {
  CategoryMediaRecord,
  CreateMediaInput,
  CreateProductInput,
  ProductRecord,
  ReplaceProductFinishesInput,
  ReplaceProductImagesInput,
  ReplaceProductModelInput,
  UpdateMediaInput,
  UpdateProductInput,
} from '../domain/catalogModels';
import type {
  CategoryRepository,
  MediaRepository,
  ProductRepository,
  RepositoryQueryOptions,
} from '../repositories/contracts';
import { localCategoryRepository } from '../repositories/localCategoryRepository';
import { localMediaRepository } from '../repositories/localMediaRepository';
import { localProductRepository } from '../repositories/localProductRepository';
import {
  buildFinishSwatchSvg,
  imageStorageAdapter,
  type ImageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from './storage/imageStorageAdapter';

const CACHED_FINISH_SWATCHES = {
  brushedBrass: buildFinishSwatchSvg({
    finishName: 'Brushed Brass',
    code: 'PVD-BB',
    baseDark: '#3A2410',
    highlightLight: '#D8963C',
    edgeWarm: '#8C531E',
  }),
  matteBlack: buildFinishSwatchSvg({
    finishName: 'Matte Obsidian',
    code: 'ANO-MB',
    baseDark: '#0D0D0F',
    highlightLight: '#333134',
    edgeWarm: '#1E1B19',
  }),
  satinSteel: buildFinishSwatchSvg({
    finishName: 'Satin Steel',
    code: 'SSS-316',
    baseDark: '#26292E',
    highlightLight: '#9FA6B0',
    edgeWarm: '#565D66',
  }),
} as const;

export class MediaService {
  constructor(
    private readonly mediaRepository: MediaRepository,
    private readonly productRepository: ProductRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly storage: ImageStorageAdapter,
  ) {}

  private hydrateMedia(item: CategoryMediaRecord): CategoryMediaRecord {
    return {
      ...item,
      thumbnail: this.storage.resolveImageUrl(item.thumbnail, SAFE_FALLBACK_PLACEHOLDER),
      mediaUrl: this.storage.resolveImageUrl(item.mediaUrl, item.thumbnail),
    };
  }

  private hydrateProduct(item: ProductRecord): ProductRecord {
    const thumb = this.storage.resolveImageUrl(item.thumbnail, SAFE_FALLBACK_PLACEHOLDER);
    const media = this.storage.resolveImageUrl(item.mediaUrl, thumb);
    const hydratedImages =
      item.images && item.images.length > 0
        ? item.images.map((src) => this.storage.resolveImageUrl(src, media))
        : [media];
    const rawFinishes =
      item.finishes && item.finishes.length > 0
        ? item.finishes
        : [
            {
              id: 'finish-brushed-brass',
              name: 'Brushed Brass PVD',
              code: 'PVD-BB',
              thumbnail: CACHED_FINISH_SWATCHES.brushedBrass,
              image: media,
              isPlaceholder: item.isPlaceholder,
            },
            {
              id: 'finish-matte-black',
              name: 'Matte Obsidian Black',
              code: 'ANO-MB',
              thumbnail: CACHED_FINISH_SWATCHES.matteBlack,
              image: media,
              isPlaceholder: item.isPlaceholder,
            },
            {
              id: 'finish-satin-steel',
              name: 'Satin Stainless 316L',
              code: 'SSS-316',
              thumbnail: CACHED_FINISH_SWATCHES.satinSteel,
              image: media,
              isPlaceholder: item.isPlaceholder,
            },
          ];

    const hydratedFinishes = rawFinishes.map((finish) => ({
      ...finish,
      thumbnail: this.storage.resolveImageUrl(finish.thumbnail, thumb),
      image: this.storage.resolveImageUrl(finish.image, media),
    }));

    const hydratedFrames =
      item.frames360 && item.frames360.length > 0
        ? item.frames360.map((src) => this.storage.resolveImageUrl(src, media))
        : undefined;

    return {
      ...item,
      productCode: item.productCode || item.title,
      thumbnail: thumb,
      mediaUrl: media,
      images: hydratedImages,
      finishes: hydratedFinishes,
      frames360: hydratedFrames,
      specifications:
        item.specifications && item.specifications.length > 0
          ? item.specifications
          : [
              { label: 'Category', value: item.categoryId },
              { label: 'Finishes', value: `${hydratedFinishes.length} Surface Finishes` },
            ],
    };
  }

  getAllMedia(options?: RepositoryQueryOptions): CategoryMediaRecord[] {
    return this.mediaRepository.getAll(options).map((item) => this.hydrateMedia(item));
  }

  getMediaByCategory(
    categoryId: string,
    options?: RepositoryQueryOptions,
  ): CategoryMediaRecord[] {
    return this.mediaRepository
      .getByCategory(categoryId, options)
      .map((item) => this.hydrateMedia(item));
  }

  addMedia(input: CreateMediaInput): CategoryMediaRecord {
    return this.hydrateMedia(this.mediaRepository.add(input));
  }

  updateMedia(id: string, input: UpdateMediaInput): CategoryMediaRecord {
    return this.hydrateMedia(this.mediaRepository.update(id, input));
  }

  deleteMedia(id: string): boolean {
    return this.mediaRepository.delete(id);
  }

  /**
   * Returns Shop discovery products filtered to active categories automatically
   * so deactivating or deleting a category removes its cards from Shop immediately.
   */
  getActiveShopProducts(categoryId?: string): ProductRecord[] {
    const activeCategoryIds = new Set(
      this.categoryRepository.getAll({ includeInactive: false }).map((cat) => cat.id),
    );
    const baseProducts = categoryId
      ? this.productRepository.getByCategory(categoryId, { includeInactive: false })
      : this.productRepository.getAll({ includeInactive: false });

    return baseProducts
      .filter((product) => activeCategoryIds.has(product.categoryId))
      .map((product) => this.hydrateProduct(product));
  }

  getAllProducts(options?: RepositoryQueryOptions): ProductRecord[] {
    return this.productRepository.getAll(options).map((item) => this.hydrateProduct(item));
  }

  getProductById(id: string): ProductRecord | null {
    const found = this.productRepository.getById?.(id) ??
      this.productRepository.getAll({ includeInactive: true }).find((p) => p.id === id) ??
      null;
    return found ? this.hydrateProduct(found) : null;
  }

  addProduct(input: CreateProductInput): ProductRecord {
    return this.hydrateProduct(this.productRepository.add(input));
  }

  updateProduct(id: string, input: UpdateProductInput): ProductRecord {
    return this.hydrateProduct(this.productRepository.update(id, input));
  }

  replaceProductImages(id: string, images: ReplaceProductImagesInput): ProductRecord {
    if (this.productRepository.replaceImages) {
      return this.hydrateProduct(this.productRepository.replaceImages(id, images));
    }
    return this.updateProduct(id, {
      thumbnail: images.thumbnail,
      mediaUrl: images.mediaUrl,
      images: images.images,
      frames360: images.frames360,
      isPlaceholder: images.isPlaceholder,
    });
  }

  replaceProductFinishes(id: string, input: ReplaceProductFinishesInput): ProductRecord {
    if (this.productRepository.replaceFinishes) {
      return this.hydrateProduct(this.productRepository.replaceFinishes(id, input));
    }
    return this.updateProduct(id, { finishes: input.finishes });
  }

  replaceProductModel3D(id: string, input: ReplaceProductModelInput): ProductRecord {
    if (this.productRepository.replaceModel3D) {
      return this.hydrateProduct(this.productRepository.replaceModel3D(id, input));
    }
    return this.updateProduct(id, {
      model3dUrl: input.model3dUrl,
      frames360: input.frames360,
    });
  }

  deleteProduct(id: string): boolean {
    return this.productRepository.delete(id);
  }
}

export const mediaService = new MediaService(
  localMediaRepository,
  localProductRepository,
  localCategoryRepository,
  imageStorageAdapter,
);
