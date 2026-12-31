export type TProFlowStep =
  | 'upload'
  | 'category-select'
  | 'analyzing'
  | 'door-type-size'
  | 'design-select'
  | 'telescopic-setup'
  | 'pen-select'
  | 'placing'
  | 'studio';

export type TProAnimationLifecycleState =
  | 'IDLE'
  | 'WELCOME_ANIMATION'
  | 'ENTERING_ROOM'
  | 'ROOM_ANALYSIS'
  | 'RECONSTRUCTION'
  | 'READY'
  | 'ERROR';

export type TProProductCategoryId =
  | 'shower-enclosure'
  | 'sliding-folding'
  | 'office-partition'
  | 'automatic-door'
  | 'patch-fittings'
  | 'aluminium-door'
  | 'telescopic-sliding'
  | 'aluminium-window';

export interface TProProductCategoryOption {
  id: TProProductCategoryId;
  label: string;
  enabled: boolean;
  statusLabel: string;
  description: string;
}

export const TPRO_GEMINI_MODEL_ID = 'gemini-helium' as const;
export type TProGeminiModel = typeof TPRO_GEMINI_MODEL_ID;

export interface TProRoomImageAsset {
  id: string;
  dataUrl: string;
  fileName: string;
  mimeType: string;
  source: 'gallery' | 'camera' | 'sample';
  width: number;
  height: number;
  bytes: number;
}

export interface TProPoint {
  x: number;
  y: number;
}

export interface TProNormalizedBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TProPenMode = 'pen' | 'freehand' | 'polygon' | 'eraser';

export type TProWallPlacementMode = 'inside-wall' | 'middle-wall' | 'outside-wall';

export interface TProWallInstallationConfig {
  mode: TProWallPlacementMode;
  /** User-entered or site-measured structural wall thickness in mm; null when not measured on site */
  wallThicknessMm: number | null;
  /** Manual depth fine-tune offset in mm (-120..+120) */
  manualDepthOffsetMm: number;
  /** Explicit honesty flag so the app never claims an unmeasured wall thickness is exact */
  wallThicknessIsAssumed: boolean;
}

export interface TProSelectionStroke {
  id: string;
  mode: TProPenMode;
  points: TProPoint[];
}

export interface TProSelectionRegion {
  mode: TProPenMode;
  strokes: TProSelectionStroke[];
  polygon: TProPoint[];
  bounds: TProNormalizedBox;
  manuallyAdjusted?: boolean;
  wallPlacement?: TProWallInstallationConfig;
  confirmedAt: number;
}

export interface TProRoomMetrics {
  brightness: number;
  warmth: number;
  coolToneRatio: number;
  edgeDensity: number;
  dominantHex: string;
  wallHex: string;
  floorHex: string;
  accentHex: string;
  aspectRatio: number;
}

export interface TProPerspectiveAnalysis {
  summary: string;
  cameraElevation: string;
  horizontalTiltDeg: number;
  verticalTiltDeg: number;
}

export interface TProLightingAnalysis {
  summary: string;
  ambientBrightness: number;
  lightDirection: 'left' | 'right' | 'top' | 'front';
  shadowDirection: string;
  colorTemperatureHex: string;
}

export type TProApiStatus = 'success' | 'fallback-no-key' | 'api-error';

export interface TProDetectedOpeningGeometry {
  corners?: {
    tl: TProPoint;
    tr: TProPoint;
    br: TProPoint;
    bl: TProPoint;
  };
  boundaries?: {
    leftX: number;
    rightX: number;
    topY: number;
    bottomY: number;
  };
  wallPlane?: string;
  floorIntersection?: string;
  cameraViewpoint?: string;
  perspectiveDirection?: 'straight-on' | 'angled-left' | 'angled-right' | 'low-angle' | 'high-angle';
  verticalAlignmentNote?: string;
  installationDepthEstimate?: string;
  cameraFacingSide?: 'front-face' | 'angled-front';
  detectionConfidence?: number;
  uncertainGeometry?: string[];
}

