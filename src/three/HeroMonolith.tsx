import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TaitonMaterialSet } from './materials';

interface HeroMonolithProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile: boolean;
}

/**
 * Scene 01–02 Centerpiece:
 * Monumental architectural sculpture crafted from extruded black chrome fins,
 * brushed stainless tension columns, titanium micro-inlays, and kinetic glass blades
 * that part open as the camera approaches into Scene 02.
 */
export function HeroMonolith({ materials, scrollProgressRef, isMobile }: HeroMonolithProps) {
  const rootRef = useRef<THREE.Group>(null);
  const leftBladeRef = useRef<THREE.Group>(null);
  const rightBladeRef = useRef<THREE.Group>(null);
  const coreRingRef = useRef<THREE.Mesh>(null);
  const dragRotation = useRef({ targetY: 0, currentY: 0, dragging: false, lastX: 0 });

  // Chamfered architectural monolithic pillar geometry
  const finGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const w = 0.38;
    const d = 1.15;
    const c = 0.06;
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
      depth: 4.9,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  // Architectural beveled glass blade geometry
  const glassBladeGeo = useMemo(() => new THREE.BoxGeometry(1.45, 4.15, 0.055), []);
  const tensionRodGeo = useMemo(() => new THREE.CylinderGeometry(0.032, 0.032, 4.65, 20), []);
  const collarGeo = useMemo(() => new THREE.CylinderGeometry(0.068, 0.068, 0.14, 24), []);
  const trackBeamGeo = useMemo(() => new THREE.BoxGeometry(5.8, 0.18, 0.34), []);
  const plinthOuterGeo = useMemo(() => new THREE.BoxGeometry(7.2, 0.16, 4.4), []);
  const plinthInnerGeo = useMemo(() => new THREE.BoxGeometry(5.8, 0.14, 3.2), []);
  const inlayStripGeo = useMemo(() => new THREE.BoxGeometry(0.025, 4.6, 0.04), []);

  useEffect(() => {
    return () => {
      finGeometry.dispose();
      glassBladeGeo.dispose();
      tensionRodGeo.dispose();
      collarGeo.dispose();
      trackBeamGeo.dispose();
      plinthOuterGeo.dispose();
      plinthInnerGeo.dispose();
      inlayStripGeo.dispose();
    };
  }, [
    finGeometry,
    glassBladeGeo,
    tensionRodGeo,
    collarGeo,
    trackBeamGeo,
    plinthOuterGeo,
    plinthInnerGeo,
    inlayStripGeo,
  ]);

  useFrame((state, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    // Kinetic parting of central architectural glass blades during Scene 02 approach
    const openAmount = THREE.MathUtils.smoothstep(p, 0.1, 0.27);
    if (leftBladeRef.current && rightBladeRef.current) {
      const targetOffset = 0.78 + openAmount * 1.15;
      leftBladeRef.current.position.x = THREE.MathUtils.damp(
        leftBladeRef.current.position.x,
        -targetOffset,
        5,
        dt
      );
      rightBladeRef.current.position.x = THREE.MathUtils.damp(
        rightBladeRef.current.position.x,
        targetOffset,
        5,
        dt
      );
    }

    if (coreRingRef.current) {
      coreRingRef.current.rotation.y = state.clock.elapsedTime * 0.25 + p * 3.0;
    }

    if (rootRef.current) {
      rootRef.current.visible = p < 0.36;
      const idleSway = Math.sin(state.clock.elapsedTime * 0.35) * 0.04;
      dragRotation.current.currentY = THREE.MathUtils.damp(
        dragRotation.current.currentY,
        dragRotation.current.targetY,
        6,
        dt
      );
      rootRef.current.rotation.y = idleSway + dragRotation.current.currentY;
    }
  });

  const handlePointerDown = (e: { stopPropagation: () => void; clientX: number }) => {
    if (isMobile) return;
    e.stopPropagation();
    dragRotation.current.dragging = true;
    dragRotation.current.lastX = e.clientX;
  };

  const handlePointerMove = (e: { clientX: number }) => {
    if (!dragRotation.current.dragging) return;
    const dx = e.clientX - dragRotation.current.lastX;
    dragRotation.current.lastX = e.clientX;
    dragRotation.current.targetY = THREE.MathUtils.clamp(
      dragRotation.current.targetY + dx * 0.005,
      -0.65,
      0.65
    );
  };

  const handlePointerUp = () => {
    dragRotation.current.dragging = false;
  };

  return (
    <group
      ref={rootRef}
      position={[0, 0, 0]}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerOut={handlePointerUp}
    >
      {/* Stepped Architectural Monolith Plinth */}
      <mesh geometry={plinthOuterGeo} material={materials.anodizedAluminium} position={[0, 0.08, 0]} receiveShadow castShadow />
      <mesh geometry={plinthInnerGeo} material={materials.blackChrome} position={[0, 0.22, 0]} receiveShadow castShadow />

      {/* Outer Monumental Black Chrome Structural Fins */}
      <mesh geometry={finGeometry} material={materials.blackChrome} position={[-2.35, 0.28, 0]} castShadow receiveShadow />
      <mesh geometry={finGeometry} material={materials.blackChrome} position={[2.35, 0.28, 0]} castShadow receiveShadow />

      {/* Titanium Hairline Reveals along inner fin faces */}
      <mesh geometry={inlayStripGeo} material={materials.titaniumAccent} position={[-1.95, 2.65, 0.4]} />
      <mesh geometry={inlayStripGeo} material={materials.titaniumAccent} position={[1.95, 2.65, 0.4]} />

      {/* Overhead Structural Sliding Track Beam */}
      <mesh geometry={trackBeamGeo} material={materials.anodizedAluminium} position={[0, 4.95, 0]} castShadow />
      <mesh geometry={trackBeamGeo} material={materials.brushedSteel} position={[0, 4.78, 0]} scale={[0.96, 0.35, 0.45]} />

      {/* Brushed Stainless Tension Columns & Machined Collars */}
      {[-1.55, 1.55].map((x) => (
        <group key={x} position={[x, 2.6, -0.78]}>
          <mesh geometry={tensionRodGeo} material={materials.brushedSteel} castShadow />
          <mesh geometry={collarGeo} material={materials.blackChrome} position={[0, 2.1, 0]} />
          <mesh geometry={collarGeo} material={materials.blackChrome} position={[0, -2.1, 0]} />
        </group>
      ))}

      {/* Kinetic Parting Tempered Glass Blades */}
      <group ref={leftBladeRef} position={[-0.78, 2.45, 0.15]}>
        <mesh geometry={glassBladeGeo} material={materials.clearGlass} />
        <mesh material={materials.anodizedAluminium} position={[0, 2.12, 0]}>
          <boxGeometry args={[1.48, 0.09, 0.085]} />
        </mesh>
        <mesh material={materials.brushedSteel} position={[0.62, 0, 0.05]}>
          <boxGeometry args={[0.025, 0.65, 0.05]} />
        </mesh>
      </group>

      <group ref={rightBladeRef} position={[0.78, 2.45, -0.05]}>
        <mesh geometry={glassBladeGeo} material={materials.smokedGlass} />
        <mesh material={materials.anodizedAluminium} position={[0, 2.12, 0]}>
          <boxGeometry args={[1.48, 0.09, 0.085]} />
        </mesh>
        <mesh material={materials.brushedSteel} position={[-0.62, 0, 0.05]}>
          <boxGeometry args={[0.025, 0.65, 0.05]} />
        </mesh>
      </group>

      {/* Central Precision Suspended Architectural Core */}
      <mesh ref={coreRingRef} position={[0, 2.35, -1.1]} castShadow>
        <torusGeometry args={[0.72, 0.032, 16, 64]} />
        <primitive object={materials.titaniumAccent} attach="material" />
      </mesh>
    </group>
  );
}
