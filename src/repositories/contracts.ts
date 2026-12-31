import type {
  CategoryMediaRecord,
  CategoryRecord,
  CreateCategoryInput,
  CreateMediaInput,
  CreateProductInput,
  ProductRecord,
  ReplaceCategoryImagesInput,
  ReplaceProductFinishesInput,
  ReplaceProductImagesInput,
  ReplaceProductModelInput,
  UpdateCategoryInput,
  UpdateMediaInput,
  UpdateProductInput,
} from '../domain/catalogModels';

export interface RepositoryQueryOptions {
  includeInactive?: boolean;
}

/**
 * Provider-agnostic CategoryRepository interface.
 * Can be backed by LocalCategoryRepository now or a future GCP REST API repository later.
 */
export interface CategoryRepository {
  getAll(options?: RepositoryQueryOptions): CategoryRecord[];
  getById(id: string): CategoryRecord | null;
  getBySlug(slug: string): CategoryRecord | null;
  add(input: CreateCategoryInput): CategoryRecord;
  update(id: string, input: UpdateCategoryInput): CategoryRecord;
  replaceImages(id: string, images: ReplaceCategoryImagesInput): CategoryRecord;
  reorder(orderedIds: string[]): CategoryRecord[];
  setActive(id: string, isActive: boolean): CategoryRecord;
  delete(id: string): boolean;
}

/**
 * Provider-agnostic MediaRepository interface.
 */
export interface MediaRepository {
  getAll(options?: RepositoryQueryOptions): CategoryMediaRecord[];
  getByCategory(categoryId: string, options?: RepositoryQueryOptions): CategoryMediaRecord[];
  add(input: CreateMediaInput): CategoryMediaRecord;
  update(id: string, input: UpdateMediaInput): CategoryMediaRecord;
  delete(id: string): boolean;
}

/**
 * Provider-agnostic ProductRepository interface powering Shop discovery items.
 */
export interface ProductRepository {
  getAll(options?: RepositoryQueryOptions): ProductRecord[];
  getById?(id: string): ProductRecord | null;
  getByCategory(categoryId: string, options?: RepositoryQueryOptions): ProductRecord[];
  add(input: CreateProductInput): ProductRecord;
  update(id: string, input: UpdateProductInput): ProductRecord;
  replaceImages?(id: string, images: ReplaceProductImagesInput): ProductRecord;
  replaceFinishes?(id: string, input: ReplaceProductFinishesInput): ProductRecord;
  replaceModel3D?(id: string, input: ReplaceProductModelInput): ProductRecord;
  delete(id: string): boolean;
}
