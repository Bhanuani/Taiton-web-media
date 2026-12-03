import * as THREE from 'three';
import { getProceduralTextures } from './textures';

export interface TaitonMaterialSet {
  blackChrome: THREE.MeshPhysicalMaterial;
  anodizedAluminium: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  titaniumAccent: THREE.MeshStandardMaterial;
  clearGlass: THREE.MeshPhysicalMaterial;
  smokedGlass: THREE.MeshPhysicalMaterial;
  acousticGasket: THREE.MeshStandardMaterial;
  thermalBreakCore: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createTaitonMaterials(enableTransmission: boolean): TaitonMaterialSet {
  const textures = getProceduralTextures();

  const blackChrome = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#141820'),
    metalness: 0.9,
    roughness: 0.2,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.002,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.95,
  });

  const anodizedAluminium = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191d24'),
    metalness: 0.88,
    roughness: 0.34,
    roughnessMap: textures.anodizedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.003,
    envMapIntensity: 1.55,
  });

  const brushedSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b6bec9'),
    metalness: 0.94,
    roughness: 0.24,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.004,
    envMapIntensity: 1.75,
  });

  const titaniumAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#55A9E8'),
    metalness: 0.72,
    roughness: 0.24,
    roughnessMap: textures.brushedRoughness,
    envMapIntensity: 1.5,
  });

  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D8EEFC'),
    metalness: 0.04,
    roughness: 0.04,
    transmission: enableTransmission ? 0.9 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.36,
    ior: 1.52,
    thickness: 0.18,
    attenuationColor: new THREE.Color('#55A9E8'),
    attenuationDistance: 1.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 0.95,
    envMapIntensity: 2.1,
    side: THREE.DoubleSide,
  });

  const smokedGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#9AC8EA'),
    metalness: 0.05,
    roughness: 0.04,
    transmission: enableTransmission ? 0.86 : 0.0,
    transparent: true,
    opacity: enableTransmission ? 1.0 : 0.4,
    ior: 1.52,
    thickness: 0.16,
    attenuationColor: new THREE.Color('#55A9E8'),
    attenuationDistance: 2.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
  });

  const acousticGasket = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090a0d'),
    metalness: 0.05,
    roughness: 0.85,
    envMapIntensity: 0.4,
  });

  const thermalBreakCore = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#232934'),
    metalness: 0.12,
    roughness: 0.62,
    envMapIntensity: 0.7,
  });

  return {
    blackChrome,
    anodizedAluminium,
    brushedSteel,
    titaniumAccent,
    clearGlass,
    smokedGlass,
    acousticGasket,
    thermalBreakCore,
    dispose: () => {
      blackChrome.dispose();
      anodizedAluminium.dispose();
      brushedSteel.dispose();
      titaniumAccent.dispose();
      clearGlass.dispose();
      smokedGlass.dispose();
      acousticGasket.dispose();
      thermalBreakCore.dispose();
    },
  };
}
