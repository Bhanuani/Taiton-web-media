export type SceneId =
  | 'glass-controller-2017'
  | 'automatic-doors-2018'
  | 'rfid-digital-locks-2019'
  | 'maxia-shower-cubicles-2019'
  | 'wardrobe-profiles-2020'
  | 'tavic-partitions-2021'
  | 'railing-2022'
  | 'sliding-folding-doors-2023'
  | 'times-glass-2024'
  | 'emboss-glass-5d-2024'
  | 'kitchen-profiles-2025'
  | 'trillions-doors-2026'
  | 'trillions-windows-2027';

export interface CameraKeyframe {
  progress: number;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  roll?: number;
}

export interface SceneMetadata {
  index: number;
  code: string;
  year: number;
  id: SceneId;
  title: string;
  subtitle: string;
  caption: string;
  range: [number, number];
  cameraAngleLabel: string;
  accentHex: string;
  isPlaceholder?: boolean;
}

export interface ApplicationSpec {
  id: string;
  code: string;
  name: string;
  category: string;
  alloy: string;
  finish: string;
  glassSpec: string;
  loadRating: string;
  summary: string;
  highlights: string[];
  position: [number, number, number];
}

export type DrawerSection = 'about' | 'products' | 'applications' | 'contact' | null;

export interface DeviceTier {
  tier: 'low' | 'mid' | 'high';
  isMobile: boolean;
  isTablet: boolean;
  isLowEnd: boolean;
  enableAntialias: boolean;
  dpr: [number, number];
  particleCount: number;
  enableTransmission: boolean;
  shadowMapSize: number;
  envResolution: number;
}
