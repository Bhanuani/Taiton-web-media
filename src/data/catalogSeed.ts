import catAllSystemsImg from '../assets/categories/all-systems.jpg';
import catDoorsPivotsImg from '../assets/categories/doors-pivots.jpg';
import catProfilesGlassImg from '../assets/categories/profiles-glass.jpg';
import catPartitionsImg from '../assets/categories/partitions.jpg';
import catShowerEnclosuresImg from '../assets/categories/shower-enclosures.jpg';
import type {
  CategoryMediaRecord,
  CategoryRecord,
  ProductFinishRecord,
  ProductRecord,
} from '../domain/catalogModels';
import {
  buildArchitecturalPlaceholderSvg,
  buildFinishSwatchSvg,
} from '../services/storage/imageStorageAdapter';
import { IMPORTED_CATALOGUE_PRODUCTS } from './catalogueImports';

const SEED_TIMESTAMP = 1765000000000;

/**
 * Default seed categories for TAITON's initial 11 product families.
 * Images use temporary local placeholders & bundled studio imagery so they can be replaced
 * individually in the repository data layer later without editing UI components.
 */
export const DEFAULT_CATEGORIES_SEED: CategoryRecord[] = [
  {
    id: 'glass-door-fittings',
    slug: 'glass-door-fittings',
    name: 'Glass Door Fittings',
    description:
      'Placeholder category summary for frameless architectural patch fittings, clamps, and pivots.',
    image: catAllSystemsImg,
    thumbnail: catAllSystemsImg,
    bannerImage: catAllSystemsImg,
    accentColor: '#87CEEB',
    filterGroup: 'doors-pivots',
    sortOrder: 1,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'shower-cubicle-fittings',
    slug: 'shower-cubicle-fittings',
    name: 'Shower Cubicle Fittings',
    description:
      'Placeholder category summary for frameless shower hinges, stabilizing bars, and wet-zone seals.',
    image: catShowerEnclosuresImg,
    thumbnail: catShowerEnclosuresImg,
    bannerImage: catShowerEnclosuresImg,
    accentColor: '#9FE8FF',
    filterGroup: 'shower-enclosures',
    sortOrder: 2,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'door-control-hardware',
    slug: 'door-control-hardware',
    name: 'Door Control Hardware',
    description:
      'Placeholder category summary for floor springs and controlled hydraulic closing mechanisms.',
    image: catDoorsPivotsImg,
    thumbnail: catDoorsPivotsImg,
    bannerImage: catDoorsPivotsImg,
    accentColor: '#F3B878',
    filterGroup: 'doors-pivots',
    sortOrder: 3,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'hinges',
    slug: 'hinges',
    name: 'Hinges',
    description:
      'Placeholder category summary for precision concealed and load-bearing architectural hinges.',
    image: buildArchitecturalPlaceholderSvg({
      title: 'Hinges',
      subtitle: 'DUMMY PLACEHOLDER',
      code: 'CAT-04',
      tintHex: '#A6C8E8',
    }),
    thumbnail: catShowerEnclosuresImg,
    bannerImage: catShowerEnclosuresImg,
    accentColor: '#D5E2EE',
    filterGroup: 'doors-pivots',
    sortOrder: 4,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'automatic-sensor-doors',
    slug: 'automatic-sensor-doors',
    name: 'Automatic Sensor Doors',
    description:
      'Placeholder category summary for sensor-operated automatic sliding entrance systems.',
    image: buildArchitecturalPlaceholderSvg({
      title: 'Automatic Sensor Doors',
      subtitle: 'DUMMY PLACEHOLDER',
      code: 'CAT-05',
      tintHex: '#7CD8FA',
    }),
    thumbnail: catAllSystemsImg,
    bannerImage: catAllSystemsImg,
    accentColor: '#7CD8FA',
    filterGroup: 'doors-pivots',
    sortOrder: 5,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'acoustic-movable-partition',
    slug: 'acoustic-movable-partition',
    name: 'Acoustic Movable Partition',
    description:
      'Placeholder category summary for modular operable sound-insulating partition systems.',
    image: catPartitionsImg,
    thumbnail: catPartitionsImg,
    bannerImage: catPartitionsImg,
    accentColor: '#DFBE9C',
    filterGroup: 'partitions',
    sortOrder: 6,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'rfid-card-locks-digital-locks',
    slug: 'rfid-card-locks-digital-locks',
    name: 'RFID Card Locks & Digital Locks',
    description:
      'Placeholder category summary for contactless access readers and architectural smart locks.',
    image: buildArchitecturalPlaceholderSvg({
      title: 'RFID & Digital Locks',
      subtitle: 'DUMMY PLACEHOLDER',
      code: 'CAT-07',
      tintHex: '#B8D4F5',
    }),
    thumbnail: catDoorsPivotsImg,
    bannerImage: catDoorsPivotsImg,
    accentColor: '#F0A4AE',
    filterGroup: 'doors-pivots',
    sortOrder: 7,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'tavic',
    slug: 'tavic',
    name: 'TAVIC',
    description:
      'Placeholder category summary for TAVIC slimline framing and synchronized interior hardware.',
    image: catAllSystemsImg,
    thumbnail: catAllSystemsImg,
    bannerImage: catAllSystemsImg,
    accentColor: '#D8C29D',
    filterGroup: 'profiles-glass',
    sortOrder: 8,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'office-partition',
    slug: 'office-partition',
    name: 'Office Partition',
    description:
      'Placeholder category summary for narrow-sightline double-glazed interior workspace walls.',
    image: buildArchitecturalPlaceholderSvg({
      title: 'Office Partition',
      subtitle: 'DUMMY PLACEHOLDER',
      code: 'CAT-09',
      tintHex: '#9EC5EA',
    }),
    thumbnail: catPartitionsImg,
    bannerImage: catPartitionsImg,
    accentColor: '#B6D0EC',
    filterGroup: 'partitions',
    sortOrder: 9,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'railing',
    slug: 'railing',
    name: 'Railing',
    description:
      'Placeholder category summary for spigot balustrade channels and architectural glass railings.',
    image: catProfilesGlassImg,
    thumbnail: catProfilesGlassImg,
    bannerImage: catProfilesGlassImg,
    accentColor: '#E5EDF5',
    filterGroup: 'profiles-glass',
    sortOrder: 10,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: '5d-embossed-glass-printing',
    slug: '5d-embossed-glass-printing',
    name: '5D Embossed Glass Printing',
    description:
      'Placeholder category summary for sculptural tactile glass printing over tempered panels.',
    image: buildArchitecturalPlaceholderSvg({
      title: '5D Embossed Glass',
      subtitle: 'DUMMY PLACEHOLDER',
      code: 'CAT-11',
      tintHex: '#C9BCF5',
    }),
    thumbnail: catProfilesGlassImg,
    bannerImage: catProfilesGlassImg,
    accentColor: '#C9BCF5',
    filterGroup: 'profiles-glass',
    sortOrder: 11,
    isActive: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

/**
 * Sample placeholder category media & Shop discovery cards.
 * Clearly flagged `isPlaceholder: true` until real TAITON product imagery and specs are supplied.
 */
function buildSampleFinishesForProduct(
  catName: string,
  seriesCode: string,
  primaryImage: string,
): ProductFinishRecord[] {
  return [
    {
      id: 'finish-brushed-brass',
      name: 'Brushed Brass PVD',
      code: 'PVD-BB',
      thumbnail: buildFinishSwatchSvg({
        finishName: 'Brushed Brass',
        code: 'PVD-BB',
        baseDark: '#3A2410',
        highlightLight: '#D8963C',
        edgeWarm: '#8C531E',
      }),
      image: primaryImage,
      isPlaceholder: true,
    },
    {
      id: 'finish-matte-black',
      name: 'Matte Obsidian Black',
      code: 'ANO-MB',
      thumbnail: buildFinishSwatchSvg({
        finishName: 'Matte Obsidian',
        code: 'ANO-MB',
        baseDark: '#0D0D0F',
        highlightLight: '#333134',
        edgeWarm: '#1E1B19',
      }),
      image: buildArchitecturalPlaceholderSvg({
        title: `${catName} — Obsidian`,
        subtitle: `${seriesCode} • MATTE BLACK FINISH`,
        code: 'ANO-MB',
        tintHex: '#7A726C',
      }),
      isPlaceholder: true,
    },
    {
      id: 'finish-satin-steel',
      name: 'Satin Stainless 316L',
      code: 'SSS-316',
      thumbnail: buildFinishSwatchSvg({
        finishName: 'Satin Steel',
        code: 'SSS-316',
        baseDark: '#26292E',
        highlightLight: '#9FA6B0',
        edgeWarm: '#565D66',
      }),
      image: buildArchitecturalPlaceholderSvg({
        title: `${catName} — Satin Steel`,
        subtitle: `${seriesCode} • 316L STEEL FINISH`,
        code: 'SSS-316',
        tintHex: '#B6BEC8',
      }),
      isPlaceholder: true,
    },
    {
      id: 'finish-smoked-bronze',
      name: 'Warm Smoked Bronze',
      code: 'PVD-BZ',
      thumbnail: buildFinishSwatchSvg({
        finishName: 'Smoked Bronze',
        code: 'PVD-BZ',
        baseDark: '#24150E',
        highlightLight: '#A85C32',
        edgeWarm: '#5D3118',
      }),
      image: buildArchitecturalPlaceholderSvg({
        title: `${catName} — Bronze`,
        subtitle: `${seriesCode} • SMOKED BRONZE FINISH`,
        code: 'PVD-BZ',
        tintHex: '#E0702B',
      }),
      isPlaceholder: true,
    },
  ];
}

const RAILING_FALLBACK_PRODUCTS: ProductRecord[] = DEFAULT_CATEGORIES_SEED.filter(
  (cat) => cat.id === 'railing',
).flatMap((cat, idx) => {
  const aspects: Array<'tall' | 'portrait' | 'square'> = ['tall', 'portrait', 'square'];
  const code = String(idx + 1).padStart(2, '0');

  return ['01', '02', '03', '04'].map((suffix, vIdx) => {
    const label = `${cat.name} — Series ${['I', 'II', 'III', 'IV'][vIdx]}`;
    const finishes = buildSampleFinishesForProduct(cat.name, `P-${code}${suffix}`, cat.image);
    return {
      id: `shop-sample-${cat.id}-${suffix}`,
      categoryId: cat.id,
      productCode: label,
      title: label,
      subtitle: `Sample Placeholder • Series ${suffix}`,
      description: `Temporary sample visual and layout preview for ${cat.name}. No Railing SKUs were present in the 3 imported PDF catalogues; awaiting official Railing catalogue upload.`,
      thumbnail: cat.image,
      mediaUrl: cat.image,
      images: [cat.image],
      finishes,
      specifications: [
        { label: 'Category', value: cat.name },
        { label: 'Finishes', value: `${finishes.length} Finish Swatches Available` },
        { label: 'Asset Status', value: 'Awaiting Official Railing Catalogue PDF' },
      ],
      model3dUrl: undefined,
      availability: 'sample_only' as const,
      availabilityLabel: 'Enquire for Specs',
      mediaType: 'image' as const,
      aspectHint: aspects[(idx + vIdx) % aspects.length],
      isPlaceholder: true,
      needsManualReview: true,
      sortOrder: IMPORTED_CATALOGUE_PRODUCTS.length + vIdx + 1,
      isActive: true,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
  });
});

export const DEFAULT_PRODUCTS_SEED: ProductRecord[] = [
  ...IMPORTED_CATALOGUE_PRODUCTS,
  ...RAILING_FALLBACK_PRODUCTS,
];

export const DEFAULT_MEDIA_SEED: CategoryMediaRecord[] = DEFAULT_CATEGORIES_SEED.map((cat, idx) => ({
  id: `media-seed-${cat.id}`,
  categoryId: cat.id,
  title: `${cat.name} Visual`,
  description: 'Temporary placeholder media entry linked via categoryId.',
  thumbnail: cat.thumbnail,
  mediaUrl: cat.image,
  mediaType: 'image',
  isPlaceholder: true,
  sortOrder: idx + 1,
  isActive: true,
  createdAt: SEED_TIMESTAMP,
  updatedAt: SEED_TIMESTAMP,
}));
