import * as THREE from 'three';
import { getProceduralTextures } from './textures';

export interface TaitonMaterialSet {
  blackChrome: THREE.MeshPhysicalMaterial;
  anodizedAluminium: THREE.MeshStandardMaterial;
  silverAluminium: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  titaniumAccent: THREE.MeshPhysicalMaterial;
  clearGlass: THREE.MeshPhysicalMaterial;
  smokedGlass: THREE.MeshPhysicalMaterial;
  naturalWood: THREE.MeshStandardMaterial;
  architecturalStone: THREE.MeshStandardMaterial;
  acousticGasket: THREE.MeshStandardMaterial;
  thermalBreakCore: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createTaitonMaterials(enableTransmission: boolean): TaitonMaterialSet {
  const textures = getProceduralTextures();

  // Black anodized architectural aluminium with crisp metallic reflections
  const blackChrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#343C46'),
    metalness: 0.84,
    roughness: 0.21,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.0022,
    clearcoat: 0.84,
    clearcoatRoughness: 0.1,
    envMapIntensity: 2.55,
  });

  // Graphite architectural extrusion & pedestals
  const anodizedAluminium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3E4854'),
    metalness: 0.82,
    roughness: 0.28,
    roughnessMap: textures.anodizedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.0025,
    envMapIntensity: 2.15,
  });

  // Brushed steel-silver architectural aluminium
  const silverAluminium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#BCC6D2'),
    metalness: 0.92,
    roughness: 0.22,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.003,
    envMapIntensity: 2.1,
  });

  // Brushed 316L stainless steel
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C4CCD4'),
    metalness: 0.94,
    roughness: 0.21,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.0035,
    envMapIntensity: 1.95,
  });

  // Mirror-polished architectural stainless/chrome with faint optical micro-polish
  const chrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#EBF0F5'),
    metalness: 0.97,
    roughness: 0.065,
    roughnessMap: textures.brushedRoughness,
    clearcoat: 0.72,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    envMapIntensity: 2.55,
  });

  // Realistic brushed champagne brass/gold PVD hardware
  const titaniumAccent = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#CBA86E'),
    metalness: 0.92,
    roughness: 0.18,
    roughnessMap: textures.goldExtrusionRoughness,
    bumpMap: textures.goldExtrusionBump,
    bumpScale: 0.0022,
    clearcoat: 0.48,
    clearcoatRoughness: 0.1,
    envMapIntensity: 2.15,
  });

  // Crystal-clear natural low-iron tempered architectural glass (16mm thickness & edge refraction)
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E2F2FA'),
    metalness: 0.02,
    roughness: 0.035,
    transmission: enableTransmission ? 0.94 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.32,
    ior: 1.52,
    thickness: 0.22,
    attenuationColor: new THREE.Color('#CBE2E8'),
    attenuationDistance: 2.2,
    specularIntensity: 1.0,
    specularColor: new THREE.Color('#FFFFFF'),
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 2.95,
    side: THREE.DoubleSide,
  });

  // Warm bronze-grey architectural interior glass with realistic mineral tint
  const smokedGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D8CCC0'),
    metalness: 0.04,
    roughness: 0.045,
    transmission: enableTransmission ? 0.84 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.44,
    ior: 1.52,
    thickness: 0.22,
    attenuationColor: new THREE.Color('#BFA98C'),
    attenuationDistance: 1.45,
    specularIntensity: 1.0,
    specularColor: new THREE.Color('#FFF6EA'),
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.98,
    envMapIntensity: 2.7,
    side: THREE.DoubleSide,
  });

  // Natural architectural walnut/oak wood veneer
  const naturalWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C4AF95'),
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.009,
    metalness: 0.04,
    roughness: 0.52,
    envMapIntensity: 1.05,
  });

  // Honed dark architectural concrete / basalt plinths with fine mineral surface relief
  const architecturalStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#424A54'),
    map: textures.stoneColor,
    bumpMap: textures.stoneColor,
    bumpScale: 0.004,
    roughnessMap: textures.anodizedRoughness,
    metalness: 0.08,
    roughness: 0.64,
    envMapIntensity: 0.72,
  });

  const acousticGasket = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B1E22'),
    metalness: 0.05,
    roughness: 0.85,
    envMapIntensity: 0.4,
  });

  const thermalBreakCore = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#292D32'),
    metalness: 0.1,
    roughness: 0.65,
    envMapIntensity: 0.65,
  });

  return {
    blackChrome,
    anodizedAluminium,
    silverAluminium,
    brushedSteel,
    chrome,
    titaniumAccent,
    clearGlass,
    smokedGlass,
    naturalWood,
    architecturalStone,
    acousticGasket,
    thermalBreakCore,
    dispose: () => {
      blackChrome.dispose();
      anodizedAluminium.dispose();
      silverAluminium.dispose();
      brushedSteel.dispose();
      chrome.dispose();
      titaniumAccent.dispose();
      clearGlass.dispose();
      smokedGlass.dispose();
      naturalWood.dispose();
      architecturalStone.dispose();
      acousticGasket.dispose();
      thermalBreakCore.dispose();
    },
  };
}
