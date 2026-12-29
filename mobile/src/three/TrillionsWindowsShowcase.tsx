import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TaitonMaterialSet } from './materials';

interface TrillionsWindowsShowcaseProps {
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

/**
 * Scene 13 (2027): Trillions Windows
 * Built faithfully from Reference Image 2 as a full-3D gunmetal-grey architectural
 * aluminium window wall:
 * - Grounded cast concrete architectural sill bay (flush on y = 0).
 * - Multi-bay 2x2 perimeter frame with prominent projecting mid-height transom beam.
 * - Upper bays: wide panoramic architectural glass panels separated by central mullion.
 * - Lower-left bay: framed 13-bar vertical aluminium security louver grille over glazing.
 * - Lower-right bay: open panoramic sliding/casement window sash (click to slide open/closed).
 * - Full 360-degree vertical-axis rotation inspecting all profiles front, back, left & right.
 */
export function TrillionsWindowsShowcase({
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
  isDraggingObjectRef,
}: TrillionsWindowsShowcaseProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const sashSliderRef = useRef<THREE.Group>(null);
  const [windowOpen, setWindowOpen] = useState(false);
  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    downX: 0,
    downY: 0,
    lastX: 0,
    movedDist: 0,
    targetYaw: 0,
    currentYaw: 0,
  });

  const localMats = useMemo(() => {
    const enableTransmission = materials.clearGlass.transmission > 0;

    const gunmetalFrame = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#57606B'),
      emissive: new THREE.Color('#181D24'),
      emissiveIntensity: 0.2,
      metalness: 0.82,
      roughness: 0.24,
      clearcoat: 0.48,
      clearcoatRoughness: 0.16,
      envMapIntensity: 2.45,
    });

    const darkThermalSeal = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1A1D22'),
      metalness: 0.25,
      roughness: 0.65,
    });

    const skyGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#BCE4F8'),
      emissive: new THREE.Color('#0F3354'),
      emissiveIntensity: 0.14,
      metalness: 0.04,
      roughness: 0.06,
      transmission: enableTransmission ? 0.82 : 0,
      transparent: true,
      opacity: enableTransmission ? 1 : 0.45,
      ior: 1.52,
      thickness: 0.06,
      clearcoat: 1.0,
      reflectivity: 0.94,
      envMapIntensity: 2.3,
      side: THREE.DoubleSide,
    });

    const sillStone = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8E939A'),
      roughness: 0.62,
      metalness: 0.1,
    });

    return { gunmetalFrame, darkThermalSeal, skyGlass, sillStone };
  }, [materials.clearGlass.transmission]);

  useEffect(() => {
    return () => {
      localMats.gunmetalFrame.dispose();
      localMats.darkThermalSeal.dispose();
      localMats.skyGlass.dispose();
      localMats.sillStone.dispose();
    };
  }, [localMats]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      ds.lastX = e.clientX;
      ds.movedDist = Math.hypot(e.clientX - ds.downX, e.clientY - ds.downY);
      ds.targetYaw += dx * 0.008;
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
        setWindowOpen((prev) => !prev);
      }
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== 13) return;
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

    if (sashSliderRef.current) {
      const targetX = windowOpen ? 0.08 : 1.04;
      sashSliderRef.current.position.x = THREE.MathUtils.damp(
        sashSliderRef.current.position.x,
        targetX,
        6.0,
        dt
      );
    }
  });

  const displayScale = isMobile ? 0.72 : 0.96;
  const W = 4.4;
  const H = 2.38;
  const louverBars = Array.from({ length: 13 }, (_, idx) => -2.02 + idx * 0.16);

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
        ds.movedDist = 0;
        if (isDraggingObjectRef) isDraggingObjectRef.current = true;
        document.body.style.cursor = 'grabbing';
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragState.current.targetYaw = 0;
      }}
    >
      <pointLight position={[0, 3.6, 3.8]} intensity={28} distance={14} decay={2} color="#EAF6FF" />
      <pointLight position={[0, 2.6, -3.8]} intensity={20} distance={14} decay={2} color="#D0EAFF" />

      <group ref={turntableRef} scale={displayScale}>
        {/* Architectural Cast Concrete Parapet Sill Plinth (flush at y = 0..0.22) */}
        <mesh position={[0, 0.11, 0]} material={localMats.sillStone} receiveShadow castShadow>
          <boxGeometry args={[4.78, 0.22, 0.64]} />
        </mesh>
        <mesh position={[0, 0.225, 0]} material={materials.architecturalStone} receiveShadow>
          <boxGeometry args={[4.56, 0.025, 0.36]} />
        </mesh>

        {/* Window System Assembly anchored flush on Sill Plinth (base = y 0.24) */}
        <group position={[0, 0.24, 0]}>
          {/* Outer Perimeter Gunmetal Aluminium Box Frame (Top, Bottom, Left, Right) */}
          <mesh position={[0, H - 0.04, 0]} material={localMats.gunmetalFrame} castShadow>
            <boxGeometry args={[W, 0.08, 0.16]} />
          </mesh>
          <mesh position={[0, 0.04, 0]} material={localMats.gunmetalFrame} castShadow receiveShadow>
            <boxGeometry args={[W, 0.08, 0.16]} />
          </mesh>
          <mesh position={[-(W / 2 - 0.04), H / 2, 0]} material={localMats.gunmetalFrame} castShadow>
            <boxGeometry args={[0.08, H, 0.16]} />
          </mesh>
          <mesh position={[W / 2 - 0.04, H / 2, 0]} material={localMats.gunmetalFrame} castShadow>
            <boxGeometry args={[0.08, H, 0.16]} />
          </mesh>

          {/* Prominent Projecting Horizontal Middle Transom Sill Beam (steps forward & back like Reference 2) */}
          <mesh position={[0, 1.1, 0]} material={localMats.gunmetalFrame} castShadow>
            <boxGeometry args={[W + 0.12, 0.075, 0.24]} />
          </mesh>
          <mesh position={[0, 1.135, 0]} material={localMats.darkThermalSeal}>
            <boxGeometry args={[W + 0.08, 0.015, 0.2]} />
          </mesh>

          {/* Central Vertical Mullion separating Left & Right Window Columns */}
          <mesh position={[0, H / 2, 0]} material={localMats.gunmetalFrame} castShadow>
            <boxGeometry args={[0.065, H - 0.12, 0.14]} />
          </mesh>

          {/* UPPER TIER: Two Panoramic Clear Glass Bays */}
          <mesh position={[-1.08, 1.72, 0]} material={localMats.skyGlass}>
            <boxGeometry args={[2.06, 1.14, 0.022]} />
          </mesh>
          <mesh position={[1.08, 1.72, 0]} material={localMats.skyGlass}>
            <boxGeometry args={[2.06, 1.14, 0.022]} />
          </mesh>

          {/* LOWER LEFT BAY: Framed 13-Bar Vertical Aluminium Security Louver Grille + Glazing */}
          <group position={[0, 0.56, 0]}>
            {/* Inner louver subframe rails */}
            <mesh position={[-1.08, 0.45, 0]} material={localMats.gunmetalFrame}>
              <boxGeometry args={[2.08, 0.036, 0.1]} />
            </mesh>
            <mesh position={[-1.08, -0.45, 0]} material={localMats.gunmetalFrame}>
              <boxGeometry args={[2.08, 0.036, 0.1]} />
            </mesh>
            {/* 13 evenly spaced slender vertical aluminium bars */}
            {louverBars.map((bx, idx) => (
              <mesh key={idx} position={[bx, 0, 0.025]} material={localMats.gunmetalFrame} castShadow>
                <boxGeometry args={[0.026, 0.88, 0.048]} />
              </mesh>
            ))}
            {/* Glazed panel directly behind vertical security bars */}
            <mesh position={[-1.08, 0, -0.025]} material={localMats.skyGlass}>
              <boxGeometry args={[2.06, 0.94, 0.02]} />
            </mesh>
          </group>

          {/* LOWER RIGHT BAY: Interactive Sliding Architectural Sash (Click window to slide open/closed) */}
          <group ref={sashSliderRef} position={[1.04, 0.56, 0.03]}>
            <mesh position={[0, 0.46, 0]} material={localMats.gunmetalFrame} castShadow>
              <boxGeometry args={[2.02, 0.04, 0.055]} />
            </mesh>
            <mesh position={[0, -0.46, 0]} material={localMats.gunmetalFrame} castShadow>
              <boxGeometry args={[2.02, 0.04, 0.055]} />
            </mesh>
            <mesh position={[-0.99, 0, 0]} material={localMats.gunmetalFrame} castShadow>
              <boxGeometry args={[0.04, 0.96, 0.055]} />
            </mesh>
            <mesh position={[0.99, 0, 0]} material={localMats.gunmetalFrame} castShadow>
              <boxGeometry args={[0.04, 0.96, 0.055]} />
            </mesh>
            <mesh material={localMats.skyGlass}>
              <boxGeometry args={[1.94, 0.88, 0.02]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
