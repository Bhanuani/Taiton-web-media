import catAllSystemsImg from '../assets/categories/all-systems.jpg';
import catDoorsPivotsImg from '../assets/categories/doors-pivots.jpg';
import catPartitionsImg from '../assets/categories/partitions.jpg';
import catProfilesGlassImg from '../assets/categories/profiles-glass.jpg';
import catShowerEnclosuresImg from '../assets/categories/shower-enclosures.jpg';
import type { ProductFinishRecord, ProductRecord } from '../domain/catalogModels';
import {
  buildFinishSwatchSvg,
  SAFE_FALLBACK_PLACEHOLDER,
} from '../services/storage/imageStorageAdapter';
import catalogueManifest from './catalogueManifest.json';

interface RawManifestEntry {
  productCode: string;
  categoryId: string;
  description?: string;
  sourceCatalogue: string;
  sourcePage: number;
  assetFile: string;
  needsManualReview?: boolean;
  reviewReason?: string;
}

const CATALOGUE_IMAGE_MODULES = import.meta.glob('../assets/catalogue/*.webp', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const IMAGE_BY_FILENAME = new Map<string, string>();
for (const [modulePath, assetUrl] of Object.entries(CATALOGUE_IMAGE_MODULES)) {
  const fileName = modulePath.split('/').pop();
  if (fileName) {
    IMAGE_BY_FILENAME.set(fileName, assetUrl);
  }
}

const IMPORT_SEED_TIMESTAMP = 1765000000000;

const CATEGORY_CONTEXT_IMAGE: Record<string, string> = {
  'glass-door-fittings': catAllSystemsImg,
  'shower-cubicle-fittings': catShowerEnclosuresImg,
  'door-control-hardware': catDoorsPivotsImg,
  hinges: catDoorsPivotsImg,
  'automatic-sensor-doors': catAllSystemsImg,
  'acoustic-movable-partition': catPartitionsImg,
  'rfid-card-locks-digital-locks': catDoorsPivotsImg,
  tavic: catProfilesGlassImg,
  'office-partition': catPartitionsImg,
  railing: catProfilesGlassImg,
  '5d-embossed-glass-printing': catProfilesGlassImg,
};

const SHARED_SWATCH_URLS = {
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
  smokedBronze: buildFinishSwatchSvg({
    finishName: 'Smoked Bronze',
    code: 'PVD-BZ',
    baseDark: '#24150E',
    highlightLight: '#A85C32',
    edgeWarm: '#5D3118',
  }),
};

function makeProductId(code: string, categoryId: string, idx: number): string {
  const slug = code
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `cat-${categoryId.slice(0, 8)}-${slug || idx}`;
}

function buildFinishesForImportedProduct(primaryImage: string): ProductFinishRecord[] {
  return [
    {
      id: 'finish-satin-steel',
      name: 'Satin Stainless / Silver',
      code: 'SSS-316',
      thumbnail: SHARED_SWATCH_URLS.satinSteel,
      image: primaryImage,
      isPlaceholder: true,
    },
    {
      id: 'finish-matte-black',
      name: 'Matte Obsidian Black',
      code: 'ANO-MB',
      thumbnail: SHARED_SWATCH_URLS.matteBlack,
      image: primaryImage,
      isPlaceholder: true,
    },
    {
      id: 'finish-brushed-brass',
      name: 'Brushed Brass PVD',
      code: 'PVD-BB',
      thumbnail: SHARED_SWATCH_URLS.brushedBrass,
      image: primaryImage,
      isPlaceholder: true,
    },
    {
      id: 'finish-smoked-bronze',
      name: 'Warm Smoked Bronze',
      code: 'PVD-BZ',
      thumbnail: SHARED_SWATCH_URLS.smokedBronze,
      image: primaryImage,
      isPlaceholder: true,
    },
  ];
}

export const IMPORTED_CATALOGUE_MANIFEST = catalogueManifest as RawManifestEntry[];

/**
 * Deduplicated real TAITON products imported from all 3 official PDF catalogues.
 * Zero prices are stored or fabricated; provenance (`sourceCatalogue`, `sourcePage`)
 * and `needsManualReview` flags remain queryable cleanly through the repository.
 */
export const IMPORTED_CATALOGUE_PRODUCTS: ProductRecord[] = IMPORTED_CATALOGUE_MANIFEST.map(
  (entry, idx) => {
    const assetUrl = IMAGE_BY_FILENAME.get(entry.assetFile) ?? SAFE_FALLBACK_PLACEHOLDER;
    const contextUrl = CATEGORY_CONTEXT_IMAGE[entry.categoryId];
    const gallery = contextUrl && contextUrl !== assetUrl ? [assetUrl, contextUrl] : [assetUrl];

    return {
      id: makeProductId(entry.productCode, entry.categoryId, idx),
      categoryId: entry.categoryId,
      productCode: entry.productCode,
      title: entry.productCode,
      subtitle: undefined,
      description: entry.description ?? '',
      thumbnail: assetUrl,
      mediaUrl: assetUrl,
      images: gallery,
      finishes: buildFinishesForImportedProduct(assetUrl),
      specifications: [
        { label: 'Product Code', value: entry.productCode },
        { label: 'Catalogue Source', value: `${entry.sourceCatalogue} (PDF p.${entry.sourcePage})` },
        ...(entry.needsManualReview && entry.reviewReason
          ? [{ label: 'Asset Note', value: entry.reviewReason }]
          : []),
      ],
      model3dUrl: undefined,
      availability: 'sample_only',
      availabilityLabel: 'Enquire for Specs',
      mediaType: 'image',
      aspectHint: idx % 3 === 0 ? 'portrait' : idx % 3 === 1 ? 'square' : 'tall',
      isPlaceholder: Boolean(entry.needsManualReview),
      sourceCatalogue: entry.sourceCatalogue,
      sourcePage: entry.sourcePage,
      needsManualReview: Boolean(entry.needsManualReview),
      sortOrder: idx + 1,
      isActive: true,
      createdAt: IMPORT_SEED_TIMESTAMP,
      updatedAt: IMPORT_SEED_TIMESTAMP,
    };
  },
);
