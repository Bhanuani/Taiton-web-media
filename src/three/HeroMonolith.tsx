import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

interface HeroMonolithProps {
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile: boolean;
}

const HERO_PLANE_SIZE = 5.8;

/**
 * Scene 01–02 Hero Visual:
 * Displays the TAITON architectural glass partition image on a proportional
 * 3D image plane that reuses the hero entrance, idle sway, drag-to-inspect tilt,
 * and scroll-driven camera approach/transition.
 */
export function HeroMonolith({ scrollProgressRef, isMobile }: HeroMonolithProps) {
  const rootRef = useRef<THREE.Group>(null);
  const planeRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const dragRotation = useRef({ targetY: 0, currentY: 0, dragging: false, lastX: 0 });
  const entranceElapsed = useRef(0);

  const texture = useTexture(`${import.meta.env.BASE_URL}images/hero-partition.jpg`);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = isMobile ? 4 : 8;
    texture.needsUpdate = true;
  }, [texture, isMobile]);

  const planeGeo = useMemo(() => new THREE.PlaneGeometry(HERO_PLANE_SIZE, HERO_PLANE_SIZE), []);

  useEffect(() => {
    return () => {
      planeGeo.dispose();
    };
  }, [planeGeo]);

  useFrame((state, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    // Match the 0.65s cubic-out entrance timing of the hero overlay
    entranceElapsed.current = Math.min(0.65, entranceElapsed.current + dt);
    const rawEntrance = entranceElapsed.current / 0.65;
    const entranceEase = 1 - Math.pow(1 - rawEntrance, 3);

    // Kinetic scroll-driven approach & fade across Scene 01–02 transition
    const approachAmount = THREE.MathUtils.smoothstep(p, 0.1, 0.27);
    const exitFade = 1 - THREE.MathUtils.smoothstep(p, 0.23, 0.34);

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

    if (planeRef.current) {
      const baseScale = THREE.MathUtils.lerp(0.94, 1.0, entranceEase) * (1 + approachAmount * 0.06);
      planeRef.current.scale.setScalar(baseScale);
      planeRef.current.position.y =
        THREE.MathUtils.lerp(2.6, 2.88, entranceEase) + approachAmount * 0.08;
      planeRef.current.position.z = -approachAmount * 0.45;
    }

    if (matRef.current) {
      matRef.current.opacity = entranceEase * exitFade;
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
      <mesh ref={planeRef} geometry={planeGeo} position={[0, 2.88, 0]}>
        <meshBasicMaterial
          ref={matRef}
          map={texture}
          transparent
          opacity={0}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
