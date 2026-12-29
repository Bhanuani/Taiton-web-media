import * as THREE from 'three';
import type { TProDoorMechanism } from './tproTypes';

export interface TProDoorGeometrySpec {
  width: number;
  height: number;
  depth: number;
  mechanism: TProDoorMechanism;
  leafCount: 1 | 2;
  profileStyle: 'slim' | 'standard' | 'french-grid' | 'mid-rail';
  profileColorHex: string;
  profileMetalness: number;
  profileRoughness: number;
  glassColorHex: string;
  glassOpacity: number;
  glassRoughness: number;
  handleColorHex: string;
  handleStyle: 'lever' | 'pull-bar' | 'recessed';
  hingeSide: 'left' | 'right';
}

export interface TProComputedDoorLayout {
  outerWidth: number;
  outerHeight: number;
  frameDepth: number;
  jambWidth: number;
  innerWidth: number;
  innerHeight: number;
  sillHeight: number;
  headerHeight: number;
  stileWidth: number;
  leafThickness: number;
  maxSwingRadians: number;
  maxSlideDistance: number;
}

export function computeDoorLayout(spec: TProDoorGeometrySpec): TProComputedDoorLayout {
  const outerWidth = Math.max(0.45, spec.width);
  const outerHeight = Math.max(0.8, spec.height);
  const frameDepth = Math.max(0.055, spec.depth);

  const profileScale = spec.profileStyle === 'slim' ? 0.78 : 1;
  const jambWidth = THREE.MathUtils.clamp(outerWidth * 0.052 * profileScale, 0.032, 0.085);
  const sillHeight = THREE.MathUtils.clamp(outerHeight * 0.014, 0.012, 0.03);
  const headerHeight =
    spec.mechanism === 'sliding' || spec.mechanism === 'folding'
      ? jambWidth * 1.45
      : jambWidth;

  const innerWidth = Math.max(0.25, outerWidth - jambWidth * 2);
  const innerHeight = Math.max(0.5, outerHeight - headerHeight - sillHeight);
  const stileWidth = THREE.MathUtils.clamp(innerWidth * 0.068 * profileScale, 0.028, 0.075);
  const leafThickness = THREE.MathUtils.clamp(frameDepth * 0.56, 0.028, 0.052);

  // Sliding travel stays strictly within the outer frame opening width
  const leafWidthForSlide = innerWidth * 0.52;
  const maxSlideDistance = Math.max(0.12, innerWidth - leafWidthForSlide - 0.012);

  return {
    outerWidth,
    outerHeight,
    frameDepth,
    jambWidth,
    innerWidth,
    innerHeight,
    sillHeight,
    headerHeight,
    stileWidth,
    leafThickness,
    maxSwingRadians: spec.mechanism === 'pivot' ? 1.18 : 1.32,
    maxSlideDistance,
  };
}

export function createProfileMaterial(spec: TProDoorGeometrySpec): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.profileColorHex),
    metalness: THREE.MathUtils.clamp(spec.profileMetalness, 0.1, 0.95),
    roughness: THREE.MathUtils.clamp(spec.profileRoughness, 0.15, 0.85),
  });
}

export function createGlassMaterial(spec: TProDoorGeometrySpec): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.glassColorHex),
    transparent: true,
    opacity: THREE.MathUtils.clamp(spec.glassOpacity, 0.18, 0.92),
    roughness: THREE.MathUtils.clamp(spec.glassRoughness, 0.04, 0.72),
    metalness: 0.08,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    reflectivity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

export function createHardwareMaterial(spec: TProDoorGeometrySpec): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.handleColorHex),
    metalness: 0.84,
    roughness: 0.24,
  });
}
