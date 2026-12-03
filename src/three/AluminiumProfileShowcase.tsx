import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bindTaitonPbrMaterials, loadTaitonGLTF } from './gltfLoaderConfig';
import type { TaitonMaterialSet } from './materials';

interface AluminiumProfileShowcaseProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
}

/**
 * Scene 03 Macro Showcase:
 * Lazy-loads Meshopt-compressed T-45 / T-80 black anodized aluminium profile GLB
 * with thermal break, acoustic EPDM seals, and machined 316SS miter cleat.
 */
export function AluminiumProfileShowcase({
  materials,
  scrollProgressRef,
}: AluminiumProfileShowcaseProps) {
  const gltf = loadTaitonGLTF('/models/profile-t45.glb');
  const sceneRootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);
  const pointerYaw = useRef({ target: 0, current: 0, dragging: false, lastX: 0 });

  const sceneClone = useMemo(() => {
    const clone = gltf.scene.clone(true);
    bindTaitonPbrMaterials(clone, materials, true);
    return clone;
  }, [gltf.scene, materials]);

  const thermalCore = useMemo(
    () => sceneClone.getObjectByName('thermal_break_core'),
    [sceneClone]
  );
  const cornerCleat = useMemo(
    () => sceneClone.getObjectByName('corner_cleat_steel'),
    [sceneClone]
  );

  useEffect(() => {
    return () => {
      // Shared materials are disposed centrally; remove cloned refs cleanly
      sceneClone.clear();
    };
  }, [sceneClone]);

  useFrame((state, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    if (sceneRootRef.current) {
      sceneRootRef.current.visible = p >= 0.21 && p <= 0.50;
    }

    // Subtle exploded assembly separation when camera enters Scene 03 macro range
    const focus = THREE.MathUtils.smoothstep(p, 0.28, 0.37) * (1 - THREE.MathUtils.smoothstep(p, 0.41, 0.47));

    if (thermalCore) {
      thermalCore.position.y = THREE.MathUtils.damp(thermalCore.position.y, focus * 0.22, 5, dt);
    }
    if (cornerCleat) {
      cornerCleat.position.x = THREE.MathUtils.damp(cornerCleat.position.x, 0.42 + focus * 0.2, 5, dt);
    }

    if (groupRef.current) {
      pointerYaw.current.current = THREE.MathUtils.damp(
        pointerYaw.current.current,
        pointerYaw.current.target,
        6,
        dt
      );
      groupRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.4) * 0.09 + (p - 0.35) * 0.8 + pointerYaw.current.current;
      groupRef.current.position.y = 1.4 + Math.sin(state.clock.elapsedTime * 0.8) * 0.04;
    }
  });

  return (
    <group ref={sceneRootRef} position={[0, 0, -12]}>
      {/* Architectural inspection plinth */}
      <mesh position={[0, 0.04, 0]} receiveShadow material={materials.architecturalStone}>
        <cylinderGeometry args={[2.35, 2.55, 0.08, 48]} />
      </mesh>
      <mesh position={[0, 0.085, 0]} material={materials.titaniumAccent}>
        <torusGeometry args={[2.1, 0.012, 8, 64]} />
      </mesh>

      <group
        ref={groupRef}
        position={[0, 1.4, 0]}
        scale={1.35}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerYaw.current.dragging = true;
          pointerYaw.current.lastX = e.clientX;
        }}
        onPointerMove={(e) => {
          if (!pointerYaw.current.dragging) return;
          const dx = e.clientX - pointerYaw.current.lastX;
          pointerYaw.current.lastX = e.clientX;
          pointerYaw.current.target += dx * 0.008;
        }}
        onPointerUp={() => {
          pointerYaw.current.dragging = false;
        }}
        onPointerOut={() => {
          pointerYaw.current.dragging = false;
        }}
      >
        <primitive object={sceneClone} />
      </group>
    </group>
  );
}
