import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { MilestonePlaceholderAsset } from '../data/milestoneAssets';
import type { TaitonMaterialSet } from './materials';

interface MilestonePlaceholderSceneProps {
  asset: MilestonePlaceholderAsset;
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
}

function createPlaceholderPlateTexture(asset: MilestonePlaceholderAsset): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Deep architectural obsidian-navy slate backdrop
  const bg = ctx.createLinearGradient(0, 0, 1024, 640);
  bg.addColorStop(0, '#091529');
  bg.addColorStop(0.55, '#0D2144');
  bg.addColorStop(1, '#060E1D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 640);

  // Subtle precision architectural grid lines
  ctx.strokeStyle = 'rgba(135, 206, 235, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 64; x < 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 640);
    ctx.stroke();
  }
  for (let y = 64; y < 640; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Outer perimeter architectural hairline border
  ctx.strokeStyle = 'rgba(135, 206, 235, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 592);

  // Top badge row: Milestone code & year
  ctx.fillStyle = '#87CEEB';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`MILESTONE ${asset.sceneCode}  //  TAITON JOURNEY`, 64, 86);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(64, 108, 896, 1);

  // Prominent chronological Year
  ctx.fillStyle = '#87CEEB';
  ctx.font = '700 132px Inter, system-ui, sans-serif';
  ctx.fillText(String(asset.year), 64, 265);

  // Milestone Title with clean automatic wrapping
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 44px Inter, system-ui, sans-serif';
  const words = asset.title.split(' ');
  const lines: string[] = [];
  let currentLine = '';
  for (const word of words) {
    const test = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(test).width > 880 && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = test;
    }
  }
  if (currentLine) lines.push(currentLine);

  lines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, 64, 355 + idx * 54);
  });

  // Subtitle
  ctx.fillStyle = '#B8D4EA';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(asset.subtitle, 64, lines.length > 1 ? 470 : 422);

  // Bottom replaceable placeholder indicator bar
  ctx.fillStyle = 'rgba(20, 54, 125, 0.48)';
  ctx.fillRect(64, 520, 896, 54);
  ctx.strokeStyle = 'rgba(135, 206, 235, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 520, 896, 54);

  ctx.fillStyle = '#EAF6FF';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.fillText(
    `PLACEHOLDER VISUAL · READY FOR ${asset.year} PRODUCT IMAGE (${asset.sceneCode})`,
    88,
    553
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Consistent architectural 3D exhibition station for journey milestones awaiting final imagery/3D assets.
 * Automatically swaps from the canvas milestone plate to `asset.imageUrl` once supplied.
 */
export function MilestonePlaceholderScene({
  asset,
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
}: MilestonePlaceholderSceneProps) {
  const rootRef = useRef<THREE.Group>(null);
  const frameRef = useRef<THREE.Group>(null);
  const dragState = useRef({ dragging: false, lastX: 0, targetYaw: 0, currentYaw: 0 });
  const [loadedTexture, setLoadedTexture] = useState<THREE.Texture | null>(null);

  const placeholderTexture = useMemo(() => createPlaceholderPlateTexture(asset), [asset]);

  useEffect(() => {
    if (!asset.imageUrl) {
      setLoadedTexture(null);
      return;
    }

    let disposed = false;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(asset.imageUrl, (resolved) => {
      if (disposed) {
        resolved.dispose();
        return;
      }
      resolved.colorSpace = THREE.SRGBColorSpace;
      resolved.anisotropy = 8;
      setLoadedTexture(resolved);
    });

    return () => {
      disposed = true;
      tex.dispose();
    };
  }, [asset.imageUrl]);

  useEffect(() => {
    return () => {
      placeholderTexture.dispose();
    };
  }, [placeholderTexture]);

  useFrame((state, delta) => {
    const p = scrollProgressRef.current;
    const dt = Math.min(delta, 0.05);

    if (rootRef.current) {
      rootRef.current.visible = p >= visibilityRange[0] && p <= visibilityRange[1];
    }

    if (frameRef.current) {
      dragState.current.currentYaw = THREE.MathUtils.damp(
        dragState.current.currentYaw,
        dragState.current.targetYaw,
        6,
        dt
      );
      const subtleFloat = Math.sin(state.clock.elapsedTime * 0.8 + asset.year) * 0.035;
      frameRef.current.position.y = 1.56 + subtleFloat;
      frameRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.35 + Number(asset.sceneCode)) * 0.06 +
        dragState.current.currentYaw;
    }
  });

  const activeTexture = loadedTexture ?? placeholderTexture;
  const displayScale = isMobile ? 0.82 : 0.96;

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
        dragState.current.targetYaw = THREE.MathUtils.clamp(
          dragState.current.targetYaw + dx * 0.006,
          -0.65,
          0.65
        );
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
      {/* Dedicated architectural gallery fill light for crisp legibility */}
      <pointLight position={[0, 3.2, 2.8]} intensity={18} distance={10} decay={2} color="#EBF5FF" />

      {/* Grounded dark stone architectural plinth + slim sky-blue accent ring */}
      <mesh position={[0, 0.06, 0]} receiveShadow castShadow material={materials.architecturalStone}>
        <boxGeometry args={[4.4, 0.12, 1.4]} />
      </mesh>
      <mesh position={[0, 0.13, 0]} material={materials.anodizedAluminium} receiveShadow>
        <boxGeometry args={[3.9, 0.03, 0.92]} />
      </mesh>
      <mesh position={[0, 0.148, 0.44]} material={materials.titaniumAccent}>
        <boxGeometry args={[3.86, 0.012, 0.014]} />
      </mesh>

      {/* Suspended Brushed-Aluminium Milestone Monolith & Replaceable Image Display */}
      <group ref={frameRef} position={[0, 1.56, 0]} scale={displayScale}>
        {/* Outer brushed dark chrome chassis */}
        <mesh material={materials.blackChrome} castShadow receiveShadow>
          <boxGeometry args={[3.56, 2.24, 0.11]} />
        </mesh>
        {/* Top & bottom precision sky-titanium accent rails */}
        <mesh position={[0, 1.135, 0]} material={materials.titaniumAccent}>
          <boxGeometry args={[3.58, 0.024, 0.125]} />
        </mesh>
        <mesh position={[0, -1.135, 0]} material={materials.titaniumAccent}>
          <boxGeometry args={[3.58, 0.024, 0.125]} />
        </mesh>

        {/* Front Exhibition Plate (placeholder canvas texture OR user-provided milestone image) */}
        <mesh position={[0, 0, 0.058]}>
          <planeGeometry args={[3.36, 2.08]} />
          <meshBasicMaterial map={activeTexture} toneMapped={false} />
        </mesh>

        {/* Rear Architectural Plate */}
        <mesh position={[0, 0, -0.058]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[3.36, 2.08]} />
          <meshBasicMaterial map={activeTexture} toneMapped={false} />
        </mesh>

        {/* Vertical stainless stanchions anchoring display cleanly to plinth */}
        {[-1.35, 1.35].map((sx) => (
          <mesh key={sx} position={[sx, -1.26, 0]} material={materials.silverAluminium} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 0.34, 16]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
