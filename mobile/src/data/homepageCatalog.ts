import { APPLICATIONS } from './scenes';

export type HomepageCategory =
  | 'all'
  | 'doors-pivots'
  | 'profiles-glass'
  | 'partitions'
  | 'shower-enclosures';

export interface HomepageHardwareItem {
  id: string;
  code: string;
  name: string;
  categoryLabel: string;
  filterCategory: Exclude<HomepageCategory, 'all'>;
  alloy: string;
  finish: string;
  glazingOrCore: string;
  rating: string;
  summary: string;
  highlights: string[];
  accentTone: 'gold' | 'blue';
  sceneJumpProgress: number;
  visualType:
    | 'sliding-folding'
    | 'shower-enclosure'
    | 'office-partition'
    | 'pt-door'
    | 'wardrobe-profile'
    | 't45-extrusion'
    | 'door-ash'
    | 'door-white'
    | 'door-teak'
    | 'door-beige'
    | 'door-obsidian';
}

const APP_MAP = Object.fromEntries(APPLICATIONS.map((app) => [app.id, app]));

export const CORE_HARDWARE_SYSTEMS: HomepageHardwareItem[] = [
  {
    id: 'sys-01',
    code: APP_MAP['sliding-folding'].code,
    name: APP_MAP['sliding-folding'].name,
    categoryLabel: APP_MAP['sliding-folding'].category,
    filterCategory: 'doors-pivots',
    alloy: APP_MAP['sliding-folding'].alloy,
    finish: APP_MAP['sliding-folding'].finish,
    glazingOrCore: APP_MAP['sliding-folding'].glassSpec,
    rating: APP_MAP['sliding-folding'].loadRating,
    summary: APP_MAP['sliding-folding'].summary,
    highlights: APP_MAP['sliding-folding'].highlights,
    accentTone: 'gold',
    sceneJumpProgress: 0.8,
    visualType: 'sliding-folding',
  },
  {
    id: 'sys-02',
    code: APP_MAP['shower-enclosures'].code,
    name: APP_MAP['shower-enclosures'].name,
    categoryLabel: APP_MAP['shower-enclosures'].category,
    filterCategory: 'profiles-glass',
    alloy: APP_MAP['shower-enclosures'].alloy,
    finish: APP_MAP['shower-enclosures'].finish,
    glazingOrCore: APP_MAP['shower-enclosures'].glassSpec,
    rating: APP_MAP['shower-enclosures'].loadRating,
    summary: APP_MAP['shower-enclosures'].summary,
    highlights: APP_MAP['shower-enclosures'].highlights,
    accentTone: 'blue',
    sceneJumpProgress: 0.54,
    visualType: 'shower-enclosure',
  },
  {
    id: 'sys-03',
    code: APP_MAP['office-partitions'].code,
    name: APP_MAP['office-partitions'].name,
    categoryLabel: APP_MAP['office-partitions'].category,
    filterCategory: 'partitions',
    alloy: APP_MAP['office-partitions'].alloy,
    finish: APP_MAP['office-partitions'].finish,
    glazingOrCore: APP_MAP['office-partitions'].glassSpec,
    rating: APP_MAP['office-partitions'].loadRating,
    summary: APP_MAP['office-partitions'].summary,
    highlights: APP_MAP['office-partitions'].highlights,
    accentTone: 'gold',
    sceneJumpProgress: 0.8,
    visualType: 'office-partition',
  },
  {
    id: 'sys-04',
    code: APP_MAP['wardrobe-systems'].code,
    name: APP_MAP['wardrobe-systems'].name,
    categoryLabel: APP_MAP['wardrobe-systems'].category,
    filterCategory: 'doors-pivots',
    alloy: APP_MAP['wardrobe-systems'].alloy,
    finish: APP_MAP['wardrobe-systems'].finish,
    glazingOrCore: APP_MAP['wardrobe-systems'].glassSpec,
    rating: APP_MAP['wardrobe-systems'].loadRating,
    summary: APP_MAP['wardrobe-systems'].summary,
    highlights: APP_MAP['wardrobe-systems'].highlights,
    accentTone: 'blue',
    sceneJumpProgress: 0.8,
    visualType: 'pt-door',
  },
  {
    id: 'sys-05',
    code: APP_MAP['aluminium-profiles'].code,
    name: APP_MAP['aluminium-profiles'].name,
    categoryLabel: APP_MAP['aluminium-profiles'].category,
    filterCategory: 'profiles-glass',
    alloy: APP_MAP['aluminium-profiles'].alloy,
    finish: APP_MAP['aluminium-profiles'].finish,
    glazingOrCore: APP_MAP['aluminium-profiles'].glassSpec,
    rating: APP_MAP['aluminium-profiles'].loadRating,
    summary: APP_MAP['aluminium-profiles'].summary,
    highlights: APP_MAP['aluminium-profiles'].highlights,
    accentTone: 'gold',
    sceneJumpProgress: 0.8,
    visualType: 'wardrobe-profile',
  },
  {
    id: 'sys-06',
    code: 'SYS-06',
    name: 'Series T-45 / T-80 Profiles',
    categoryLabel: 'Thermal-Break Extrusions',
    filterCategory: 'profiles-glass',
    alloy: 'EN AW-6060 T66 Multi-Chamber',
    finish: 'Black Anodized 25 µm / Champagne',
    glazingOrCore: 'PA66 GF25 24 mm Thermal Core',
    rating: '±0.05 mm Extrusion Tolerance',
    summary:
      'Multi-chamber architectural aluminium extrusions milled for monolithic sightlines, structural glazing channels, and precision 45-degree corner crimping.',
    highlights: [
      'Dual-cavity polyamide thermal barrier core',
      'Concealed EPDM acoustic & weather seal grooves',
      'Direct CNC milling compatibility for concealed hinges',
    ],
    accentTone: 'blue',
    sceneJumpProgress: 0.36,
    visualType: 't45-extrusion',
  },
];

