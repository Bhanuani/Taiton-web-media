import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import krishnaRadhaArtUrl from '../assets/krishna-radha-5d.jpg';
import type { TaitonMaterialSet } from './materials';
import { isNativeAndroid } from '../native/capacitorBridge';

interface EmbossGlassShowcaseProps {
  position: [number, number, number];
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  visibilityRange: [number, number];
  isMobile?: boolean;
  isDraggingObjectRef?: React.MutableRefObject<boolean>;
}

interface EmbossTextures {
  colorTex: THREE.CanvasTexture;
  reliefBumpTex: THREE.CanvasTexture;
  roughnessTex: THREE.CanvasTexture;
}

/**
 * Generates high-resolution color, Sobel-derived 5D embossed relief bump map,
 * and specular roughness map directly from the uploaded reference artwork
 * without distorting composition, faces, or colors.
 */
function buildEmbossGlassTextures(img: HTMLImageElement): EmbossTextures {
  const srcX = Math.round(img.width * 0.156);
  const srcY = Math.round(img.height * 0.048);
  const srcW = Math.round(img.width * 0.665);
  const srcH = Math.round(img.height * 0.904);

  const outW = 768;
  const outH = Math.round((outW * srcH) / srcW);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = outW;
  colorCanvas.height = outH;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

  const imgData = cCtx.getImageData(0, 0, outW, outH);
  const pixels = imgData.data;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = outW;
  bumpCanvas.height = outH;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bumpData = bCtx.createImageData(outW, outH);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = outW;
  roughCanvas.height = outH;
  const rCtx = roughCanvas.getContext('2d')!;
  const roughData = rCtx.createImageData(outW, outH);

  const luma = new Float32Array(outW * outH);
  for (let i = 0; i < outW * outH; i++) {
    const idx = i * 4;
    luma[i] = (0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]) / 255;
  }

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const i = y * outW + x;
      const pxIdx = i * 4;

      const xL = Math.max(0, x - 1);
      const xR = Math.min(outW - 1, x + 1);
      const yU = Math.max(0, y - 1);
      const yD = Math.min(outH - 1, y + 1);

      // Multi-tap relief gradient + luminance depth + fine micro-crystal glass grain
      const gx = luma[y * outW + xR] - luma[y * outW + xL];
      const gy = luma[yD * outW + x] - luma[yU * outW + x];
      const edgeRelief = Math.min(1, Math.hypot(gx, gy) * 3.8);

      const r = pixels[pxIdx] / 255;
      const g = pixels[pxIdx + 1] / 255;
      const b = pixels[pxIdx + 2] / 255;
      // Warm metallic gold tones & bright jewelry/embroidered fabrics stand proudest in 5D print
      const warmGoldRelief = Math.max(0, r * 0.7 + g * 0.45 - b * 0.55);
      const microCrystal = ((Math.sin(x * 0.85 + y * 0.35) * 0.5 + 0.5) * 0.06);

      const heightVal = THREE.MathUtils.clamp(
        0.22 + luma[i] * 0.42 + edgeRelief * 0.28 + warmGoldRelief * 0.32 + microCrystal,
        0,
        1
      );
      const bByte = Math.round(heightVal * 255);

      bumpData.data[pxIdx] = bByte;
      bumpData.data[pxIdx + 1] = bByte;
      bumpData.data[pxIdx + 2] = bByte;
      bumpData.data[pxIdx + 3] = 255;

      // Raised embossed details & glass highlights stay ultra-glossy; deeper recesses stay fine-etched satin
      const roughVal = THREE.MathUtils.clamp(0.42 - edgeRelief * 0.26 - warmGoldRelief * 0.14, 0.1, 0.46);
      const rByte = Math.round(roughVal * 255);
      roughData.data[pxIdx] = rByte;
      roughData.data[pxIdx + 1] = rByte;
      roughData.data[pxIdx + 2] = rByte;
      roughData.data[pxIdx + 3] = 255;
    }
  }

  bCtx.putImageData(bumpData, 0, 0);
  rCtx.putImageData(roughData, 0, 0);

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 8;

  const reliefBumpTex = new THREE.CanvasTexture(bumpCanvas);
  reliefBumpTex.anisotropy = 8;

  const roughnessTex = new THREE.CanvasTexture(roughCanvas);
  roughnessTex.anisotropy = 8;

  return { colorTex, reliefBumpTex, roughnessTex };
}

/**
 * Scene 10 (2024): 5D Emboss Glass Printing
 * Renders the user-supplied Krishna & Radha artwork onto a multi-layer physical
 * architectural glass slab with realistic raised embossed relief, refracting surface
 * clearcoat highlights, polished sea-green glass edges, and full Y+X 3D rotation.
 */
