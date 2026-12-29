import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TaitonMaterialSet } from './materials';
import { isNativeAndroid } from '../native/capacitorBridge';

interface HeroMonolithProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile: boolean;
  basePosition?: [number, number, number];
  visibilityRange?: [number, number];
  openRange?: [number, number];
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

/**
 * Scene 01–02 Architectural Glass Partition:
 * Multi-part 3D sliding glass partition assembly built from extruded black aluminium
 * vertical profiles, twin-track top header and recessed bottom floor rail, outer fixed
 * transparent glass bays, parallel bi-parting sliding door panels, roller carriages,
 * and machined stainless D-pull handles on both faces.
 */
export function HeroMonolith({
  materials,
  scrollProgressRef,
  isMobile,
  basePosition = [0, 0, 0],
  visibilityRange = [0, 0.36],
  openRange = [0.1, 0.27],
  isDraggingObjectRef,
}: HeroMonolithProps) {
  void isMobile;
  const rootRef = useRef<THREE.Group>(null);
  const spinGroupRef = useRef<THREE.Group>(null);
  const leftDoorRef = useRef<THREE.Group>(null);
  const rightDoorRef = useRef<THREE.Group>(null);
  const isAndroidShowroom = useMemo(() => isNativeAndroid(), []);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const userToggledDoor = useRef(false);
  const dragRotation = useRef({
    targetY: 0,
    currentY: 0,
    targetX: 0,
    currentX: 0,
    dragging: false,
    pointerId: null as number | null,
    downX: 0,
    downY: 0,
    lastX: 0,
    lastY: 0,
    movedDist: 0,
  });

  // Extruded chamfered outer vertical jamb profile (real depth & beveled edges)
  const outerJambGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const w = 0.065;
    const d = 0.16;
    const c = 0.015;
    shape.moveTo(-w + c, -d);
    shape.lineTo(w - c, -d);
    shape.lineTo(w, -d + c);
    shape.lineTo(w, d - c);
    shape.lineTo(w - c, d);
    shape.lineTo(-w + c, d);
    shape.lineTo(-w, d - c);
    shape.lineTo(-w, -d + c);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 4.68,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  // Shared 3D geometries for architectural rails, profiles, glass slabs, and hardware
  const geometries = useMemo(() => {
    return {
      // Base threshold plinth
      plinthOuter: new THREE.BoxGeometry(6.4, 0.08, 1.55),
      plinthInner: new THREE.BoxGeometry(5.85, 0.05, 0.85),
      // Top twin-track header & bottom threshold rail
      topHeader: new THREE.BoxGeometry(5.46, 0.16, 0.34),
      trackSlot: new THREE.BoxGeometry(5.2, 0.045, 0.055),
      topGuideBar: new THREE.BoxGeometry(5.16, 0.018, 0.022),
      bottomRail: new THREE.BoxGeometry(5.46, 0.04, 0.28),
      bottomGuideBar: new THREE.BoxGeometry(5.2, 0.012, 0.022),
      // Intermediate vertical mullions & jamb inlays
      mullion: new THREE.BoxGeometry(0.08, 4.64, 0.18),
      inlayStrip: new THREE.BoxGeometry(0.016, 4.56, 0.022),
      // Outer fixed glass panels (framed with top/bottom rails + 16mm glass slab)
      fixedRail: new THREE.BoxGeometry(1.1, 0.065, 0.052),
      fixedSideStile: new THREE.BoxGeometry(0.045, 4.46, 0.052),
      fixedGlass: new THREE.BoxGeometry(1.02, 4.44, 0.016),
      // Bi-parting sliding door frames (1.44m wide x 4.54m tall x 58mm deep)
      doorStile: new THREE.BoxGeometry(0.065, 4.54, 0.058),
      doorRail: new THREE.BoxGeometry(1.44, 0.065, 0.058),
      doorGlass: new THREE.BoxGeometry(1.31, 4.41, 0.016),
      doorGasketVert: new THREE.BoxGeometry(0.012, 4.41, 0.026),
      doorGasketHoriz: new THREE.BoxGeometry(1.31, 0.012, 0.026),
      // Top roller carriage & wheels + floor guide shoe
      carriageBlock: new THREE.BoxGeometry(0.18, 0.075, 0.078),
      rollerWheel: new THREE.CylinderGeometry(0.026, 0.026, 0.018, 16),
      hangerPin: new THREE.CylinderGeometry(0.013, 0.013, 0.07, 12),
      floorShoe: new THREE.BoxGeometry(0.14, 0.032, 0.068),
      // Machined 3D D-pull handle + standoffs + backplate
      handleBackplate: new THREE.BoxGeometry(0.032, 0.42, 0.01),
      handleStandoff: new THREE.CylinderGeometry(0.011, 0.011, 0.044, 14),
      handleGrip: new THREE.BoxGeometry(0.022, 0.36, 0.022),
    };
  }, []);

  useEffect(() => {
    return () => {
      outerJambGeo.dispose();
      Object.values(geometries).forEach((geo) => geo.dispose());
    };
  }, [outerJambGeo, geometries]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const ds = dragRotation.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;
      ds.movedDist = Math.hypot(e.clientX - ds.downX, e.clientY - ds.downY);
      // Full 360° sideways (Y-axis) + smooth clamped up-and-down (X-axis) inspection
      ds.targetY += dx * 0.008;
      ds.targetX = THREE.MathUtils.clamp(ds.targetX + dy * 0.007, -1.05, 1.05);
    };

    const handleUp = (e: PointerEvent) => {
      const ds = dragRotation.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const wasClick = ds.movedDist < 6;
      ds.dragging = false;
      ds.pointerId = null;
      if (isDraggingObjectRef) isDraggingObjectRef.current = false;
      document.body.style.cursor = 'auto';
      if (wasClick) {
        userToggledDoor.current = true;
        setDoorsOpen((prev) => !prev);
      }
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== 2) return;
      if (custom.detail.action === 'reset') {
        dragRotation.current.targetY = 0;
        dragRotation.current.targetX = 0;
      } else {
        dragRotation.current.targetY += Math.PI * 2;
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
      // Grounded flush at basePosition[1] = 0 with zero sunken entrance offset
      rootRef.current.position.y = basePosition[1];
    }
    if (!isVisible) return;

    const dt = Math.min(delta, 0.05);

    // Bi-parting sliding glass doors open along twin overhead & recessed floor tracks on click (or scroll)
    const scrollOpen = THREE.MathUtils.smoothstep(p, openRange[0], openRange[1]);
    const openAmount = userToggledDoor.current ? (doorsOpen ? 1 : 0) : scrollOpen;
    const targetDoorX = 0.72 + openAmount * 1.12;

    if (leftDoorRef.current && rightDoorRef.current) {
      leftDoorRef.current.position.x = THREE.MathUtils.damp(
        leftDoorRef.current.position.x,
        -targetDoorX,
        5.5,
        dt
      );
      rightDoorRef.current.position.x = THREE.MathUtils.damp(
        rightDoorRef.current.position.x,
        targetDoorX,
        5.5,
        dt
      );
    }

    if (spinGroupRef.current) {
      dragRotation.current.currentY = THREE.MathUtils.damp(
        dragRotation.current.currentY,
        dragRotation.current.targetY,
        7.5,
        dt
      );
      dragRotation.current.currentX = THREE.MathUtils.damp(
        dragRotation.current.currentX,
        dragRotation.current.targetX,
        7.5,
        dt
      );
      spinGroupRef.current.rotation.order = 'YXZ';
      spinGroupRef.current.rotation.y = dragRotation.current.currentY;
      spinGroupRef.current.rotation.x = dragRotation.current.currentX;
    }
  });

  const handlePointerDown = (e: { stopPropagation: () => void; clientX: number; clientY: number; pointerId: number }) => {
    e.stopPropagation();
    const ds = dragRotation.current;
    ds.dragging = true;
    ds.pointerId = e.pointerId;
    ds.downX = e.clientX;
    ds.downY = e.clientY;
    ds.lastX = e.clientX;
    ds.lastY = e.clientY;
    ds.movedDist = 0;
    if (isDraggingObjectRef) isDraggingObjectRef.current = true;
    document.body.style.cursor = 'grabbing';
  };

  const renderSlidingDoor = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const ref = isLeft ? leftDoorRef : rightDoorRef;
    const initialX = isLeft ? -0.92 : 0.92;
    const handleX = isLeft ? 0.655 : -0.655;

    return (
      <group ref={ref} position={[initialX, 2.46, 0.065]}>
        {/* Perimeter Black Aluminium Door Frame (Left/Right Stiles + Top/Bottom Rails) */}
        <mesh geometry={geometries.doorStile} material={materials.blackChrome} position={[-0.688, 0, 0]} castShadow receiveShadow />
        <mesh geometry={geometries.doorStile} material={materials.blackChrome} position={[0.688, 0, 0]} castShadow receiveShadow />
        <mesh geometry={geometries.doorRail} material={materials.blackChrome} position={[0, 2.238, 0]} castShadow receiveShadow />
        <mesh geometry={geometries.doorRail} material={materials.blackChrome} position={[0, -2.238, 0]} castShadow receiveShadow />

        {/* Acoustic Perimeter Gasket Strips (4 thin edge seals around the glass) */}
        <mesh geometry={geometries.doorGasketVert} material={materials.acousticGasket} position={[-0.65, 0, 0]} />
        <mesh geometry={geometries.doorGasketVert} material={materials.acousticGasket} position={[0.65, 0, 0]} />
        <mesh geometry={geometries.doorGasketHoriz} material={materials.acousticGasket} position={[0, 2.2, 0]} />
        <mesh geometry={geometries.doorGasketHoriz} material={materials.acousticGasket} position={[0, -2.2, 0]} />

        {/* Transparent Tempered 16mm Architectural Glass Panel */}
        <mesh geometry={geometries.doorGlass} material={materials.smokedGlass} position={[0, 0, 0]} />

        {/* Top Dual Roller Carriages riding inside the front upper track */}
        {[-0.48, 0.48].map((rx) => (
          <group key={rx} position={[rx, 2.31, 0]}>
            <mesh geometry={geometries.hangerPin} material={materials.chrome} position={[0, -0.02, 0]} />
            <mesh geometry={geometries.carriageBlock} material={materials.silverAluminium} position={[0, 0.03, 0]} castShadow />
            <mesh
              geometry={geometries.rollerWheel}
              material={materials.chrome}
              position={[-0.05, 0.04, 0.032]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <mesh
              geometry={geometries.rollerWheel}
              material={materials.chrome}
              position={[0.05, 0.04, 0.032]}
              rotation={[Math.PI / 2, 0, 0]}
            />
          </group>
        ))}

        {/* Bottom Anti-Jump Guide Shoe */}
        <mesh geometry={geometries.floorShoe} material={materials.silverAluminium} position={[isLeft ? -0.45 : 0.45, -2.275, 0]} />

        {/* Machined 3D D-Pull Handles on Front (+z) and Rear (-z) Faces */}
        {[1, -1].map((zDir) => (
          <group key={zDir} position={[handleX, -0.45, zDir * 0.034]}>
            <mesh geometry={geometries.handleBackplate} material={materials.blackChrome} position={[0, 0, 0]} />
            <mesh
              geometry={geometries.handleStandoff}
              material={materials.chrome}
              position={[0, 0.14, zDir * 0.022]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            />
            <mesh
              geometry={geometries.handleStandoff}
              material={materials.chrome}
              position={[0, -0.14, zDir * 0.022]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            />
            <mesh
              geometry={geometries.handleGrip}
              material={materials.chrome}
              position={[0, 0, zDir * 0.046]}
              castShadow
            />
          </group>
        ))}
      </group>
    );
  };

  const heroScale = isMobile ? 0.56 : 0.68;

  return (
    <group
      ref={rootRef}
      position={basePosition}
      onPointerDown={handlePointerDown}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragRotation.current.targetY = 0;
        dragRotation.current.targetX = 0;
      }}
    >
      {/* Stationary Architectural Sill flush at y = 0 */}
      <group scale={heroScale}>
        <mesh
          geometry={geometries.plinthOuter}
          material={materials.architecturalStone}
          position={[0, 0.04, 0]}
          scale={isAndroidShowroom ? [0.92, 1, 0.86] : [1, 1, 1]}
          receiveShadow
          castShadow
        />
        <mesh geometry={geometries.plinthInner} material={materials.silverAluminium} position={[0, 0.105, 0]} receiveShadow castShadow />
      </group>

      {/* Vertically Centered 3D Rotatable Aluminium Door & Frame Assembly (rotates around Y and X cleanly) */}
      <group ref={spinGroupRef} position={[0, 2.52 * heroScale, 0]} scale={heroScale}>
        <group position={[0, -2.52, 0]}>

      {/* Outer Vertical Jamb Profiles & Champagne Gold Architectural Reveals */}
      {[-2.66, 2.66].map((x) => (
        <group key={x} position={[x, 0.13, 0]}>
          <mesh geometry={outerJambGeo} material={materials.blackChrome} castShadow receiveShadow />
          <mesh
            geometry={geometries.inlayStrip}
            material={materials.titaniumAccent}
            position={[x < 0 ? 0.068 : -0.068, 2.34, 0.12]}
          />
        </group>
      ))}

      {/* Intermediate Vertical Architectural Mullions framing fixed side bays */}
      {[-1.48, 1.48].map((x) => (
        <mesh
          key={x}
          geometry={geometries.mullion}
          material={materials.blackChrome}
          position={[x, 2.47, -0.06]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Top Twin-Track Header Rail Assembly */}
      <group position={[0, 4.89, 0]}>
        <mesh geometry={geometries.topHeader} material={materials.blackChrome} castShadow receiveShadow />
        <mesh geometry={geometries.trackSlot} material={materials.anodizedAluminium} position={[0, -0.06, 0.065]} />
        <mesh geometry={geometries.trackSlot} material={materials.anodizedAluminium} position={[0, -0.06, -0.06]} />
        <mesh geometry={geometries.topGuideBar} material={materials.chrome} position={[0, -0.08, 0.065]} />
        <mesh geometry={geometries.topGuideBar} material={materials.chrome} position={[0, -0.08, -0.06]} />
      </group>

      {/* Bottom Recessed Floor Threshold Rail */}
      <group position={[0, 0.15, 0]}>
        <mesh geometry={geometries.bottomRail} material={materials.anodizedAluminium} receiveShadow />
        <mesh geometry={geometries.bottomGuideBar} material={materials.chrome} position={[0, 0.022, 0.065]} />
        <mesh geometry={geometries.bottomGuideBar} material={materials.chrome} position={[0, 0.022, -0.06]} />
      </group>

      {/* Outer Fixed Transparent Glass Sidelight Panels (Rear Track Plane z = -0.06) */}
      {[-2.06, 2.06].map((x) => (
        <group key={x} position={[x, 2.46, -0.06]}>
          <mesh geometry={geometries.fixedRail} material={materials.blackChrome} position={[0, 2.238, 0]} castShadow receiveShadow />
          <mesh geometry={geometries.fixedRail} material={materials.blackChrome} position={[0, -2.238, 0]} castShadow receiveShadow />
          <mesh geometry={geometries.fixedSideStile} material={materials.blackChrome} position={[-0.528, 0, 0]} castShadow receiveShadow />
          <mesh geometry={geometries.fixedSideStile} material={materials.blackChrome} position={[0.528, 0, 0]} castShadow receiveShadow />
          <mesh geometry={geometries.fixedGlass} material={materials.clearGlass} position={[0, 0, 0]} />
        </group>
      ))}

      {/* Inner Bi-Parting Sliding Glass Door Panels (Front Track Plane z = +0.065) */}
      {renderSlidingDoor('left')}
      {renderSlidingDoor('right')}
        </group>
      </group>
    </group>
  );
}