export interface TProDetailedRoomAnalysis {
  id: string;
  source: 'gemini-vision' | 'local-fallback';
  analysisMethod?: 'gemini-vision' | 'local-cv-fallback';
  apiStatus: TProApiStatus;
  apiErrorMessage?: string;
  apiHttpStatus?: number;
  modelUsed?: string;
  fallbackReason?: string;
  lowConfidenceWarning?: string;
  roomSummary: string;
  wallBoundaries: string[];
  floorBoundary: string;
  ceilingBoundary: string;
  existingDoorsAndWindows: string[];
  availableInstallArea: string;
  suggestedInstallBox?: TProNormalizedBox;
  openingGeometry?: TProDetectedOpeningGeometry;
  perspectiveAndAngle: TProPerspectiveAnalysis;
  lightingAndShadows: TProLightingAnalysis;
  existingObjects: string[];
  architecturalElements: string[];
  estimatedDimensions: string;
  measurementDisclaimer: string;
  warnings: string[];
  recommendations: string[];
  metrics: TProRoomMetrics;
  analyzedAt: number;
}

export type TProDoorMechanism = 'hinged' | 'sliding' | 'pivot' | 'folding';

export type TProDoorCustomizationFieldKey =
  | 'doorType'
  | 'profileDesign'
  | 'profileFinish'
  | 'glassType'
  | 'glassColor'
  | 'handle'
  | 'dimensions'
  | 'openingMechanism';

export interface TProDoorCustomizationOption {
  id: string;
  label: string;
  isPlaceholder?: boolean;
  mechanism?: TProDoorMechanism;
  hingeSide?: 'left' | 'right';
  panelCount?: 1 | 2;
  frameColorHex?: string;
  metalness?: number;
  roughness?: number;
  glassTintHex?: string;
  glassOpacity?: number;
  frosted?: boolean;
  handleStyle?: 'lever' | 'bar' | 'flush';
  profileStyle?: 'slim' | 'standard' | 'framed';
}

export interface TProDoorCustomizationGroup {
  key: TProDoorCustomizationFieldKey;
  label: string;
  options: TProDoorCustomizationOption[];
}

export interface TProAluminiumDoorProductSpec {
  id: string;
  isDevelopmentPlaceholder: boolean;
  productCode?: string;
  name: string;
  subtitle: string;
  referenceImageUrl?: string;
  priceLabel?: string;
  defaultMechanism: TProDoorMechanism;
  defaultHingeSide: 'left' | 'right';
  defaultOptions: Partial<Record<TProDoorCustomizationFieldKey, string>>;
  customizationGroups: TProDoorCustomizationGroup[];
  specificationNotes?: string[];
}

export type TProSelectedDoorOptions = Partial<Record<TProDoorCustomizationFieldKey, string>>;

export interface TProResolvedDoorVisuals {
  mechanism: TProDoorMechanism;
  hingeSide: 'left' | 'right';
  panelCount: 1 | 2;
  frameColorHex: string;
  metalness: number;
  roughness: number;
  glassTintHex: string;
  glassOpacity: number;
  frosted: boolean;
  handleStyle: 'lever' | 'bar' | 'flush';
  profileStyle: 'slim' | 'standard' | 'framed';
}

export interface TProDoorPlacementResult {
  selectionRegion: TProSelectionRegion;
  alignedBounds: TProNormalizedBox;
  placementGuidance: string;
  fitWarnings: string[];
  apiStatus: TProApiStatus;
  apiErrorMessage?: string;
  apiHttpStatus?: number;
  placedAt: number;
}

export type TProFinishCode = 'SSS' | 'BM' | 'GP' | 'RGP' | 'PSS' | (string & {});

export interface TProCatalogProductMeta {
  productCode: string;
  title: string;
  categoryId: string;
  thumbnail: string | null;
  summary: string | null;
  priceLabel: string;
  availableFinishes: TProFinishCode[];
  sourcePage?: number | string;
}

export interface TProChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  source?: 'gemini' | 'local';
  apiError?: string;
}
