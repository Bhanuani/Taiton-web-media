import type { TProWallInstallationConfig } from '../../tproTypes';

export type TelescopicConfigId =
  | '1+0'
  | '1+1'
  | '2+0'
  | '2+1'
  | '3+0'
  | '3+1'
  | '4+0'
  | '4+1';

export type TelescopicFeatureId =
  | 'configuration'
  | 'adjustment'
  | 'profile-finish'
  | 'glass'
  | 'handles'
  | 'view-360';

export type TelescopicDutyGrade = 'normal-60kg' | 'hd-80kg';

export type TelescopicFinishCode = 'BM' | 'BG' | 'RG' | 'GRY' | 'CHM';

export type TelescopicHandleSku = 'TAV-HL-35' | 'TAV-H-35' | 'TAV-STH';

export type TelescopicGlassTypeId = 'clear' | 'aqua-tint' | 'fluted' | 'smoked';

export type TelescopicHandleSide = 'left' | 'right';

export type TelescopicSlideDirection = 'left' | 'right';

export type TelescopicSourceConfidence = 'verified-pdf' | 'partial-not-specified';

export interface TelescopicConfigSpec {
  id: TelescopicConfigId;
  catalogueCode: string;
  label: string;
  slidingPanelCount: 1 | 2 | 3 | 4;
  fixedPanelCount: 0 | 1;
  /** Number of parallel overhead tracks required by the stepped PLAN & SECTION geometry */
  trackCount: 1 | 2 | 3 | 4 | 5;
  requiresWallPocketExtension: boolean;
  supportedDuties: readonly TelescopicDutyGrade[];
  defaultDuty: TelescopicDutyGrade;
  kitCodes: {
    normal?: string;
    hd?: string;
    fixedHardware?: string;
  };
  trackProfileCode: 'TAV-TT' | 'TAV-HD-TT';
  coverProfileCode: 'TAV-TT-COVER' | 'TAV-HD-TT-COVER';
  thumbnail: string;
  mechanismSummary: string;
  sourcePage: number;
  priceTablePage: number;
  sourceConfidence: TelescopicSourceConfidence;
  missingSpecifications: readonly string[];
}

export interface TelescopicFinishSwatch {
  code: TelescopicFinishCode;
  name: string;
  primaryHex: string;
  metalness: number;
  roughness: number;
  sourcePage: number;
}

export interface TelescopicHandleSpec {
  sku: TelescopicHandleSku;
  name: string;
  visualType: 'latch-recessed' | 'flush-pocket' | 'stick-bar';
  supportedFinishes: readonly TelescopicFinishCode[];
  priceListFinishes: readonly TelescopicFinishCode[];
  thumbnail: string;
  specificationNote: string;
  sourcePage: number;
  sourceConfidence: TelescopicSourceConfidence;
  missingSpecifications: readonly string[];
}

export interface TelescopicGlassSpec {
  id: TelescopicGlassTypeId;
  name: string;
  thicknessNote: string;
  tintHex: string;
  opacity: number;
  isFluted?: boolean;
  sourcePage: number;
}

export interface TelescopicProfileExtrusionSpec {
  code: string;
  name: string;
  widthMm: number;
  depthMm: number;
  hookLipMm?: number;
  glassSlotMm?: number;
  sourcePage: number;
}

export interface TelescopicOpeningInput {
  unit: 'mm' | 'ft-in';
  widthMm: number;
  heightMm: number;
  handleSide: TelescopicHandleSide;
  directionConfirmedByUser: boolean;
}

export interface TelescopicSystemState {
  configId: TelescopicConfigId;
  duty: TelescopicDutyGrade;
  finishCode: TelescopicFinishCode;
  handleSku: TelescopicHandleSku;
  handleFinishCode: TelescopicFinishCode;
  glassTypeId: TelescopicGlassTypeId;
  includeLock: boolean;
  opening: TelescopicOpeningInput;
  wallPlacement?: TProWallInstallationConfig;
}

export interface TelescopicDirectionRecommendation {
  recommendedHandleSide: TelescopicHandleSide;
  recommendedSlideDirection: TelescopicSlideDirection;
  confidence: 'clear-space' | 'ambiguous-needs-confirmation';
  leftWallFraction: number;
  rightWallFraction: number;
  reason: string;
}

export interface TelescopicDimensionValidation {
  panelCount: number;
  slidingPanelCount: number;
  fixedPanelCount: number;
  estimatedPanelWidthMm: number;
  panelHeightMm: number;
  isWithinCatalogPanelLimits: boolean;
  blocksConfirmation: boolean;
  blockingReason?: string;
  perConfigLimitNote: string;
  warnings: readonly string[];
}
