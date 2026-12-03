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

  // Black anodized architectural aluminium
  const blackChrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#22262C'),
    metalness: 0.88,
    roughness: 0.24,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.002,
    clearcoat: 0.52,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.65,
  });

  // Deep charcoal architectural extrusion
  const anodizedAluminium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#292D32'),
    metalness: 0.84,
    roughness: 0.34,
    roughnessMap: textures.anodizedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.0025,
    envMapIntensity: 1.45,
  });

  // Brushed silver architectural aluminium
  const silverAluminium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#B8BEC4'),
    metalness: 0.92,
    roughness: 0.28,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.003,
    envMapIntensity: 1.6,
  });

  // Brushed 316L stainless steel
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C2C8CE'),
    metalness: 0.94,
    roughness: 0.22,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.0035,
    envMapIntensity: 1.75,
  });

  // Mirror-polished architectural chrome
  const chrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E3E7EB'),
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.06,
    envMapIntensity: 2.0,
  });

  // Realistic brushed champagne gold hardware
  const titaniumAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#D6C1A0'),
    metalness: 0.9,
    roughness: 0.22,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.002,
    envMapIntensity: 1.65,
  });

  // Crystal-clear natural low-iron tempered glass
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F2F6F8'),
    metalness: 0.02,
    roughness: 0.04,
    transmission: enableTransmission ? 0.92 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.3,
    ior: 1.52,
    thickness: 0.16,
    attenuationColor: new THREE.Color('#D8E2E7'),
    attenuationDistance: 2.4,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.92,
    envMapIntensity: 1.85,
    side: THREE.DoubleSide,
  });

  // Subtle warm beige-tinted architectural interior glass
  const smokedGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#EAE0D2'),
    metalness: 0.03,
    roughness: 0.05,
    transmission: enableTransmission ? 0.84 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.42,
    ior: 1.52,
    thickness: 0.16,
    attenuationColor: new THREE.Color('#D8C6AD'),
    attenuationDistance: 1.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.9,
    envMapIntensity: 1.8,
    side: THREE.DoubleSide,
  });

  // Natural architectural walnut/oak wood veneer
  const naturalWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C8B49A'),
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.008,
    metalness: 0.04,
    roughness: 0.56,
    envMapIntensity: 0.85,
  });

  // Honed warm architectural limestone/travertine plinths
  const architecturalStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E3DCD1'),
    map: textures.stoneColor,
    metalness: 0.04,
    roughness: 0.72,
    envMapIntensity: 0.7,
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
