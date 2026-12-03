import * as THREE from 'three';
import { getProceduralTextures } from './textures';

export interface TaitonMaterialSet {
  blackChrome: THREE.MeshPhysicalMaterial;
  anodizedAluminium: THREE.MeshStandardMaterial;
  silverAluminium: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  titaniumAccent: THREE.MeshStandardMaterial;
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
    color: new THREE.Color('#252A31'),
    metalness: 0.9,
    roughness: 0.18,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.002,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
    envMapIntensity: 2.25,
  });

  // Graphite architectural extrusion & pedestals
  const anodizedAluminium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2C343D'),
    metalness: 0.86,
    roughness: 0.3,
    roughnessMap: textures.anodizedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.0025,
    envMapIntensity: 1.75,
  });

  // Brushed steel-silver architectural aluminium
  const silverAluminium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#AEB8C2'),
    metalness: 0.93,
    roughness: 0.25,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.003,
    envMapIntensity: 1.85,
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

  // Mirror-polished architectural chrome
  const chrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E6EAEE'),
    metalness: 0.98,
    roughness: 0.07,
    clearcoat: 0.55,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.25,
  });

  // Realistic brushed champagne gold hardware
  const titaniumAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C6A46A'),
    metalness: 0.92,
    roughness: 0.2,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.002,
    envMapIntensity: 1.9,
  });

  // Crystal-clear natural low-iron tempered glass
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E8EEF2'),
    metalness: 0.03,
    roughness: 0.04,
    transmission: enableTransmission ? 0.92 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.3,
    ior: 1.52,
    thickness: 0.16,
    attenuationColor: new THREE.Color('#D4E0E7'),
    attenuationDistance: 2.4,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.96,
    envMapIntensity: 2.2,
    side: THREE.DoubleSide,
  });

  // Subtle warm bronze-beige architectural interior glass
  const smokedGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#DDD0BE'),
    metalness: 0.04,
    roughness: 0.05,
    transmission: enableTransmission ? 0.8 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.44,
    ior: 1.52,
    thickness: 0.16,
    attenuationColor: new THREE.Color('#C9B396'),
    attenuationDistance: 1.6,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.92,
    envMapIntensity: 2.1,
    side: THREE.DoubleSide,
  });

  // Natural architectural walnut/oak wood veneer
  const naturalWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C4AF95'),
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.008,
    metalness: 0.04,
    roughness: 0.54,
    envMapIntensity: 0.95,
  });

  // Honed dark architectural concrete / basalt plinths
  const architecturalStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#424952'),
    map: textures.stoneColor,
    metalness: 0.06,
    roughness: 0.68,
    envMapIntensity: 0.55,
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
