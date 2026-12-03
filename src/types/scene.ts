export type SceneId =
  | 'monolith'
  | 'approach'
  | 'profiles'
  | 'enclosure'
  | 'inspection'
  | 'applications'
  | 'finale';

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
  id: SceneId;
  title: string;
  subtitle: string;
  caption: string;
  range: [number, number];
  cameraAngleLabel: string;
  accentHex: string;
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
  isMobile: boolean;
  isTablet: boolean;
  dpr: [number, number];
  particleCount: number;
  enableTransmission: boolean;
  shadowMapSize: number;
  envResolution: number;
}
