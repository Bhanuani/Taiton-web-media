import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TaitonMaterialSet } from './materials';

interface RailingShowcaseProps {
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

/**
 * Scene 07 (2022): Architectural Frameless Glass Railing System
 * Built faithfully from Reference Image 3:
 * - Warm teak timber terrace deck + dark granite/marble coping curb (flush on y = 0).
 * - Brushed 316L stainless steel floor spigot mini-posts with square base covers.
 * - Tempered architectural glass balustrade panels with polished sea-green edges.
 * - Continuous circular brushed stainless handrail coupled via cylindrical standoff brackets.
 * - Full independent 360-degree vertical-axis product rotation.
 */
export function RailingShowcase({
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
  isDraggingObjectRef,
}: RailingShowcaseProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    targetYaw: 0,
    currentYaw: 0,
  });

  const localMats = useMemo(() => {
    const enableTransmission = materials.clearGlass.transmission > 0;

    const glassFace = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#CBE2E6'),
      metalness: 0.02,
      roughness: 0.07,
      transmission: enableTransmission ? 0.86 : 0,
      transparent: true,
      opacity: enableTransmission ? 1 : 0.42,
      ior: 1.52,
      thickness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.94,
      envMapIntensity: 2.2,
      side: THREE.DoubleSide,
    });

    const glassEdge = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7BD3BE'),
      emissive: new THREE.Color('#134238'),
      emissiveIntensity: 0.25,
      metalness: 0.06,
      roughness: 0.1,
      transparent: true,
      opacity: 0.92,
      clearcoat: 1.0,
      envMapIntensity: 2.2,
    });

    const stainless316L = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E8EEF4'),
      emissive: new THREE.Color('#303844'),
      emissiveIntensity: 0.2,
      metalness: 0.85,
      roughness: 0.18,
      clearcoat: 0.72,
      envMapIntensity: 2.5,
    });

    const teakDeck = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8A552E'),
      roughness: 0.52,
      metalness: 0.06,
      envMapIntensity: 1.15,
    });

    const graniteCurb = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#17191E'),
      metalness: 0.18,
      roughness: 0.26,
      clearcoat: 0.65,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.6,
    });

    return {
      glassArray: [glassEdge, glassEdge, glassEdge, glassEdge, glassFace, glassFace] as THREE.Material[],
      glassFace,
      glassEdge,
      stainless316L,
      teakDeck,
      graniteCurb,
    };
  }, [materials.clearGlass.transmission]);

  useEffect(() => {
    return () => {
      localMats.glassFace.dispose();
      localMats.glassEdge.dispose();
      localMats.stainless316L.dispose();
      localMats.teakDeck.dispose();
      localMats.graniteCurb.dispose();
    };
  }, [localMats]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      ds.lastX = e.clientX;
      ds.targetYaw += dx * 0.008;
    };

    const handleUp = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      ds.dragging = false;
      ds.pointerId = null;
      if (isDraggingObjectRef) isDraggingObjectRef.current = false;
      document.body.style.cursor = 'auto';
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== 7) return;
      if (custom.detail.action === 'reset') {
        dragState.current.targetYaw = 0;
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
  }, [isDraggingObjectRef]);

  useFrame((_, delta) => {
    const p = scrollProgressRef.current;
    const isVisible = p >= visibilityRange[0] && p <= visibilityRange[1];

    if (rootRef.current) {
      rootRef.current.visible = isVisible;
    }
    if (!isVisible) return;

    const dt = Math.min(delta, 0.05);

    if (turntableRef.current) {
      dragState.current.currentYaw = THREE.MathUtils.damp(
        dragState.current.currentYaw,
        dragState.current.targetYaw,
        7.5,
        dt
      );
      turntableRef.current.rotation.y = dragState.current.currentYaw;
    }
  });

  const displayScale = isMobile ? 0.78 : 1.0;

  // Front run spans x = -2.2 .. +2.2 at z = +0.98; Right L-return spans z = +0.98 .. -1.2 at x = +2.2
  const frontPanels = [-1.46, 0, 1.46];
  const sidePanels = [0.22, -0.78];

  const renderSpigot = (sx: number, sy: number, sz: number) => (
    <group position={[sx, sy, sz]}>
      {/* Square brushed 316L stainless base flange cover */}
      <mesh position={[0, 0.015, 0]} material={localMats.stainless316L} castShadow>
        <boxGeometry args={[0.105, 0.03, 0.105]} />
      </mesh>
      {/* Cylindrical precision clamping spigot post */}
      <mesh position={[0, 0.15, 0]} material={localMats.stainless316L} castShadow>
        <cylinderGeometry args={[0.026, 0.026, 0.28, 18]} />
      </mesh>
    </group>
  );

  const renderStandoff = (rx: number, rz: number, dirX: number, dirZ: number) => (
    <group position={[rx, 1.18, rz]}>
      {/* Circular clamp cap against outer glass face */}
      <mesh
        position={[0, 0, 0]}
        rotation={[dirZ !== 0 ? Math.PI / 2 : 0, 0, dirX !== 0 ? Math.PI / 2 : 0]}
        material={localMats.stainless316L}
      >
        <cylinderGeometry args={[0.026, 0.026, 0.032, 16]} />
      </mesh>
      {/* Offset horizontal bracket pin connecting glass to inner tubular handrail */}
      <mesh
        position={[dirX * 0.045, 0, dirZ * 0.045]}
        rotation={[dirZ !== 0 ? Math.PI / 2 : 0, 0, dirX !== 0 ? Math.PI / 2 : 0]}
        material={localMats.stainless316L}
      >
        <cylinderGeometry args={[0.011, 0.011, 0.09, 12]} />
      </mesh>
    </group>
  );

  return (
    <group
      ref={rootRef}
      position={position}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragState.current.dragging = true;
        dragState.current.pointerId = e.pointerId;
        dragState.current.lastX = e.clientX;
        if (isDraggingObjectRef) isDraggingObjectRef.current = true;
        document.body.style.cursor = 'grabbing';
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragState.current.targetYaw = 0;
      }}
    >
      {/* Warm golden-hour rim light echoing Reference Image 3 terrace sunset */}
      <pointLight position={[2.8, 3.4, 3.2]} intensity={26} distance={14} decay={2} color="#FFDFB0" />
      <pointLight position={[-3.0, 2.8, -2.5]} intensity={16} distance={12} decay={2} color="#CDE6FF" />

      <group ref={turntableRef} scale={displayScale}>
        {/* Teak Wood Terrace Deck Planks Slab (flush at y = 0) */}
        <mesh position={[-0.08, 0.04, -0.06]} material={localMats.teakDeck} receiveShadow castShadow>
          <boxGeometry args={[4.45, 0.08, 2.28]} />
        </mesh>
        {/* Subtle timber plank groove lines */}
        {[-0.85, -0.5, -0.15, 0.2, 0.55].map((pz) => (
          <mesh key={pz} position={[-0.08, 0.082, pz]} material={localMats.graniteCurb}>
            <boxGeometry args={[4.38, 0.004, 0.012]} />
          </mesh>
        ))}

        {/* Dark Polished Granite Parapet Mounting Curb (front & right L-edge) */}
        <mesh position={[0, 0.075, 0.98]} material={localMats.graniteCurb} receiveShadow castShadow>
          <boxGeometry args={[4.66, 0.15, 0.28]} />
        </mesh>
        <mesh position={[2.19, 0.075, -0.1]} material={localMats.graniteCurb} receiveShadow castShadow>
          <boxGeometry args={[0.28, 0.15, 2.4]} />
        </mesh>

        {/* FRONT BALUSTRADE PANELS (3 clear tempered green-edge panels + spigots + offset clamps) */}
        {frontPanels.map((cx, i) => (
          <group key={i} position={[cx, 0, 0.98]}>
            <mesh position={[0, 0.78, 0]} material={localMats.glassArray} castShadow receiveShadow>
              <boxGeometry args={[1.42, 1.18, 0.018]} />
            </mesh>
            {renderSpigot(-0.52, 0.15, 0)}
            {renderSpigot(0.52, 0.15, 0)}
            {renderStandoff(-0.56, -0.045, 0, -1)}
            {renderStandoff(0.56, -0.045, 0, -1)}
          </group>
        ))}

        {/* RIGHT RETURN L-CORNER PANELS */}
        {sidePanels.map((cz, i) => (
          <group key={i} position={[2.19, 0, cz]}>
            <mesh position={[0, 0.78, 0]} material={localMats.glassArray} castShadow receiveShadow>
              <boxGeometry args={[0.018, 1.18, 0.96]} />
            </mesh>
            {renderSpigot(0, 0.15, -0.3)}
            {renderSpigot(0, 0.15, 0.3)}
            {renderStandoff(-0.045, -0.34, -1, 0)}
            {renderStandoff(-0.045, 0.34, -1, 0)}
          </group>
        ))}

        {/* Continuous Brushed Stainless Steel Offset Tubular Top Handrail (L-corner mitered) */}
        <mesh
          position={[0.02, 1.18, 0.89]}
          rotation={[0, 0, Math.PI / 2]}
          material={localMats.stainless316L}
          castShadow
        >
          <cylinderGeometry args={[0.028, 0.028, 4.24, 24]} />
        </mesh>
        <mesh
          position={[2.1, 1.18, -0.18]}
          rotation={[Math.PI / 2, 0, 0]}
          material={localMats.stainless316L}
          castShadow
        >
          <cylinderGeometry args={[0.028, 0.028, 2.2, 24]} />
        </mesh>
        {/* Corner & end caps */}
        <mesh position={[2.1, 1.18, 0.89]} material={localMats.stainless316L}>
          <sphereGeometry args={[0.03, 18, 16]} />
        </mesh>
        <mesh position={[-2.1, 1.18, 0.89]} material={localMats.stainless316L}>
          <sphereGeometry args={[0.028, 16, 14]} />
        </mesh>
        <mesh position={[2.1, 1.18, -1.28]} material={localMats.stainless316L}>
          <sphereGeometry args={[0.028, 16, 14]} />
        </mesh>
      </group>
    </group>
  );
}
