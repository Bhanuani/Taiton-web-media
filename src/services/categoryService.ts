import type {
  CategoryRecord,
  CreateCategoryInput,
  ReplaceCategoryImagesInput,
  UpdateCategoryInput,
} from '../domain/catalogModels';
import type { CategoryRepository, RepositoryQueryOptions } from '../repositories/contracts';
import { localCategoryRepository } from '../repositories/localCategoryRepository';
import {
  imageStorageAdapter,
  type ImageStorageAdapter,
  SAFE_FALLBACK_PLACEHOLDER,
} from './storage/imageStorageAdapter';

export class CategoryService {
  constructor(
    private readonly repository: CategoryRepository,
    private readonly storage: ImageStorageAdapter,
  ) {}

  private hydrateCategory(cat: CategoryRecord): CategoryRecord {
    const resolvedImage = this.storage.resolveImageUrl(cat.image, SAFE_FALLBACK_PLACEHOLDER);
    const resolvedThumb = this.storage.resolveImageUrl(cat.thumbnail, resolvedImage);
    const resolvedBanner = this.storage.resolveImageUrl(cat.bannerImage, resolvedImage);

    return {
      ...cat,
      image: resolvedImage,
      thumbnail: resolvedThumb,
      bannerImage: resolvedBanner,
      imageRef: cat.imageRef
        ? {
            ...cat.imageRef,
            url: this.storage.resolveImageUrl(cat.imageRef.url, resolvedImage),
          }
        : {
            url: resolvedImage,
            alt: cat.name,
          },
    };
  }

  getAllCategories(options?: RepositoryQueryOptions): CategoryRecord[] {
    return this.repository.getAll(options).map((cat) => this.hydrateCategory(cat));
  }

  getActiveCategories(): CategoryRecord[] {
    return this.getAllCategories({ includeInactive: false });
  }

  getCategoryById(id: string): CategoryRecord | null {
    const found = this.repository.getById(id);
    return found ? this.hydrateCategory(found) : null;
  }

  getCategoryBySlug(slug: string): CategoryRecord | null {
    const found = this.repository.getBySlug(slug);
    return found ? this.hydrateCategory(found) : null;
  }

  addCategory(input: CreateCategoryInput): CategoryRecord {
    return this.hydrateCategory(this.repository.add(input));
  }

  updateCategory(id: string, input: UpdateCategoryInput): CategoryRecord {
    return this.hydrateCategory(this.repository.update(id, input));
  }

  replaceCategoryImages(id: string, images: ReplaceCategoryImagesInput): CategoryRecord {
    return this.hydrateCategory(this.repository.replaceImages(id, images));
  }

  reorderCategories(orderedIds: string[]): CategoryRecord[] {
    return this.repository.reorder(orderedIds).map((cat) => this.hydrateCategory(cat));
  }

  setCategoryActive(id: string, isActive: boolean): CategoryRecord {
    return this.hydrateCategory(this.repository.setActive(id, isActive));
  }

  deleteCategory(id: string): boolean {
    return this.repository.delete(id);
  }
}

export const categoryService = new CategoryService(
  localCategoryRepository,
  imageStorageAdapter,
);
