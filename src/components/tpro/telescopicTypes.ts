export type TelescopicFinishCode = 'BM' | 'BG' | 'RG' | 'GRY' | 'CHM';

export type TelescopicConfigNotation =
  | '1+0'
  | '1+1'
  | '2+0'
  | '2+1'
  | '3+0'
  | '3+1'
  | '4+0 HD'
  | '4+1 HD';

export type TelescopicVerificationStatus = 'CATALOGUE_VERIFIED' | 'NOT_VERIFIED';

export type TelescopicCategoryId =
  | 'shower-enclosure'
  | 'office-partition'
  | 'automatic-door'
  | 'patch-fittings'
  | 'aluminium-door'
  | 'aluminium-window';

export interface TelescopicCategoryOption {
  id: TelescopicCategoryId;
  label: string;
  enabled: boolean;
  badge: string;
}

export interface TelescopicFinishMeta {
  code: TelescopicFinishCode;
  name: string;
  swatchHex: string;
  metalness: number;
  roughness: number;
}

export interface TelescopicVariantRecord {
  label: string;
  duty: 'Normal' | 'Heavy Duty';
  loadRating: string;
  availableFinishes: TelescopicFinishCode[];
  pricesByFinish: Partial<Record<TelescopicFinishCode, string>>;
}

export interface TelescopicConfigurationRecord {
  code: string;
  notation: TelescopicConfigNotation;
  name: string;
  slidingShutters: number;
  secondSlotCount: number;
  description: string;
  sourceCatalogue: string;
  manifestSourcePage: number | null;
  pricingSourcePage: number | null;
  thumbnail: string | null;
  variants: TelescopicVariantRecord[];
  compatibleKitCodes: string[];
  verificationStatus: TelescopicVerificationStatus;
  missingTechnicalSpecs: readonly string[];
  /** Explicit flag: mechanical movement drawings are not yet verified in workspace. */
  mechanicsVerified: false;
}

export type TelescopicHardwareGroup =
  | 'track'
  | 'handle'
  | 'lock'
  | 'connector'
  | 'fixed_hardware'
  | 'kit'
  | 'strip';

export interface TelescopicHardwareOption {
  code: string;
  name: string;
  group: TelescopicHardwareGroup;
  thumbnail: string | null;
  finishes: string[];
  variants: string[];
  priceLabel: string;
  sourceCatalogue: string;
  sourcePage: number | null;
  verificationStatus: TelescopicVerificationStatus;
  needsManualReview?: boolean;
}

export interface TelescopicSelectedHardware {
  trackCoverCode: string | null;
  handleCode: string | null;
  lockCode: string | null;
  connectorCode: string | null;
  fixedHardwareCode: string | null;
  kitCode: string | null;
  stripCodes: string[];
}

export interface NormalizedPoint {
  x: number; // 0..1 relative to original image width
  y: number; // 0..1 relative to original image height
}

export type OpeningDrawingTool = 'pen' | 'polygon' | 'eraser' | 'pan';

export interface OpeningSelection {
  tool: 'pen' | 'polygon';
  points: NormalizedPoint[];
  closed: boolean;
  confirmed: boolean;
  smoothed?: boolean;
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
    centerX: number;
    centerY: number;
  };
}

export type OpeningAnalysisErrorCode =
  | 'missing_key'
  | 'invalid_key'
  | 'quota_exceeded'
  | 'network_error'
  | 'timeout'
  | 'invalid_json'
  | 'image_error'
  | 'http_error';

export interface OpeningAnalysisResult {
  status: 'gemini_ok' | 'gemini_error' | 'manual_only';
  modelUsed?: string;
  errorCode?: OpeningAnalysisErrorCode;
  errorMessage?: string;
  roomGeometry?: string;
  wallFloorBoundaries?: string;
  existingOpening?: string;
  perspectiveNotes?: string;
  lightingAndShadows?: string;
  obstructions?: string[];
  estimatedWidthMm?: number | null;
  estimatedHeightMm?: number | null;
  dimensionConfidence?: 'low' | 'medium' | 'high' | 'none';
  confidenceNote?: string;
  analyzedAt: number;
}

export const TELESCOPIC_CATEGORY_OPTIONS: readonly TelescopicCategoryOption[] = [
  { id: 'shower-enclosure', label: 'Shower Enclosure', enabled: false, badge: 'Coming Soon' },
  { id: 'office-partition', label: 'Office Partition', enabled: false, badge: 'Coming Soon' },
  { id: 'automatic-door', label: 'Automatic Door', enabled: false, badge: 'Coming Soon' },
  { id: 'patch-fittings', label: 'Patch Fittings', enabled: false, badge: 'Coming Soon' },
  { id: 'aluminium-door', label: 'Aluminium Door', enabled: true, badge: 'Available' },
  { id: 'aluminium-window', label: 'Aluminium Window', enabled: false, badge: 'Coming Soon' },
];

export const TELESCOPIC_FINISH_META: Record<TelescopicFinishCode, TelescopicFinishMeta> = {
  BM: {
    code: 'BM',
    name: 'Black Matt',
    swatchHex: '#252427',
    metalness: 0.62,
    roughness: 0.42,
  },
  BG: {
    code: 'BG',
    name: 'Brush Gold',
    swatchHex: '#CCA04C',
    metalness: 0.88,
    roughness: 0.28,
  },
  RG: {
    code: 'RG',
    name: 'Rose Gold',
    swatchHex: '#CE8C76',
    metalness: 0.9,
    roughness: 0.24,
  },
  GRY: {
    code: 'GRY',
    name: 'Grey',
    swatchHex: '#6F737A',
    metalness: 0.72,
    roughness: 0.34,
  },
  CHM: {
    code: 'CHM',
    name: 'Champagne',
    swatchHex: '#B6A07E',
    metalness: 0.82,
    roughness: 0.3,
  },
};

export const TELESCOPIC_MISSING_SPECS: readonly string[] = [
  'Track cross-section dimensions (NOT_VERIFIED)',
  'Exact multi-track channel spacing (NOT_VERIFIED)',
  'Shutter profile dimensions & wall thickness (NOT_VERIFIED)',
  'Roller carriage dimensions & wheel specs (NOT_VERIFIED)',
  'Soft-close mechanism specifications (NOT_VERIFIED)',
  'Floor guide and stopper specifications (NOT_VERIFIED)',
  'Synchronization / telescopic linkage ratios (NOT_VERIFIED)',
  'Installation clearances & pocket depths (NOT_VERIFIED)',
  'Complete system glass thickness compatibility (NOT_VERIFIED)',
  'Exact stacking order & movement CAD drawings (NOT_VERIFIED)',
];

export const DIMENSION_VALIDATION_MESSAGE =
  'Technical dimension validation unavailable. Please confirm dimensions with the TAITON technical team.';

export const MAX_ROOM_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const ALLOWED_ROOM_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
