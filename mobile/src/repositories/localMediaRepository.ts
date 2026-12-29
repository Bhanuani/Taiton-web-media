import type {
  CategoryMediaRecord,
  CreateMediaInput,
  UpdateMediaInput,
} from '../domain/catalogModels';
import type { MediaRepository, RepositoryQueryOptions } from './contracts';
import { localPersistenceAdapter } from './localPersistenceAdapter';

function sortMedia(items: CategoryMediaRecord[]): CategoryMediaRecord[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}

export class LocalMediaRepository implements MediaRepository {
  getAll(options?: RepositoryQueryOptions): CategoryMediaRecord[] {
    const all = localPersistenceAdapter.readMedia();
    const filtered = options?.includeInactive ? all : all.filter((item) => item.isActive);
    return sortMedia(filtered);
  }

  getByCategory(categoryId: string, options?: RepositoryQueryOptions): CategoryMediaRecord[] {
    return this.getAll(options).filter((item) => item.categoryId === categoryId);
  }

  add(input: CreateMediaInput): CategoryMediaRecord {
    const all = localPersistenceAdapter.readMedia();
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new Error('Media title cannot be empty.');
    }

    const desiredId = input.id?.trim() || `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    if (all.some((item) => item.id === desiredId)) {
      throw new Error(`Duplicate media id "${desiredId}".`);
    }

    const maxSortOrder = all.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    const now = Date.now();

    const record: CategoryMediaRecord = {
      id: desiredId,
      categoryId: input.categoryId,
      title: trimmedTitle,
      description: input.description?.trim() || '',
      thumbnail: input.thumbnail.trim(),
      mediaUrl: input.mediaUrl.trim(),
      mediaType: input.mediaType,
      previewTime: input.previewTime,
      filename: input.filename,
      isPlaceholder: input.isPlaceholder ?? false,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : maxSortOrder + 1,
      isActive: input.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };

    localPersistenceAdapter.writeMedia(sortMedia([...all, record]));
    return record;
  }

  update(id: string, input: UpdateMediaInput): CategoryMediaRecord {
    const all = localPersistenceAdapter.readMedia();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Media "${id}" not found.`);
    }

    const current = all[index];
    const updated: CategoryMediaRecord = {
      ...current,
      categoryId: input.categoryId ?? current.categoryId,
      title: input.title !== undefined ? input.title.trim() : current.title,
      description: input.description !== undefined ? input.description.trim() : current.description,
      thumbnail: input.thumbnail !== undefined ? input.thumbnail.trim() : current.thumbnail,
      mediaUrl: input.mediaUrl !== undefined ? input.mediaUrl.trim() : current.mediaUrl,
      mediaType: input.mediaType ?? current.mediaType,
      isPlaceholder:
        typeof input.isPlaceholder === 'boolean' ? input.isPlaceholder : current.isPlaceholder,
      sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : current.sortOrder,
      isActive: typeof input.isActive === 'boolean' ? input.isActive : current.isActive,
      updatedAt: Date.now(),
    };

    const nextAll = [...all];
    nextAll[index] = updated;
    localPersistenceAdapter.writeMedia(sortMedia(nextAll));
    return updated;
  }

  delete(id: string): boolean {
    const all = localPersistenceAdapter.readMedia();
    const nextAll = all.filter((item) => item.id !== id);
    if (nextAll.length === all.length) {
      return false;
    }
    localPersistenceAdapter.writeMedia(sortMedia(nextAll));
    return true;
  }
}

export const localMediaRepository = new LocalMediaRepository();
