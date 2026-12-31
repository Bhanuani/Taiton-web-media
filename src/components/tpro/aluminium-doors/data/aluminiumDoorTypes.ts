export type TrillionsDoorType = 'single' | 'double' | 'double-transom';

export type TrillionsProfileCode =
  | '45-60'
  | '45-28'
  | '50-38'
  | '50-INVISIBLE'
  | '60-28';

export type TrillionsOpeningDirection = 'inside' | 'outside';
export type TrillionsHingeSide = 'left' | 'right';
export type TrillionsSourceConfidence =
  | 'verified-table'
  | 'visual-and-png'
  | 'visual-only'
  | 'conflict-noted';

export type TrillionsSkinType = '2.2 mm SPC' | '9 mm Wood' | '9 mm SPC';

export type TrillionsSurfaceFinishRule = 'same-as-door' | 'black-frame-only';

export type TrillionsApertureType =
  | 'none'
  | 'top-horizontal'
  | 'vertical-slot'
  | 'upper-tall-fluted'
  | 'arched-moulding'
  | 'top-transom';

export type TrillionsInlayPattern =
  | 'flush'
  | 'vertical-stepped-inlay'
  | 'horizontal-stepped-inlay'
  | 'vertical-spiral-motif'
  | 'vertical-crossbar-inlay'
  | 'triple-horizontal-inlay'
  | 'l-wrap-inlay'
  | 'raised-moulding-panels'
  | 'arched-moulding-panels'
  | 'woven-linen-transom';

export interface TrillionsSizeLimitSpec {
  skin: TrillionsSkinType;
  maxHeightMm: number;
  maxWidthMm: number;
  minHeightMm: number | null;
  minWidthMm: number | null;
}

export interface TrillionsProfileSpec {
  profileCode: TrillionsProfileCode;
  sourcePage: number;
  sourceConfidence: TrillionsSourceConfidence;
  doorLeafThicknessMm: number;
  doorSkinOptions: readonly TrillionsSkinType[];
  frameSizeMm: number;
  framePlanDrawingNote?: string;
  frameTypeLabel: string;
  supportedOpeningDirections: readonly TrillionsOpeningDirection[];
  application: 'Interior' | 'Interior & Exterior';
  hingeCodes: readonly string[];
  doorCloserCodes: readonly ('TSK-45' | 'TSK-60')[];
  doorStopperAvailable: boolean;
  dropDownSeal: boolean;
  singleSizeLimits: readonly TrillionsSizeLimitSpec[];
  doubleDoorConfirmationNote: string;
  leafWeightRangeKg: { min: number; max: number };
  extrusionSectionCodes?: readonly string[];
  missingSpecifications: readonly string[];
}

export interface TrillionsFinishSwatch {
  code: string;
  frameRule: TrillionsSurfaceFinishRule;
  primaryHex: string;
  grainDarkHex: string;
  grainLightHex: string;
  isSolidMatte: boolean;
  isWovenTextured?: boolean;
  sourcePage: number;
}

export type TrillionsHandleVisualModel =
  | 'flat-pill-rosette'
  | 'tapered-tubular-rosette'
  | 'flared-collar-barrel'
  | 'rosetteless-block';

export interface TrillionsHandleFinishVariant {
  finishName: string;
  finishCode: string;
  hex: string;
  collarHex?: string;
  isWoodFinish?: boolean;
  metalness: number;
  roughness: number;
  imageSrc: string;
}

export interface TrillionsHardwareOption {
  sku: string;
  aliasSkus?: readonly string[];
  category: 'handle' | 'hinge' | 'flush-bolt' | 'stopper' | 'closer';
  name: string;
  specificationSummary?: string;
  finishCodes: readonly string[];
  primaryHex: string;
  maxDoorWeightKg?: number | null;
  supportsDoorMatchingFinish?: boolean;
  handleShape?: 'cylindrical-lever' | 'angular-lever';
  handleVisualModel?: TrillionsHandleVisualModel;
  variants?: readonly TrillionsHandleFinishVariant[];
  hingeVisualStyle?: 'concealed-3d' | 'concealed-2d' | 'butterfly' | 'flag';
  sourcePage: number;
  sourceConfidence: TrillionsSourceConfidence;
  missingSpecifications?: readonly string[];
}

export interface TrillionsDoorDesignRecord {
  productId: string;
  productCode: string;
  hasOfficialProductCode: boolean;
  productName: string;
  collectionName: string;
  doorType: TrillionsDoorType;
  isDoubleDoor: boolean;
  hasOverheadTransom: boolean;
  sourcePage: number;
  sourceConfidence: TrillionsSourceConfidence;
  uploadedReferenceFileName: string | null;
  referenceThumbnail: string;
  compatibleProfileCodes: readonly TrillionsProfileCode[];
  defaultProfileCode: TrillionsProfileCode;
  frameFinishMode: 'match-door' | 'black-fixed';
  defaultFinishCode: string;
  supportedFinishCodes: readonly string[];
  inlayPattern: TrillionsInlayPattern;
  glassSpec: {
    hasGlass: boolean;
    apertureType: TrillionsApertureType;
    glassStyle: 'clear' | 'fluted' | null;
    glassThicknessMm: number | null;
    beadFinish: 'black' | 'silver' | 'match-door' | null;
    apertureLocationNote: string;
  };
  defaultHandleSku: string;
  hingeCountPerLeaf: 2 | 3;
  missingSpecifications: readonly string[];
}

export interface OpeningDimensionInput {
  unit: 'mm' | 'ft-in';
  widthMm: number;
  heightMm: number;
  wallDepthMm: number | null;
  openingDirection: TrillionsOpeningDirection;
  hingeSide: TrillionsHingeSide;
}

export interface ProfileCompatibilityResult {
  profile: TrillionsProfileSpec;
  compatible: boolean;
  requiresConfirmation: boolean;
  reasons: string[];
  warnings: string[];
}

export interface DoorSelectionValidationResult {
  hasCompatibleProfile: boolean;
  requiresDoubleDoorConfirmation: boolean;
  requiresMinimumConfirmation: boolean;
  compatibleProfiles: ProfileCompatibilityResult[];
  blockedReason: string | null;
  warnings: string[];
}
