import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bindTaitonPbrMaterials, loadTaitonGLTF } from './gltfLoaderConfig';
import type { TaitonMaterialSet } from './materials';

interface ShowerEnclosureShowcaseProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
}

/**
 * Scene 04–05 Product Showcase:
 * Lazy-loads compressed frameless glass shower enclosure GLB with 10mm refractive glass,
 * animated pivot door articulation, 316SS hinges, and interactive orbital rotation.
 */
export function ShowerEnclosureShowcase({
  materials,
  scrollProgressRef,
}: ShowerEnclosureShowcaseProps) {
  const gltf = loadTaitonGLTF('/models/shower-enclosure.glb');
  const rootRef = useRef<THREE.Group>(null);
  const dragState = useRef({ dragging: false, lastX: 0, targetYaw: 0, currentYaw: 0 });

  const sceneClone = useMemo(() => {
    const clone = gltf.scene.clone(true);
    bindTaitonPbrMaterials(clone, materials, true);
    return clone;
  }, [gltf.scene, materials]);

  const pivotDoor = useMemo(
    () => sceneClone.getObjectByName('PivotDoorGroup'),
    [sceneClone]
  );

  useEffect(() => {
    return () => {
      sceneClone.clear();
    };
  }, [sceneClone]);

  useFrame((_, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    // Smoothly articulate the frameless glass pivot door open between Scene 04 and Scene 05
    const doorSwing = THREE.MathUtils.smoothstep(p, 0.47, 0.63) * 0.62;
    if (pivotDoor) {
      pivotDoor.rotation.y = THREE.MathUtils.damp(pivotDoor.rotation.y, -doorSwing, 4.5, dt);
    }

    if (rootRef.current) {
      rootRef.current.visible = p >= 0.41 && p <= 0.75;
      dragState.current.currentYaw = THREE.MathUtils.damp(
        dragState.current.currentYaw,
        dragState.current.targetYaw,
        6,
        dt
      );
      rootRef.current.rotation.y = dragState.current.currentYaw;
    }
  });

  return (
    <group
      ref={rootRef}
      position={[0, 0.05, -24]}
      onPointerDown={(e) => {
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
    >
      <primitive object={sceneClone} />
      {/* Subtle overhead linear architectural fixture */}
      <mesh position={[0, 3.25, -0.15]} material={materials.silverAluminium}>
        <boxGeometry args={[2.4, 0.05, 0.08]} />
      </mesh>
      <mesh position={[0, 3.215, -0.15]}>
        <boxGeometry args={[2.28, 0.012, 0.04]} />
        <meshBasicMaterial color="#FFF4DE" />
      </mesh>
    </group>
  );
}
