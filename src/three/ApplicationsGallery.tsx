import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { APPLICATIONS } from '../data/scenes';
import { bindTaitonPbrMaterials, loadTaitonGLTF } from './gltfLoaderConfig';
import { soundEngine } from '../audio/soundEngine';
import type { ApplicationSpec } from '../types/scene';
import type { TaitonMaterialSet } from './materials';

interface ApplicationsGalleryProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  selectedApp: ApplicationSpec | null;
  onSelectApp: (app: ApplicationSpec) => void;
  isMobile: boolean;
}

const MODEL_PATHS: Record<string, string> = {
  'sliding-folding': '/models/sliding-folding.glb',
  'shower-enclosures': '/models/shower-enclosure.glb',
  'office-partitions': '/models/office-partition.glb',
  'wardrobe-systems': '/models/wardrobe-system.glb',
  'aluminium-profiles': '/models/profile-t45.glb',
};

interface ApplicationStationProps {
  app: ApplicationSpec;
  materials: TaitonMaterialSet;
  isSelected: boolean;
  onSelect: (app: ApplicationSpec) => void;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile: boolean;
}

function ApplicationStation({
  app,
  materials,
  isSelected,
  onSelect,
  scrollProgressRef,
  isMobile,
}: ApplicationStationProps) {
  const gltf = loadTaitonGLTF(MODEL_PATHS[app.id]);
  const [hovered, setHovered] = useState(false);
  const itemRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const sceneClone = useMemo(() => {
    const clone = gltf.scene.clone(true);
    bindTaitonPbrMaterials(clone, materials, !isMobile);
    return clone;
  }, [gltf.scene, materials, isMobile]);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useEffect(() => {
    return () => {
      sceneClone.clear();
    };
  }, [sceneClone]);

  const modelScale = app.id === 'aluminium-profiles' ? 0.62 : 0.72;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollProgressRef.current;
    const galleryActive = THREE.MathUtils.smoothstep(p, 0.7, 0.78);

    if (itemRef.current) {
      const targetScale = (hovered || isSelected ? 1.09 : 1.0) * galleryActive;
      const s = THREE.MathUtils.damp(itemRef.current.scale.x, Math.max(targetScale, 0.001), 6, dt);
      itemRef.current.scale.setScalar(s);
      itemRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.45 + app.position[0]) * 0.16 +
        (hovered || isSelected ? 0.35 : 0);
    }

    if (ringRef.current) {
      const mat = ringRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, hovered || isSelected ? 0.92 : 0.25, 8, dt);
    }
  });

  return (
    <group position={app.position}>
      {/* Pedestal slab */}
      <mesh position={[0, -1.08, 0]} receiveShadow material={materials.anodizedAluminium}>
        <cylinderGeometry args={[0.92, 1.02, 0.12, 32]} />
      </mesh>
      <mesh ref={ringRef} position={[0, -1.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.85, 0.89, 48]} />
        <meshBasicMaterial color="#c8a97e" transparent opacity={0.25} side={THREE.DoubleSide} />
      </mesh>

      <group
        ref={itemRef}
        position={[0, -0.98, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          soundEngine.playHoverCue();
        }}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playSelectCue();
          onSelect(app);
        }}
      >
        <group scale={modelScale} position={[0, app.id === 'aluminium-profiles' ? 0.95 : 0, 0]}>
          <primitive object={sceneClone} />
        </group>

        {/* Minimal floating index label visible during Scene 06 */}
        <Html
          position={[0, 2.15, 0]}
          center
          distanceFactor={10}
          style={{
            pointerEvents: 'none',
            transition: 'opacity 250ms ease',
            opacity: hovered || isSelected ? 1 : 0.72,
          }}
        >
          <div className="whitespace-nowrap rounded-sm border border-white/15 bg-[#050608]/85 px-2.5 py-1 text-center backdrop-blur-md">
            <div className="font-mono text-[9px] tracking-[0.22em] text-[#c8a97e]">{app.code}</div>
            <div className="font-sans text-[11px] font-medium tracking-[0.08em] text-white">
              {app.name}
            </div>
          </div>
        </Html>
      </group>
    </group>
  );
}

/**
 * Scene 06: Five Architectural Hardware Applications arranged along an atmospheric curved gallery.
 */
export function ApplicationsGallery({
  materials,
  scrollProgressRef,
  selectedApp,
  onSelectApp,
  isMobile,
}: ApplicationsGalleryProps) {
  return (
    <group>
      {APPLICATIONS.map((app) => (
        <ApplicationStation
          key={app.id}
          app={app}
          materials={materials}
          isSelected={selectedApp?.id === app.id}
          onSelect={onSelectApp}
          scrollProgressRef={scrollProgressRef}
          isMobile={isMobile}
        />
      ))}
    </group>
  );
}
