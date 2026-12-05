import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  OfficePartitionModel,
  ShowerEnclosureModel,
  SlidingFoldingModel,
  type GalleryMaterials,
} from './ApplicationsGallery';
import { getProceduralTextures } from './textures';
import type { TaitonMaterialSet } from './materials';

export type ReusedMilestoneModelType = 'shower-cubicle' | 'office-partition' | 'sliding-folding';

interface ReusedMilestoneStationProps {
  modelType: ReusedMilestoneModelType;
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  scale?: number;
}

/**
 * Wraps an existing TAITON 3D hardware model on a full-scale architectural staircase plinth
 * with smooth drag-to-orbit inspection while preserving its original geometry and materials.
 */
export function ReusedMilestoneStation({
  modelType,
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
  scale = 1.48,
}: ReusedMilestoneStationProps) {
  const rootRef = useRef<THREE.Group>(null);
  const spinGroupRef = useRef<THREE.Group>(null);
  const dragState = useRef({ dragging: false, lastX: 0, targetYaw: 0, currentYaw: 0 });

  const galleryMaterials = useMemo<GalleryMaterials>(() => {
    const textures = getProceduralTextures();

    const goldFrame = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D8A952'),
      emissive: new THREE.Color('#3F2C09'),
      emissiveIntensity: 0.24,
      metalness: 0.78,
      roughness: 0.22,
      clearcoat: 0.5,
      clearcoatRoughness: 0.14,
      envMapIntensity: 2.35,
    });

    const goldAnodizedExtrusion = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E3B864'),
      emissive: new THREE.Color('#5C400D'),
      emissiveIntensity: 0.28,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.002,
      metalness: 0.72,
      roughness: 0.24,
      envMapIntensity: 2.4,
    });

    const silverCutEnd = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F2F6FA'),
      emissive: new THREE.Color('#5A6470'),
      emissiveIntensity: 0.34,
      metalness: 0.65,
      roughness: 0.22,
      envMapIntensity: 2.35,
    });

    const satinChrome = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EDF2F7'),
      emissive: new THREE.Color('#38414C'),
      emissiveIntensity: 0.22,
      metalness: 0.7,
      roughness: 0.18,
      clearcoat: 0.65,
      envMapIntensity: 2.4,
    });

    return {
      goldFrame,
      goldAnodizedExtrusion,
      silverCutEnd,
      satinChrome,
      blackFrame: materials.blackChrome,
      clearGlass: materials.clearGlass,
      stoneBase: materials.architecturalStone,
    };
  }, [materials]);

  useEffect(() => {
    return () => {
      galleryMaterials.goldFrame.dispose();
      galleryMaterials.goldAnodizedExtrusion.dispose();
      galleryMaterials.silverCutEnd.dispose();
      galleryMaterials.satinChrome.dispose();
    };
  }, [galleryMaterials]);

  useFrame((state, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    if (rootRef.current) {
      rootRef.current.visible = p >= visibilityRange[0] && p <= visibilityRange[1];
    }

    if (spinGroupRef.current) {
      dragState.current.currentYaw = THREE.MathUtils.damp(
        dragState.current.currentYaw,
        dragState.current.targetYaw,
        6,
        dt
      );
      spinGroupRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.32 + position[2]) * 0.1 +
        dragState.current.currentYaw;
    }
  });

  const resolvedScale = scale * (isMobile ? 0.85 : 1);

  return (
    <group
      ref={rootRef}
      position={position}
      onPointerDown={(e) => {
        if (isMobile) return;
        e.stopPropagation();
        dragState.current.dragging = true;
        dragState.current.lastX = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!dragState.current.dragging) return;
        const dx = e.clientX - dragState.current.lastX;
        dragState.current.lastX = e.clientX;
        dragState.current.targetYaw += dx * 0.006;
      }}
      onPointerUp={() => {
        dragState.current.dragging = false;
      }}
      onPointerOut={() => {
        dragState.current.dragging = false;
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragState.current.targetYaw = 0;
      }}
    >
      <pointLight position={[2.2, 3.6, 2.8]} intensity={24} distance={12} decay={2} color="#FFF6E5" />
      <pointLight position={[-2.2, 2.8, -2.2]} intensity={14} distance={11} decay={2} color="#C8E4FF" />

      {/* Grounded Architectural Circular Pedestal & Sky-Blue Highlight Ring */}
      <mesh position={[0, 0.06, 0]} receiveShadow castShadow material={materials.anodizedAluminium}>
        <cylinderGeometry args={[2.15, 2.35, 0.12, 48]} />
      </mesh>
      <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.02, 2.08, 48]} />
        <meshBasicMaterial color="#87CEEB" transparent opacity={0.62} side={THREE.DoubleSide} />
      </mesh>

      <group ref={spinGroupRef} position={[0, 0.12, 0]} scale={resolvedScale}>
        {modelType === 'shower-cubicle' && <ShowerEnclosureModel gm={galleryMaterials} />}
        {modelType === 'office-partition' && <OfficePartitionModel gm={galleryMaterials} />}
        {modelType === 'sliding-folding' && <SlidingFoldingModel gm={galleryMaterials} />}
      </group>
    </group>
  );
}