export function EmbossGlassShowcase({
  position,
  materials,
  scrollProgressRef,
  visibilityRange,
  isMobile = false,
  isDraggingObjectRef,
}: EmbossGlassShowcaseProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turntableRef = useRef<THREE.Group>(null);
  const sheenLightRef = useRef<THREE.PointLight>(null);
  const [embossTex, setEmbossTex] = useState<EmbossTextures | null>(null);

  const dragState = useRef({
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    lastY: 0,
    targetYaw: 0,
    currentYaw: 0,
    targetPitch: 0,
    currentPitch: 0,
  });

  useEffect(() => {
    let disposed = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      setEmbossTex(buildEmbossGlassTextures(img));
    };
    img.src = krishnaRadhaArtUrl;
    return () => {
      disposed = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (embossTex) {
        embossTex.colorTex.dispose();
        embossTex.reliefBumpTex.dispose();
        embossTex.roughnessTex.dispose();
      }
    };
  }, [embossTex]);

  const glassMats = useMemo(() => {
    const enableTransmission = materials.clearGlass.transmission > 0;

    // Protective front crystal glass slab giving real specular reflection & IOR refraction
    const frontGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EFF8FC'),
      metalness: 0.02,
      roughness: 0.04,
      transmission: enableTransmission ? 0.88 : 0,
      transparent: true,
      opacity: enableTransmission ? 1 : 0.24,
      ior: 1.52,
      thickness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 0.98,
      iridescence: 0.22,
      iridescenceIOR: 1.38,
      envMapIntensity: 2.4,
      depthWrite: false,
    });

    // Signature sea-green polished edges of 14mm tempered architectural glass
    const edgeGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7BD3BE'),
      emissive: new THREE.Color('#134238'),
      emissiveIntensity: 0.22,
      metalness: 0.05,
      roughness: 0.08,
      transparent: true,
      opacity: 0.92,
      clearcoat: 1.0,
      envMapIntensity: 2.2,
    });

    return {
      frontBoxArray: [edgeGlass, edgeGlass, edgeGlass, edgeGlass, frontGlass, frontGlass] as THREE.Material[],
      frontGlass,
      edgeGlass,
    };
  }, [materials.clearGlass.transmission]);

  useEffect(() => {
    return () => {
      glassMats.frontGlass.dispose();
      glassMats.edgeGlass.dispose();
    };
  }, [glassMats]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const ds = dragState.current;
      if (!ds.dragging || e.pointerId !== ds.pointerId) return;
      const dx = e.clientX - ds.lastX;
      const dy = e.clientY - ds.lastY;
      ds.lastX = e.clientX;
      ds.lastY = e.clientY;
      ds.targetYaw += dx * 0.008;
      ds.targetPitch = THREE.MathUtils.clamp(ds.targetPitch + dy * 0.006, -0.85, 0.85);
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
      if (custom.detail?.sceneIndex !== 10) return;
      if (custom.detail.action === 'reset') {
        dragState.current.targetYaw = 0;
        dragState.current.targetPitch = 0;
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

  useFrame((state, delta) => {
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
      dragState.current.currentPitch = THREE.MathUtils.damp(
        dragState.current.currentPitch,
        dragState.current.targetPitch,
        7.5,
        dt
      );
      turntableRef.current.rotation.order = 'YXZ';
      turntableRef.current.rotation.y = dragState.current.currentYaw;
      turntableRef.current.rotation.x = dragState.current.currentPitch;
    }

    // Subtle raking gallery light sweep accentuating 5D raised embossed contours & glass gloss
    if (sheenLightRef.current) {
      const t = state.clock.elapsedTime;
      sheenLightRef.current.position.x = Math.sin(t * 0.65) * 1.9;
      sheenLightRef.current.position.y = 2.0 + Math.cos(t * 0.45) * 0.55;
    }
  });

  // Portrait glass door/panel matching native interior crop ratio (~0.52)
  const panelW = 1.38;
  const panelH = 2.66;
  const displayScale = isMobile ? 0.72 : 0.96;

  return (
    <group
      ref={rootRef}
      position={position}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragState.current.dragging = true;
        dragState.current.pointerId = e.pointerId;
        dragState.current.lastX = e.clientX;
        dragState.current.lastY = e.clientY;
        if (isDraggingObjectRef) isDraggingObjectRef.current = true;
        document.body.style.cursor = 'grabbing';
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        dragState.current.targetYaw = 0;
        dragState.current.targetPitch = 0;
      }}
    >
      {/* Dedicated warm architectural lighting revealing 5D embossed relief & crystal glass sheen */}
      <pointLight ref={sheenLightRef} position={[1.4, 2.2, 2.4]} intensity={24} distance={10} decay={2} color="#FFF4DF" />
      <pointLight position={[-1.8, 2.6, 2.8]} intensity={14} distance={10} decay={2} color="#DCEEFF" />
      <pointLight position={[0, 2.2, -3.2]} intensity={16} distance={10} decay={2} color="#EAF6FF" />

      {/* Grounded Architectural Lounge Exhibition Plinth (Desktop/Web; slim anodized rail on Android Everest showroom) */}
      <group scale={displayScale}>
        {!isNativeAndroid() && (
          <mesh position={[0, 0.055, 0]} receiveShadow castShadow material={materials.architecturalStone}>
            <boxGeometry args={[2.55, 0.11, 1.25]} />
          </mesh>
        )}
        <mesh position={[0, 0.116, 0]} material={materials.anodizedAluminium} receiveShadow>
          <boxGeometry args={[2.2, 0.014, isNativeAndroid() ? 0.32 : 0.92]} />
        </mesh>
        {!isNativeAndroid() && (
          <mesh position={[0, 0.125, 0.45]} material={materials.titaniumAccent}>
            <boxGeometry args={[2.16, 0.008, 0.014]} />
          </mesh>
        )}
      </group>

      {/* Vertically Centered 3D Rotatable 5D Emboss Glass Panel Assembly */}
      <group ref={turntableRef} position={[0, (0.12 + panelH / 2) * displayScale, 0]} scale={displayScale}>
        {/* Outer Slim Matte-Black & Champagne Titanium Aluminium Perimeter Frame */}
        <mesh position={[0, panelH / 2 + 0.025, 0]} material={materials.blackChrome} castShadow>
          <boxGeometry args={[panelW + 0.1, 0.05, 0.085]} />
        </mesh>
        <mesh position={[0, -(panelH / 2 + 0.025), 0]} material={materials.blackChrome} castShadow>
          <boxGeometry args={[panelW + 0.1, 0.05, 0.085]} />
        </mesh>
        <mesh position={[-(panelW / 2 + 0.025), 0, 0]} material={materials.blackChrome} castShadow>
          <boxGeometry args={[0.05, panelH + 0.1, 0.085]} />
        </mesh>
        <mesh position={[panelW / 2 + 0.025, 0, 0]} material={materials.blackChrome} castShadow>
          <boxGeometry args={[0.05, panelH + 0.1, 0.085]} />
        </mesh>
        {/* Champagne Gold Inner Architectural Frame Fillet */}
        <mesh position={[0, panelH / 2 + 0.002, 0.044]} material={materials.titaniumAccent}>
          <boxGeometry args={[panelW + 0.04, 0.012, 0.008]} />
        </mesh>
        <mesh position={[0, -(panelH / 2 + 0.002), 0.044]} material={materials.titaniumAccent}>
          <boxGeometry args={[panelW + 0.04, 0.012, 0.008]} />
        </mesh>

        {/* Sub-Layer 1: 5D Embossed Ceramic-Ink Artwork Relief Core (Front + Rear visibility) */}
        {embossTex && (
          <>
            <mesh position={[0, 0, 0.004]}>
              <planeGeometry args={[panelW, panelH, 24, 36]} />
              <meshPhysicalMaterial
                map={embossTex.colorTex}
                bumpMap={embossTex.reliefBumpTex}
                bumpScale={0.036}
                roughnessMap={embossTex.roughnessTex}
                roughness={0.32}
                metalness={0.14}
                clearcoat={0.88}
                clearcoatRoughness={0.06}
                iridescence={0.32}
                iridescenceIOR={1.36}
                envMapIntensity={1.65}
              />
            </mesh>
            <mesh position={[0, 0, -0.006]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[panelW, panelH]} />
              <meshPhysicalMaterial
                map={embossTex.colorTex}
                bumpMap={embossTex.reliefBumpTex}
                bumpScale={0.032}
                roughnessMap={embossTex.roughnessTex}
                roughness={0.34}
                metalness={0.12}
                clearcoat={0.85}
                envMapIntensity={1.55}
              />
            </mesh>
          </>
        )}

        {/* Sub-Layer 2: Front Crystal Clear Tempered Architectural Glass Slab with Sea-Green Polished Edges */}
        <mesh position={[0, 0, 0.015]} material={glassMats.frontBoxArray} castShadow receiveShadow>
          <boxGeometry args={[panelW, panelH, 0.016]} />
        </mesh>
      </group>
    </group>
  );
}