export const SIGNATURE_DOORS_CATALOG: HomepageHardwareItem[] = [
  {
    id: 'dr-01',
    code: 'DR-01',
    name: 'Ash Louver Glass',
    categoryLabel: 'Architectural Timber & Glazing',
    filterCategory: 'doors-pivots',
    alloy: 'Engineered Ash Core + 316SS Hinges',
    finish: 'Ash-Taupe Grain / Satin White Trim',
    glazingOrCore: 'Through-Cut Square Vision + 9-Slat Louver',
    rating: '45 mm Acoustic Core · 3 Concealed Hinges',
    summary:
      'Vertical ash-taupe architectural door leaf pairing an upper low-iron glazing aperture with precision angled ventilation louvers and double-sided lever lockset.',
    highlights: [
      'True through-cut milled apertures with wrap bead trim',
      'Nine 24° angled architectural ventilation slats',
      'Matte black stainless double-sided tubular lever lockset',
    ],
    accentTone: 'blue',
    sceneJumpProgress: 0.91,
    visualType: 'door-ash',
  },
  {
    id: 'dr-02',
    code: 'DR-02',
    name: 'Satin White Inlay',
    categoryLabel: 'Minimalist Flush Door Series',
    filterCategory: 'doors-pivots',
    alloy: 'High-Density Composite + Aluminium Stile',
    finish: 'Satin Pure White / Black Chrome Inlay',
    glazingOrCore: '54 mm Solid Flush Acoustic Leaf',
    rating: 'STC 40 · 100K Cycle Hinge Rating',
    summary:
      'Pure architectural satin white door leaf punctuated by dual vertical black anodized linear inlays and flush perimeter architrave frame.',
    highlights: [
      'Continuous double-sided black anodized vertical accent channels',
      'Micro-beveled 54 mm flush perimeter jamb',
      'Zero-sag 316L stainless concealed barrel hinges',
    ],
    accentTone: 'gold',
    sceneJumpProgress: 0.91,
    visualType: 'door-white',
  },
  {
    id: 'dr-03',
    code: 'DR-03',
    name: 'Honey Teak Hero',
    categoryLabel: 'Signature Centerpiece Door',
    filterCategory: 'doors-pivots',
    alloy: 'Select Honey Teak + Concealed Steel Core',
    finish: 'Warm Reddish Teak / Obsidian Bars',
    glazingOrCore: '56 mm Full-Height Hero Leaf (2,740 mm)',
    rating: 'Flagship Entry · Heavy-Duty Pivot',
    summary:
      'The signature TAITON centerpiece door from Scene 07: warm honey-red teak timber inlaid with three horizontal obsidian bars and marine-grade concealed hinges.',
    highlights: [
      'Precision triple horizontal anodized inlay bars front & back',
      '2,740 mm architectural full-height leaf geometry',
      'Smooth 95° inward-swing concealed barrel articulation',
    ],
    accentTone: 'gold',
    sceneJumpProgress: 0.94,
    visualType: 'door-teak',
  },
  {
    id: 'dr-04',
    code: 'DR-04',
    name: 'Beige Line Partition',
    categoryLabel: 'Contemporary Cross-Groove Series',
    filterCategory: 'partitions',
    alloy: 'Laminated Timber + Anodized Trim',
    finish: 'Warm Stone Beige / Matte Black',
    glazingOrCore: '54 mm Asymmetric Grooved Leaf',
    rating: '±0.05 mm Inlay Alignment',
    summary:
      'Warm stone-beige interior partition door featuring asymmetric horizontal and vertical matte-black architectural shadow grooves across both faces.',
    highlights: [
      'Asymmetric cross-axis milled anodized groove inlay',
      'Color-matched perimeter jamb architrave',
      'Acoustic magnetic latch lockset included',
    ],
    accentTone: 'blue',
    sceneJumpProgress: 0.91,
    visualType: 'door-beige',
  },
  {
    id: 'dr-05',
    code: 'DR-05',
    name: 'Obsidian Vision',
    categoryLabel: 'Monolithic Glazed Door Series',
    filterCategory: 'partitions',
    alloy: 'Matte Charcoal Aluminium + Tempered Glass',
    finish: 'Obsidian Charcoal / Clear Vision Glass',
    glazingOrCore: '1,680 mm Full-Height Vertical Vision Slot',
    rating: '10 mm Tempered Safety Glass',
    summary:
      'Monolithic matte charcoal-black slab pierced by a full-height vertical clear-glass vision slot framed in slim black anodized glazing beads.',
    highlights: [
      '1,680 mm vertical through-cut architectural vision aperture',
      'Flush-milled anodized perimeter glazing bead',
      'Designed for executive suites and studio thresholds',
    ],
    accentTone: 'gold',
    sceneJumpProgress: 0.91,
    visualType: 'door-obsidian',
  },
];
