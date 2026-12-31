import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import type { TaitonMaterialSet } from './materials';

/**
 * Loads a Meshopt-compressed GLB using drei/three-stdlib's bundled MeshoptDecoder
 * (useDraco = false, useMeshopt = true) with zero external CDN requests.
 */
export function loadTaitonGLTF(filePath: string) {
  const clean = filePath.replace(/^\/+/, '');
  const resolved = `${import.meta.env.BASE_URL}${clean}`;
  return useGLTF(resolved, false, true);
}

/**
 * Maps exported GLB material names onto our shared procedural-textured PBR TaitonMaterialSet.
 */
export function bindTaitonPbrMaterials(
  root: THREE.Object3D,
  materials: TaitonMaterialSet,
  castShadow = true
): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = true;

    const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const matName = origMat?.name ?? obj.name;
    const meshName = obj.name ?? '';

    if (matName.includes('SmokedGlass')) {
      obj.material = materials.smokedGlass;
      obj.castShadow = false;
      obj.receiveShadow = false;
    } else if (matName.includes('ClearGlass') || matName.includes('Glass')) {
      obj.material = materials.clearGlass;
      obj.castShadow = false;
      obj.receiveShadow = false;
    } else if (
      meshName.startsWith('wardrobe_back') ||
      meshName.startsWith('wardrobe_side') ||
      (meshName.startsWith('shelf_') && !meshName.includes('trim'))
    ) {
      obj.material = materials.naturalWood;
    } else if (meshName === 'enclosure_plinth') {
      obj.material = materials.architecturalStone;
    } else if (
      meshName.startsWith('door_pull_vertical') ||
      meshName.startsWith('pull_standoff') ||
      meshName.startsWith('corner_clamp') ||
      meshName === 'emblem_t_crossbar' ||
      meshName === 'track_inner_rail' ||
      meshName === 'corner_cleat_steel'
    ) {
      obj.material = materials.chrome;
    } else if (
      meshName === 'profile_primary_bar' ||
      meshName.startsWith('u_channel') ||
      meshName.startsWith('partition_head') ||
      meshName.startsWith('partition_sill') ||
      meshName === 'partition_post_c'
    ) {
      obj.material = materials.silverAluminium;
    } else if (matName.includes('BrushedSteel') || matName.includes('Steel')) {
      obj.material = materials.brushedSteel;
    } else if (matName.includes('Titanium')) {
      obj.material = materials.titaniumAccent;
    } else if (matName.includes('BlackChrome') || matName.includes('Chrome')) {
      obj.material = materials.blackChrome;
    } else if (matName.includes('AcousticGasket') || matName.includes('Gasket')) {
      obj.material = materials.acousticGasket;
    } else if (matName.includes('ThermalBreak') || matName.includes('Thermal')) {
      obj.material = materials.thermalBreakCore;
    } else {
      obj.material = materials.anodizedAluminium;
    }
  });
}
