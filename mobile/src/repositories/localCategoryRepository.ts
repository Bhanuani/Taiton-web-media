import type {
  CategoryRecord,
  CreateCategoryInput,
  ReplaceCategoryImagesInput,
  UpdateCategoryInput,
} from '../domain/catalogModels';
import type { CategoryRepository, RepositoryQueryOptions } from './contracts';
import { localPersistenceAdapter } from './localPersistenceAdapter';

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `category-${Date.now()}`;
}

function sortCategories(items: CategoryRecord[]): CategoryRecord[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

export class LocalCategoryRepository implements CategoryRepository {
  getAll(options?: RepositoryQueryOptions): CategoryRecord[] {
    const all = localPersistenceAdapter.readCategories();
    const filtered = options?.includeInactive ? all : all.filter((item) => item.isActive);
    return sortCategories(filtered);
  }

  getById(id: string): CategoryRecord | null {
    const all = localPersistenceAdapter.readCategories();
    return all.find((item) => item.id === id) ?? null;
  }

  getBySlug(slug: string): CategoryRecord | null {
    const normalized = slug.trim().toLowerCase();
    const all = localPersistenceAdapter.readCategories();
    return all.find((item) => item.slug.toLowerCase() === normalized) ?? null;
  }

  add(input: CreateCategoryInput): CategoryRecord {
    const all = localPersistenceAdapter.readCategories();
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new Error('Category name cannot be empty.');
    }

    const baseSlug = slugify(input.slug?.trim() || trimmedName);
    const desiredId = input.id?.trim() || baseSlug;

    if (all.some((item) => item.id === desiredId)) {
      throw new Error(`Duplicate category id "${desiredId}".`);
    }
    if (all.some((item) => item.slug.toLowerCase() === baseSlug.toLowerCase())) {
      throw new Error(`Duplicate category slug "${baseSlug}".`);
    }

    const maxSortOrder = all.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    const now = Date.now();
    const primaryImage = input.image.trim();

    const record: CategoryRecord = {
      id: desiredId,
      slug: baseSlug,
      name: trimmedName,
      description: input.description?.trim() || `${trimmedName} hardware systems.`,
      image: primaryImage,
      thumbnail: input.thumbnail?.trim() || primaryImage,
      bannerImage: input.bannerImage?.trim() || primaryImage,
      imageRef: {
        url: primaryImage,
        alt: trimmedName,
        storageKey: `local://categories/${desiredId}`,
        isPlaceholder: primaryImage.startsWith('data:image/svg+xml'),
      },
      accentColor: input.accentColor?.trim() || '#14367D',
      filterGroup: input.filterGroup ?? 'doors-pivots',
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : maxSortOrder + 1,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };

    localPersistenceAdapter.writeCategories(sortCategories([...all, record]));
    return record;
  }

  update(id: string, input: UpdateCategoryInput): CategoryRecord {
    const all = localPersistenceAdapter.readCategories();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Category "${id}" not found.`);
    }

    const current = all[index];
    const nextSlug = input.slug !== undefined ? slugify(input.slug) : current.slug;
    if (
      nextSlug.toLowerCase() !== current.slug.toLowerCase() &&
      all.some((item) => item.id !== id && item.slug.toLowerCase() === nextSlug.toLowerCase())
    ) {
      throw new Error(`Duplicate category slug "${nextSlug}".`);
    }

    const nextName = input.name !== undefined ? input.name.trim() : current.name;
    if (!nextName) {
      throw new Error('Category name cannot be empty.');
    }

    const updated: CategoryRecord = {
      ...current,
      slug: nextSlug,
      name: nextName,
      description: input.description !== undefined ? input.description.trim() : current.description,
      accentColor: input.accentColor !== undefined ? input.accentColor : current.accentColor,
      filterGroup: input.filterGroup !== undefined ? input.filterGroup : current.filterGroup,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : current.sortOrder,
      isActive: typeof input.isActive === 'boolean' ? input.isActive : current.isActive,
      updatedAt: Date.now(),
    };

    const nextAll = [...all];
    nextAll[index] = updated;
    localPersistenceAdapter.writeCategories(sortCategories(nextAll));
    return updated;
  }

  replaceImages(id: string, images: ReplaceCategoryImagesInput): CategoryRecord {
    const all = localPersistenceAdapter.readCategories();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Category "${id}" not found.`);
    }

    const current = all[index];
    const nextImage = images.image?.trim() || current.image;
    const nextThumbnail = images.thumbnail?.trim() || images.image?.trim() || current.thumbnail;
    const nextBanner = images.bannerImage?.trim() || images.image?.trim() || current.bannerImage;

    const updated: CategoryRecord = {
      ...current,
      image: nextImage,
      thumbnail: nextThumbnail,
      bannerImage: nextBanner,
      imageRef: {
        url: nextImage,
        alt: current.name,
        storageKey: images.storageKey ?? current.imageRef?.storageKey ?? `local://categories/${id}`,
        isPlaceholder:
          typeof images.isPlaceholder === 'boolean'
            ? images.isPlaceholder
            : nextImage.startsWith('data:image/svg+xml'),
      },
      updatedAt: Date.now(),
    };

    const nextAll = [...all];
    nextAll[index] = updated;
    localPersistenceAdapter.writeCategories(sortCategories(nextAll));
    return updated;
  }

  reorder(orderedIds: string[]): CategoryRecord[] {
    const all = localPersistenceAdapter.readCategories();
    const orderMap = new Map<string, number>();
    orderedIds.forEach((cid, idx) => orderMap.set(cid, idx + 1));

    let trailingOrder = orderedIds.length + 1;
    const now = Date.now();
    const updated = all.map((item) => {
      const assigned = orderMap.get(item.id);
      const sortOrder = assigned !== undefined ? assigned : trailingOrder++;
      return {
        ...item,
        sortOrder,
        updatedAt: now,
      };
    });

    const sorted = sortCategories(updated);
    localPersistenceAdapter.writeCategories(sorted);
    return sorted;
  }

  setActive(id: string, isActive: boolean): CategoryRecord {
    return this.update(id, { isActive });
  }

  delete(id: string): boolean {
    const all = localPersistenceAdapter.readCategories();
    const nextAll = all.filter((item) => item.id !== id);
    if (nextAll.length === all.length) {
      return false;
    }
    localPersistenceAdapter.writeCategories(sortCategories(nextAll));
    return true;
  }
}

export const localCategoryRepository = new LocalCategoryRepository();
