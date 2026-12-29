export type TProRoomType =
  | 'bathroom'
  | 'office'
  | 'living-lobby'
  | 'bedroom-wardrobe'
  | 'puja-feature'
  | 'conference';

export type TProFinishCode = 'SSS' | 'BM' | 'GP' | 'RGP';

export type TProPlacementVerdict = 'should' | 'avoid' | 'enhance';

export type TProEquipmentKind =
  | 'shower-enclosure'
  | 'patch-door'
  | 'sensor-sliding-door'
  | 'office-partition'
  | 'sliding-folding'
  | 'pull-handle'
  | 'smart-lock'
  | 'floor-spring'
  | 'concealed-hinge'
  | 'embossed-panel'
  | 'magnetic-seal'
  | 'acoustic-wall';

export type TProCameraPreset = 'isometric' | 'front' | 'top' | 'walkin';

export type TProViewMode = '3d-fitted' | 'hybrid-photo' | 'compare' | 'blueprint';

export type TProGeminiModel = 'gemini-2.5-flash' | 'gemini-2.5-pro';

export interface TProVec3 {
  x: number;
  y: number;
  z: number;
}

export interface TProCatalogProductMeta {
  productCode: string;
  title: string;
  categoryId: string;
  thumbnail: string | null;
  summary: string | null;
  priceLabel: string;
  availableFinishes: string[];
  sourcePage?: number;
}

export interface TProPlacementItem {
  id: string;
  verdict: TProPlacementVerdict;
  kind: TProEquipmentKind;
  productCode: string;
  label: string;
  zone: string;
  position: TProVec3;
  rotationY?: number;
  scale?: number;
  clearanceSpec: string;
  reason: string;
  tip?: string;
  estimatedQty?: string;
  catalogMeta?: TProCatalogProductMeta | null;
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

export interface TProRoomAnalysis {
  id: string;
  source: 'gemini-vision' | 'local-smart';
  modelUsed?: string;
  roomType: TProRoomType;
  roomTitle: string;
  confidence: number;
  dimensionsEstimate: string;
  summary: string;
  recommendedFinish: TProFinishCode;
  lightingMood: 'warm' | 'cool' | 'neutral' | 'luxury';
  estimatedBudgetRange: string;
  keyObservations: string[];
  wallColorHex: string;
  floorColorHex: string;
  accentColorHex: string;
  items: TProPlacementItem[];
  enhancementChecklist: string[];
  metrics?: TProRoomMetrics;
  analyzedAt: number;
}

export interface TProChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  source?: 'gemini' | 'local';
  referencedCodes?: string[];
}

export interface TProRoomPreset {
  id: string;
  roomType: TProRoomType;
  title: string;
  subtitle: string;
  tag: string;
  imageUrl: string;
  accentHex: string;
}

export const TPRO_ROOM_TYPE_LABELS: Record<TProRoomType, string> = {
  bathroom: 'Bathroom & Shower',
  office: 'Office & Cabin',
  'living-lobby': 'Entrance & Lobby',
  'bedroom-wardrobe': 'Bedroom & Wardrobe',
  'puja-feature': 'Puja & Feature Wall',
  conference: 'Conference & Studio',
};

export const TPRO_FINISH_OPTIONS: Array<{
  code: TProFinishCode;
  name: string;
  shortName: string;
  hex: string;
  metalness: number;
  roughness: number;
  swatchHex: string;
}> = [
  {
    code: 'SSS',
    name: 'Satin Stainless Steel',
    shortName: 'Satin Steel',
    hex: '#cfd4dc',
    metalness: 0.88,
    roughness: 0.24,
    swatchHex: '#D9DCE0',
  },
  {
    code: 'BM',
    name: 'Black Matt Anodized',
    shortName: 'Black Matt',
    hex: '#202226',
    metalness: 0.62,
    roughness: 0.42,
    swatchHex: '#252427',
  },
  {
    code: 'GP',
    name: 'Gold Polished PVD',
    shortName: 'Polished Gold',
    hex: '#d9a744',
    metalness: 0.94,
    roughness: 0.16,
    swatchHex: '#D9A744',
  },
  {
    code: 'RGP',
    name: 'Rose Gold Polished',
    shortName: 'Rose Gold',
    hex: '#c98068',
    metalness: 0.92,
    roughness: 0.18,
    swatchHex: '#C67B62',
  },
];
