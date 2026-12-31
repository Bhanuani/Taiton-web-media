import type {
  CreateProductInput,
  ProductRecord,
  ReplaceProductFinishesInput,
  ReplaceProductImagesInput,
  ReplaceProductModelInput,
  UpdateProductInput,
} from '../domain/catalogModels';
import type { ProductRepository, RepositoryQueryOptions } from './contracts';
import { localPersistenceAdapter } from './localPersistenceAdapter';

function sortProducts(items: ProductRecord[]): ProductRecord[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}

export class LocalProductRepository implements ProductRepository {
  getAll(options?: RepositoryQueryOptions): ProductRecord[] {
    const all = localPersistenceAdapter.readProducts();
    const filtered = options?.includeInactive ? all : all.filter((item) => item.isActive);
    return sortProducts(filtered);
  }

  getById(id: string): ProductRecord | null {
    const all = localPersistenceAdapter.readProducts();
    return all.find((item) => item.id === id) ?? null;
  }

  getByCategory(categoryId: string, options?: RepositoryQueryOptions): ProductRecord[] {
    return this.getAll(options).filter((item) => item.categoryId === categoryId);
  }

  add(input: CreateProductInput): ProductRecord {
    const all = localPersistenceAdapter.readProducts();
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new Error('Product title cannot be empty.');
    }

    const desiredId =
      input.id?.trim() || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    if (all.some((item) => item.id === desiredId)) {
      throw new Error(`Duplicate product id "${desiredId}".`);
    }

    const maxSortOrder = all.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    const now = Date.now();
    const thumb = input.thumbnail.trim();
    const primaryMedia = input.mediaUrl?.trim() || thumb;
    const gallery =
      input.images && input.images.length > 0
        ? input.images.map((src) => src.trim()).filter(Boolean)
        : [primaryMedia];

    const record: ProductRecord = {
      id: desiredId,
      categoryId: input.categoryId,
      productCode: input.productCode?.trim() || trimmedTitle,
      title: trimmedTitle,
      subtitle: input.subtitle?.trim(),
      description: input.description?.trim() || '',
      thumbnail: thumb,
      mediaUrl: primaryMedia,
      images: gallery,
      finishes: input.finishes,
      specifications: input.specifications,
      frames360: input.frames360,
      model3dUrl: input.model3dUrl?.trim() || undefined,
      availability: input.availability ?? 'sample_only',
      availabilityLabel: input.availabilityLabel?.trim(),
      mediaType: input.mediaType ?? 'image',
      aspectHint: input.aspectHint ?? 'portrait',
      isPlaceholder: input.isPlaceholder ?? true,
      sourceCatalogue: input.sourceCatalogue?.trim(),
      sourcePage: input.sourcePage,
      needsManualReview: input.needsManualReview,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : maxSortOrder + 1,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };

