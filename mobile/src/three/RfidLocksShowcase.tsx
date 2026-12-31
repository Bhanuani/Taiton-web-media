import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
import type { TaitonMaterialSet } from './materials';

interface RfidLocksShowcaseProps {
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

function createLockFaceplateTexture(variant: 'gold' | 'slim' | 'home'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 512);
  ctx.fillStyle = '#0D0F13';
  ctx.fillRect(0, 0, 256, 512);

  if (variant === 'gold') {
    // Upper glossy black RFID reader visor with LED dotted bar + TAITON emblem
    ctx.fillStyle = '#151920';
    ctx.fillRect(28, 36, 200, 14);
    ctx.fillStyle = '#E8F3FF';
    for (let x = 44; x < 212; x += 12) {
      ctx.beginPath();
      ctx.arc(x, 43, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲ TAITON®', 128, 128);
  } else if (variant === 'slim') {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲ TAITON®', 128, 72);
    // White RFID card-tap icon
    ctx.strokeStyle = 'rgba(255,255,255,0.86)';
    ctx.lineWidth = 3;
    ctx.strokeRect(98, 134, 48, 32);
    ctx.beginPath();
    ctx.arc(154, 150, 10, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();
  } else {
    // Smart-home white icon
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(98, 118);
    ctx.lineTo(128, 92);
    ctx.lineTo(158, 118);
    ctx.lineTo(152, 118);
    ctx.lineTo(152, 148);
    ctx.lineTo(104, 148);
    ctx.lineTo(104, 118);
    ctx.closePath();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Scene 03 (2019): RFID, Digital Locks & Lockers
 * Built faithfully from Reference Image 1 with all four distinct 3D smart door lock models
 * mounted on a dark architectural gallery display bench with independent 360° vertical rotation.
 */
export function RfidLocksShowcase({
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
  isDraggingObjectRef,
}: RfidLocksShowcaseProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const handleRefs = [
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
  ];
  const [activeLockIdx, setActiveLockIdx] = useState<number | null>(null);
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

  const assets = useMemo(() => {
    const tex = getProceduralTextures();

    const brushedGold = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E8BD52'),
      emissive: new THREE.Color('#3D2A05'),
      emissiveIntensity: 0.22,
      roughnessMap: tex.brushedRoughness,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0018,
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.38,
      envMapIntensity: 2.1,
    });

    const matteBlack = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1B1E24'),
      emissive: new THREE.Color('#07090C'),
      emissiveIntensity: 0.14,
      roughnessMap: tex.brushedRoughness,
      metalness: 0.65,
      roughness: 0.34,
      clearcoat: 0.22,
      envMapIntensity: 1.85,
    });

    const glossBlack = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0C0E12'),
      emissive: new THREE.Color('#05070A'),
      emissiveIntensity: 0.12,
      metalness: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 2.4,
    });

    const walnutConsole = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2B2018'),
      metalness: 0.12,
      roughness: 0.62,
    });

    const goldPlateTex = createLockFaceplateTexture('gold');
    const slimPlateTex = createLockFaceplateTexture('slim');
    const homePlateTex = createLockFaceplateTexture('home');

    const goldVisorMat = new THREE.MeshBasicMaterial({ map: goldPlateTex, toneMapped: false });
    const slimVisorMat = new THREE.MeshBasicMaterial({ map: slimPlateTex, toneMapped: false });
    const homeVisorMat = new THREE.MeshBasicMaterial({ map: homePlateTex, toneMapped: false });

    return {
      brushedGold,
      matteBlack,
      glossBlack,
      walnutConsole,
      goldVisorMat,
      slimVisorMat,
      homeVisorMat,
      textures: [goldPlateTex, slimPlateTex, homePlateTex],
    };
  }, []);

  useEffect(() => {
    return () => {
      assets.brushedGold.dispose();
      assets.matteBlack.dispose();
      assets.glossBlack.dispose();
      assets.walnutConsole.dispose();
      assets.goldVisorMat.dispose();
      assets.slimVisorMat.dispose();
      assets.homeVisorMat.dispose();
      assets.textures.forEach((t) => t.dispose());
    };
  }, [assets]);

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
      ds.dragging = false;
      ds.pointerId = null;
      if (isDraggingObjectRef) isDraggingObjectRef.current = false;
      document.body.style.cursor = 'auto';
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== 3) return;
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

    // Smooth handle actuation when clicking individual RFID locks
    handleRefs.forEach((ref, i) => {
      if (!ref.current) return;
      const targetRot = activeLockIdx === i ? -0.38 : 0;
      ref.current.rotation.z = THREE.MathUtils.damp(ref.current.rotation.z, targetRot, 8, dt);
    });
  });

  const sceneScale = isMobile ? 0.78 : 1.0;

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
      {/* Warm luxury hardware spotlighting */}
      <pointLight position={[0, 3.8, 3.6]} intensity={28} distance={13} decay={2} color="#FFF6E2" />
      <pointLight position={[-3.2, 2.4, 2.2]} intensity={14} distance={11} decay={2} color="#DCEEFF" />
      <pointLight position={[0, 2.8, -3.4]} intensity={14} distance={11} decay={2} color="#C8E4FF" />

      {/* Grounded Walnut & Brushed Chrome Architectural Display Base (flush at y = 0) */}
      <group ref={turntableRef} scale={sceneScale}>
        <mesh position={[0, 0.05, 0]} receiveShadow castShadow material={assets.walnutConsole}>
          <boxGeometry args={[5.1, 0.1, 1.55]} />
        </mesh>
        <mesh position={[0, 0.12, 0]} receiveShadow castShadow material={materials.architecturalStone}>
          <boxGeometry args={[4.7, 0.04, 1.15]} />
        </mesh>
        <mesh position={[0, 0.142, 0.56]} material={materials.titaniumAccent}>
          <boxGeometry args={[4.66, 0.008, 0.014]} />
        </mesh>

        {/* Individual Weighted Brushed Steel Pedestal Stanchions supporting all 4 Locks */}
        {[-1.56, -0.52, 0.52, 1.56].map((px) => (
          <group key={px} position={[px, 0.14, 0]}>
            <mesh position={[0, 0.03, 0]} material={materials.chrome} castShadow receiveShadow>
              <boxGeometry args={[0.62, 0.06, 0.44]} />
            </mesh>
            <mesh position={[0, 0.28, 0]} material={materials.anodizedAluminium} castShadow>
              <cylinderGeometry args={[0.045, 0.06, 0.46, 20]} />
            </mesh>
          </group>
        ))}

        {/* =================================================================
            LOCK 1 (LEFT): Gold & Gloss Black TAITON Crown RFID Hotel Lock
           ================================================================= */}
        <group
          position={[-1.56, 1.24, 0]}
          onClick={(e) => {
            if (dragState.current.movedDist >= 6) return;
            e.stopPropagation();
            setActiveLockIdx((prev) => (prev === 0 ? null : 0));
          }}
        >
          {/* Main Brushed Gold Escutcheon Body */}
          <mesh position={[0, -0.05, 0]} material={assets.brushedGold} castShadow receiveShadow>
            <boxGeometry args={[0.38, 1.16, 0.12]} />
          </mesh>
          {/* Glossy Black Upper RFID Reader Crown */}
          <mesh position={[0, 0.44, 0.004]} material={assets.glossBlack} castShadow>
            <boxGeometry args={[0.386, 0.36, 0.128]} />
          </mesh>
          <mesh position={[0, 0.44, 0.07]} material={assets.goldVisorMat}>
            <planeGeometry args={[0.34, 0.3]} />
          </mesh>
          {/* Lower Circular Gold Mechanical Cylinder Ring */}
          <mesh position={[0, -0.44, 0.062]} rotation={[Math.PI / 2, 0, 0]} material={assets.brushedGold} castShadow>
            <cylinderGeometry args={[0.072, 0.072, 0.016, 28]} />
          </mesh>
          {/* Articulated Brushed Gold Tubular Lever Handle */}
          <group ref={handleRefs[0]} position={[-0.08, 0.05, 0.075]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={assets.brushedGold} castShadow>
              <cylinderGeometry args={[0.044, 0.044, 0.06, 24]} />
            </mesh>
            <mesh position={[0.22, 0, 0.045]} rotation={[0, 0, Math.PI / 2]} material={assets.brushedGold} castShadow>
              <cylinderGeometry args={[0.036, 0.04, 0.48, 22]} />
            </mesh>
          </group>
        </group>

        {/* =================================================================
            LOCK 2 (CENTER-LEFT): Chamfered Matte Black Digital Escutcheon + Thumbturn
           ================================================================= */}
        <group
          position={[-0.52, 1.24, 0]}
          rotation={[0, -0.22, 0]}
          onClick={(e) => {
            if (dragState.current.movedDist >= 6) return;
            e.stopPropagation();
            setActiveLockIdx((prev) => (prev === 1 ? null : 1));
          }}
        >
          {/* Matte Black Chamfered Escutcheon Slab */}
          <mesh position={[0, 0, 0]} material={assets.matteBlack} castShadow receiveShadow>
            <boxGeometry args={[0.36, 1.26, 0.1]} />
          </mesh>
          {/* Recessed Matte Card Sensor Pad */}
          <mesh position={[0, 0.34, 0.052]} material={assets.glossBlack}>
            <boxGeometry args={[0.28, 0.38, 0.014]} />
          </mesh>
          {/* Vertical Thumbturn Privacy Knob Below Handle */}
          <mesh position={[0, -0.28, 0.07]} material={assets.matteBlack} castShadow>
            <boxGeometry args={[0.055, 0.14, 0.048]} />
          </mesh>
          {/* Bottom Fixing Stud */}
          <mesh position={[0, -0.5, 0.055]} rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
            <cylinderGeometry args={[0.018, 0.018, 0.012, 14]} />
          </mesh>
          {/* Matte Black Tubular Lever Handle */}
          <group ref={handleRefs[1]} position={[-0.08, 0.02, 0.068]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={assets.matteBlack} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.055, 22]} />
            </mesh>
            <mesh position={[0.21, 0, 0.042]} rotation={[0, 0, Math.PI / 2]} material={assets.matteBlack} castShadow>
              <cylinderGeometry args={[0.034, 0.038, 0.45, 20]} />
            </mesh>
          </group>
        </group>

        {/* =================================================================
            LOCK 3 (CENTER-RIGHT): Ultra-Slim Narrow Black TAITON RFID Lock
           ================================================================= */}
        <group
          position={[0.52, 1.24, 0]}
          onClick={(e) => {
            if (dragState.current.movedDist >= 6) return;
            e.stopPropagation();
            setActiveLockIdx((prev) => (prev === 2 ? null : 2));
          }}
        >
          {/* Narrow Rounded Matte Black Escutcheon */}
          <mesh position={[0, 0, 0]} material={assets.matteBlack} castShadow receiveShadow>
            <boxGeometry args={[0.21, 1.38, 0.095]} />
          </mesh>
          <mesh position={[0, 0.69, 0]} rotation={[Math.PI / 2, 0, 0]} material={assets.matteBlack}>
            <cylinderGeometry args={[0.105, 0.105, 0.095, 24]} />
          </mesh>
          <mesh position={[0, -0.69, 0]} rotation={[Math.PI / 2, 0, 0]} material={assets.matteBlack}>
            <cylinderGeometry args={[0.105, 0.105, 0.095, 24]} />
          </mesh>
          {/* Front Brand & Card Sensor Visor */}
          <mesh position={[0, 0.44, 0.05]} material={assets.slimVisorMat}>
            <planeGeometry args={[0.18, 0.36]} />
          </mesh>
          {/* Lower Fingerprint Reader Module */}
          <mesh position={[0, -0.45, 0.048]} material={assets.glossBlack}>
            <boxGeometry args={[0.095, 0.13, 0.015]} />
          </mesh>
          {/* Flat Architectural Matte Black Rectangular Lever */}
          <group ref={handleRefs[2]} position={[-0.02, -0.02, 0.068]}>
            <mesh position={[0.18, 0, 0.032]} material={assets.matteBlack} castShadow>
              <boxGeometry args={[0.42, 0.088, 0.056]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={assets.matteBlack} castShadow>
              <cylinderGeometry args={[0.038, 0.038, 0.065, 20]} />
            </mesh>
          </group>
        </group>

        {/* =================================================================
            LOCK 4 (RIGHT): Wide Glossy Obsidian Smart-Home Touch Lock
           ================================================================= */}
        <group
          position={[1.56, 1.24, 0]}
          onClick={(e) => {
            if (dragState.current.movedDist >= 6) return;
            e.stopPropagation();
            setActiveLockIdx((prev) => (prev === 3 ? null : 3));
          }}
        >
          {/* Wide Obsidian Glass Face Lock Body */}
          <mesh position={[0, -0.04, 0]} material={assets.glossBlack} castShadow receiveShadow>
            <boxGeometry args={[0.38, 1.3, 0.1]} />
          </mesh>
          {/* Home Touch Icon Top Faceplate */}
          <mesh position={[0, 0.41, 0.052]} material={assets.homeVisorMat}>
            <planeGeometry args={[0.32, 0.32]} />
          </mesh>
          {/* Flush Rounded-Square Biometric Fingerprint Pad */}
          <mesh position={[0, 0.08, 0.052]} material={assets.matteBlack}>
            <boxGeometry args={[0.11, 0.14, 0.012]} />
          </mesh>
          {/* Lower Rectangular Sleek Black Lever Handle */}
          <group ref={handleRefs[3]} position={[-0.06, -0.34, 0.068]}>
            <mesh position={[0.22, 0, 0.038]} material={assets.matteBlack} castShadow>
              <boxGeometry args={[0.48, 0.09, 0.06]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={assets.matteBlack} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.065, 20]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
