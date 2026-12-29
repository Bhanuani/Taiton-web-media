import { useEffect, useMemo, useRef, useState } from 'react';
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
import { isNativeAndroid } from '../native/capacitorBridge';

export type ReusedMilestoneModelType = 'shower-cubicle' | 'office-partition' | 'sliding-folding';

interface ReusedMilestoneStationProps {
  sceneIndex: number;
  modelType: ReusedMilestoneModelType;
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  scale?: number;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

/**
 * Wraps an existing TAITON 3D hardware model on a full-scale architectural floor plinth
 * with independent full 360-degree vertical rotation & click-to-operate door mechanics.
 */
export function ReusedMilestoneStation({
  sceneIndex,
  modelType,
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
  scale = 1.48,
  isDraggingObjectRef,
}: ReusedMilestoneStationProps) {
  const rootRef = useRef<THREE.Group>(null);
  const spinGroupRef = useRef<THREE.Group>(null);
  const isAndroidShowroom = useMemo(() => isNativeAndroid(), []);
  const [doorOpen, setDoorOpen] = useState(modelType === 'sliding-folding');
  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    downX: 0,
    downY: 0,
    lastX: 0,
    lastY: 0,
    movedDist: 0,
    targetYaw: 0,
    currentYaw: 0,
    targetPitch: 0,
    currentPitch: 0,
  });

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

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;
      ds.movedDist = Math.hypot(e.clientX - ds.downX, e.clientY - ds.downY);
      ds.targetYaw += dx * 0.008;
      ds.targetPitch = THREE.MathUtils.clamp(ds.targetPitch + dy * 0.007, -1.0, 1.0);
    };

    const handleUp = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const wasClick = ds.movedDist < 6;
      ds.dragging = false;
      ds.pointerId = null;
      if (isDraggingObjectRef) isDraggingObjectRef.current = false;
      document.body.style.cursor = 'auto';
      if (wasClick) {
        setDoorOpen((prev) => !prev);
      }
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== sceneIndex) return;
      if (custom.detail.action === 'reset') {
        dragState.current.targetYaw = 0;
        dragState.current.targetPitch = 0;
      } else {
        dragState.current.targetYaw += Math.PI * 2;
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    window.addEventListener('taiton:rotate360', handleSpinEvent);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      window.removeEventListener('taiton:rotate360', handleSpinEvent);
    };
  }, [sceneIndex, isDraggingObjectRef]);

  useFrame((_, delta) => {
    const p = scrollProgressRef.current;
    const isVisible = p >= visibilityRange[0] && p <= visibilityRange[1];

    if (rootRef.current) {
      rootRef.current.visible = isVisible;
    }
    if (!isVisible) return;

    const dt = Math.min(delta, 0.05);

    if (spinGroupRef.current) {
      dragState.current.currentYaw = THREE.MathUtils.damp(
        dragState.current.currentYaw,
        dragState.current.targetYaw,
        7.5,
        dt
      );
      dragState.current.currentPitch = THREE.MathUtils.damp(
        dragState.current.currentPitch,
        dragState.current.targetPitch,
        7.5,
        dt
      );
      spinGroupRef.current.rotation.order = 'YXZ';
      spinGroupRef.current.rotation.y = dragState.current.currentYaw;
      spinGroupRef.current.rotation.x = dragState.current.currentPitch;
    }
  });

  const resolvedScale = scale * (isMobile ? 0.85 : 1);

  return (
    <group
      ref={rootRef}
      position={position}
      onPointerDown={(e) => {
        e.stopPropagation();
        const ds = dragState.current;
        ds.dragging = true;
        ds.pointerId = e.pointerId;
        ds.downX = e.clientX;
        ds.downY = e.clientY;
        ds.lastX = e.clientX;
        ds.lastY = e.clientY;
        ds.movedDist = 0;
        if (isDraggingObjectRef) isDraggingObjectRef.current = true;
        document.body.style.cursor = 'grabbing';
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragState.current.targetYaw = 0;
        dragState.current.targetPitch = 0;
      }}
    >
      <pointLight position={[2.2, 3.6, 2.8]} intensity={24} distance={12} decay={2} color="#FFF6E5" />
      <pointLight position={[-2.2, 2.8, -2.2]} intensity={14} distance={11} decay={2} color="#C8E4FF" />

      {/* Distinct Architectural Pavilion Ground Slab */}
      {modelType === 'shower-cubicle' ? (
        <group scale={isAndroidShowroom ? [0.88, 1, 0.88] : [1, 1, 1]}>
          {/* Dark Nero Marble Wet-Zone Suite Plinth + Warm Champagne Trim */}
          <mesh position={[0, 0.055, 0]} receiveShadow castShadow material={materials.architecturalStone}>
            <boxGeometry args={[4.2, 0.11, 3.2]} />
          </mesh>
          <mesh position={[0, 0.115, 0]} material={galleryMaterials.goldFrame} receiveShadow>
            <boxGeometry args={[3.95, 0.01, 2.95]} />
          </mesh>
        </group>
      ) : (
        <group scale={isAndroidShowroom ? [0.84, 1, 0.84] : [1, 1, 1]}>
          {/* Exterior Basalt Stone Patio Slab for Bi-Fold Facade */}
          <mesh position={[0, 0.055, 0]} receiveShadow castShadow material={materials.architecturalStone}>
            <boxGeometry args={[4.5, 0.11, 2.8]} />
          </mesh>
          <mesh position={[0, 0.115, 0]} material={materials.anodizedAluminium} receiveShadow>
            <boxGeometry args={[4.25, 0.01, 2.55]} />
          </mesh>
        </group>
      )}

      <group ref={spinGroupRef} position={[0, 0.12 + 0.88 * resolvedScale, 0]} scale={resolvedScale}>
        <group position={[0, -0.88, 0]}>
          {modelType === 'shower-cubicle' && <ShowerEnclosureModel gm={galleryMaterials} isOpen={doorOpen} />}
          {modelType === 'office-partition' && <OfficePartitionModel gm={galleryMaterials} isOpen={doorOpen} />}
          {modelType === 'sliding-folding' && <SlidingFoldingModel gm={galleryMaterials} isOpen={doorOpen} />}
        </group>
      </group>
    </group>
  );
}
