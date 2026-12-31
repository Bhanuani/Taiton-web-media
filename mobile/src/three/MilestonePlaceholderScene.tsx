import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { MilestonePlaceholderAsset } from '../data/milestoneAssets';
import type { TaitonMaterialSet } from './materials';
import { isNativeAndroid } from '../native/capacitorBridge';

interface MilestonePlaceholderSceneProps {
  asset: MilestonePlaceholderAsset;
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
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
  isDraggingObjectRef,
}: MilestonePlaceholderSceneProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    targetYaw: 0,
    currentYaw: 0,
  });
  const [loadedTexture, setLoadedTexture] = useState<THREE.Texture | null>(null);
  const sceneIndex = Number(asset.sceneCode);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      ds.lastX = e.clientX;
      // Full unrestricted 360-degree vertical-axis product inspection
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
      if (custom.detail?.sceneIndex !== sceneIndex) return;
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
  }, [sceneIndex, isDraggingObjectRef]);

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

  const activeTexture = loadedTexture ?? placeholderTexture;
  const displayScale = isMobile ? 0.82 : 0.96;

  const isAndroidShowroom = useMemo(() => isNativeAndroid(), []);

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
      {/* Dedicated architectural gallery fill light for crisp legibility */}
      <pointLight position={[0, 3.2, 3.2]} intensity={18} distance={11} decay={2} color="#EBF5FF" />
      <pointLight position={[0, 2.8, -3.2]} intensity={12} distance={10} decay={2} color="#C8E4FF" />

      {/* Grounded Circular Exhibition Base (Desktop/Web; omitted on Android Everest showroom) */}
      {!isAndroidShowroom && (
        <>
          <mesh position={[0, 0.05, 0]} receiveShadow castShadow material={materials.architecturalStone}>
            <cylinderGeometry args={[2.35, 2.52, 0.1, 48]} />
          </mesh>
          <mesh position={[0, 0.103, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.22, 2.28, 48]} />
            <meshBasicMaterial color="#87CEEB" transparent opacity={0.58} side={THREE.DoubleSide} />
          </mesh>
        </>
      )}

      {/* Complete 360°-Rotatable Supported Display Assembly (Never floating) */}
      <group ref={turntableRef} position={[0, 0.1, 0]}>
        <mesh position={[0, 0.025, 0]} material={materials.anodizedAluminium} receiveShadow castShadow>
          <boxGeometry args={[3.72, 0.05, 0.72]} />
        </mesh>

        {/* Twin Structural Brushed-Chrome Stanchion Legs connecting Plinth to Frame */}
        {[-1.32, 1.32].map((lx) => (
          <mesh key={lx} position={[lx, 0.22, 0]} material={materials.chrome} castShadow>
            <boxGeometry args={[0.075, 0.36, 0.12]} />
          </mesh>
        ))}

        {/* Physically Mounted Brushed-Aluminium Milestone Monolith & Replaceable Image Display */}
        <group position={[0, 0.38 + 1.12 * displayScale, 0]} scale={displayScale}>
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
        </group>
      </group>
    </group>
  );
}