    localPersistenceAdapter.writeProducts(sortProducts([...all, record]));
    return record;
  }

  update(id: string, input: UpdateProductInput): ProductRecord {
    const all = localPersistenceAdapter.readProducts();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Product "${id}" not found.`);
    }

    const current = all[index];
    const updated: ProductRecord = {
      ...current,
      categoryId: input.categoryId ?? current.categoryId,
      productCode: input.productCode !== undefined ? input.productCode.trim() : current.productCode,
      title: input.title !== undefined ? input.title.trim() : current.title,
      subtitle: input.subtitle !== undefined ? input.subtitle.trim() : current.subtitle,
      description: input.description !== undefined ? input.description.trim() : current.description,
      thumbnail: input.thumbnail !== undefined ? input.thumbnail.trim() : current.thumbnail,
      mediaUrl: input.mediaUrl !== undefined ? input.mediaUrl.trim() : current.mediaUrl,
      images: input.images !== undefined ? input.images.map((s) => s.trim()).filter(Boolean) : current.images,
      finishes: input.finishes !== undefined ? input.finishes : current.finishes,
      specifications: input.specifications !== undefined ? input.specifications : current.specifications,
      frames360: input.frames360 !== undefined ? input.frames360 : current.frames360,
      model3dUrl: input.model3dUrl !== undefined ? (input.model3dUrl.trim() || undefined) : current.model3dUrl,
      availability: input.availability !== undefined ? input.availability : current.availability,
      availabilityLabel:
        input.availabilityLabel !== undefined ? input.availabilityLabel.trim() : current.availabilityLabel,
      aspectHint: input.aspectHint ?? current.aspectHint,
      isPlaceholder:
        typeof input.isPlaceholder === 'boolean' ? input.isPlaceholder : current.isPlaceholder,
      sourceCatalogue:
        input.sourceCatalogue !== undefined ? input.sourceCatalogue.trim() : current.sourceCatalogue,
      sourcePage: input.sourcePage !== undefined ? input.sourcePage : current.sourcePage,
      needsManualReview:
        typeof input.needsManualReview === 'boolean'
          ? input.needsManualReview
          : current.needsManualReview,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : current.sortOrder,
      isActive: typeof input.isActive === 'boolean' ? input.isActive : current.isActive,
      updatedAt: Date.now(),
    };

    const nextAll = [...all];
    nextAll[index] = updated;
    localPersistenceAdapter.writeProducts(sortProducts(nextAll));
    return updated;
  }

  replaceImages(id: string, images: ReplaceProductImagesInput): ProductRecord {
    const all = localPersistenceAdapter.readProducts();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Product "${id}" not found.`);
    }
    const current = all[index];
    const nextThumb = images.thumbnail?.trim() || current.thumbnail;
    const nextMedia = images.mediaUrl?.trim() || images.thumbnail?.trim() || current.mediaUrl;
    const nextGallery =
      images.images && images.images.length > 0
        ? images.images.map((s) => s.trim()).filter(Boolean)
        : current.images && current.images.length > 0
          ? [nextMedia, ...current.images.slice(1)]
          : [nextMedia];

    const updated: ProductRecord = {
      ...current,
      thumbnail: nextThumb,
      mediaUrl: nextMedia,
      images: nextGallery,
      frames360:
        images.frames360 && images.frames360.length > 0 ? images.frames360 : current.frames360,
      isPlaceholder:
        typeof images.isPlaceholder === 'boolean' ? images.isPlaceholder : current.isPlaceholder,
      updatedAt: Date.now(),
    };

    const nextAll = [...all];
    nextAll[index] = updated;
    localPersistenceAdapter.writeProducts(sortProducts(nextAll));
    return updated;
  }

  replaceFinishes(id: string, input: ReplaceProductFinishesInput): ProductRecord {
    const all = localPersistenceAdapter.readProducts();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Product "${id}" not found.`);
    }
    const updated: ProductRecord = {
      ...all[index],
      finishes: input.finishes,
      updatedAt: Date.now(),
    };
    const nextAll = [...all];
    nextAll[index] = updated;
    localPersistenceAdapter.writeProducts(sortProducts(nextAll));
    return updated;
  }

  replaceModel3D(id: string, input: ReplaceProductModelInput): ProductRecord {
    const all = localPersistenceAdapter.readProducts();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Product "${id}" not found.`);
    }
    const updated: ProductRecord = {
      ...all[index],
      model3dUrl: input.model3dUrl !== undefined ? (input.model3dUrl.trim() || undefined) : all[index].model3dUrl,
      frames360: input.frames360 !== undefined ? input.frames360 : all[index].frames360,
      updatedAt: Date.now(),
    };
    const nextAll = [...all];
    nextAll[index] = updated;
    localPersistenceAdapter.writeProducts(sortProducts(nextAll));
    return updated;
  }

  delete(id: string): boolean {
    const all = localPersistenceAdapter.readProducts();
    const nextAll = all.filter((item) => item.id !== id);
    if (nextAll.length === all.length) {
      return false;
    }
    localPersistenceAdapter.writeProducts(sortProducts(nextAll));
    return true;
  }
}

export const localProductRepository = new LocalProductRepository();
