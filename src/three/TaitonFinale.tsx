import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { loadTaitonGLTF } from './gltfLoaderConfig';
import { FINALE_DOORWAY_Z, FINALE_ROOT_Z } from '../data/scenes';
import type { TaitonMaterialSet } from './materials';

interface TaitonFinaleProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  particleCount: number;
  isDraggingDoorRef: React.MutableRefObject<boolean>;
}

/**
 * Generates high-resolution organic vertical timber grain textures (albedo + bump + roughness)
 * and subtle architectural contact shadow disc texture for photorealistic PBR doors.
 */
function createShowcaseTextures() {
  const createWoodMaps = (
    baseHex: string,
    grainDarkHex: string,
    grainLightHex: string,
    contrastStrength: number
  ) => {
    const w = 512;
    const h = 1024;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = w;
    colorCanvas.height = h;
    const cCtx = colorCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    const bCtx = bumpCanvas.getContext('2d')!;

    cCtx.fillStyle = baseHex;
    cCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, w, h);

    // Deterministic organic grain fibers & plank cathedral curves
    let seed = 4729;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 220; i++) {
      const xBase = rand() * w;
      const width = 0.6 + rand() * 3.2;
      const alpha = (0.06 + rand() * 0.18) * contrastStrength;
      const isDark = rand() > 0.35;

      cCtx.strokeStyle = isDark ? grainDarkHex : grainLightHex;
      cCtx.globalAlpha = alpha;
      cCtx.lineWidth = width;

      bCtx.strokeStyle = isDark ? '#585858' : '#a8a8a8';
      bCtx.globalAlpha = alpha * 0.85;
      bCtx.lineWidth = width;

      cCtx.beginPath();
      bCtx.beginPath();
      const waveFreq = 0.004 + rand() * 0.008;
      const waveAmp = 2 + rand() * 14;
      const phase = rand() * Math.PI * 2;
      for (let y = 0; y <= h; y += 24) {
        const xOff = Math.sin(y * waveFreq + phase) * waveAmp;
        if (y === 0) {
          cCtx.moveTo(xBase + xOff, y);
          bCtx.moveTo(xBase + xOff, y);
        } else {
          cCtx.lineTo(xBase + xOff, y);
          bCtx.lineTo(xBase + xOff, y);
        }
      }
      cCtx.stroke();
      bCtx.stroke();
    }

    // Fine vertical wood pores
    cCtx.globalAlpha = 0.1 * contrastStrength;
    for (let i = 0; i < 380; i++) {
      const px = rand() * w;
      const py = rand() * h;
      const plen = 14 + rand() * 48;
      cCtx.fillStyle = grainDarkHex;
      cCtx.fillRect(px, py, 1, plen);
    }

    const colorTex = new THREE.CanvasTexture(colorCanvas);
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = 8;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.anisotropy = 8;

    return { colorTex, bumpTex };
  };

  const teak = createWoodMaps('#C97124', '#7C3E0E', '#E39549', 1.15);
  const ashTaupe = createWoodMaps('#B4A79B', '#8E8074', '#CBBFB4', 0.55);
  const beigeGrain = createWoodMaps('#CFC7BD', '#B2A89C', '#DFD8CF', 0.35);

  return { teak, ashTaupe, beigeGrain };
}

/**
 * Full 3D two-sided architectural lever lockset mounted symmetrically on BOTH front (+Z) and back (-Z).
 */
function DoubleSidedLeverLockset({
  x,
  y,
  slabDepth,
  mat,
}: {
  x: number;
  y: number;
  slabDepth: number;
  mat: THREE.Material;
}) {
  const sides = [1, -1] as const;
  return (
    <group position={[x, y, 0]}>
      {/* Internal spindle connecting front & back handles cleanly through slab */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat}>
        <cylinderGeometry args={[0.008, 0.008, slabDepth + 0.05, 10]} />
      </mesh>
      {sides.map((dir) => (
        <group key={dir} position={[0, 0, dir * (slabDepth / 2 + 0.004)]}>
          {/* Circular handle rose */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mat} castShadow>
            <cylinderGeometry args={[0.025, 0.025, 0.01, 18]} />
          </mesh>
          {/* Neck stem */}
          <mesh position={[0, 0, dir * 0.014]} rotation={[Math.PI / 2, 0, 0]} material={mat} castShadow>
            <cylinderGeometry args={[0.009, 0.009, 0.024, 12]} />
          </mesh>
          {/* Sleek horizontal ergonomic lever grip */}
          <mesh position={[0.044, 0, dir * 0.028]} material={mat} castShadow>
            <boxGeometry args={[0.105, 0.016, 0.014]} />
          </mesh>
          {/* Keyhole cylinder rosette below handle */}
          <mesh position={[0, -0.056, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat} castShadow>
            <cylinderGeometry args={[0.019, 0.019, 0.009, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Architectural perimeter doorframe with front/back architrave molding, side jambs, and edge hinge barrels.
 */
function ArchitecturalDoorFrame({
  w,
  h,
  frameDepth,
  frameWidth,
  mat,
  hingeMat,
  hingeSide = 'right',
}: {
  w: number;
  h: number;
  frameDepth: number;
  frameWidth: number;
  mat: THREE.Material;
  hingeMat: THREE.Material;
  hingeSide?: 'left' | 'right';
}) {
  const hx = hingeSide === 'right' ? w / 2 - frameWidth + 0.004 : -(w / 2 - frameWidth + 0.004);
  return (
    <group>
      {/* Top header jamb + subtle front/rear architrave overlap */}
      <mesh position={[0, h / 2 - frameWidth / 2, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[w, frameWidth, frameDepth]} />
      </mesh>
      {/* Left jamb */}
      <mesh position={[-(w / 2 - frameWidth / 2), 0, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[frameWidth, h, frameDepth]} />
      </mesh>
      {/* Right jamb */}
      <mesh position={[w / 2 - frameWidth / 2, 0, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[frameWidth, h, frameDepth]} />
      </mesh>
      {/* Three concealed-barrel architectural steel hinges visible on side edge */}
      {[-h * 0.34, 0, h * 0.34].map((hy) => (
        <mesh key={hy} position={[hx, hy, 0]} material={hingeMat} castShadow>
          <cylinderGeometry args={[0.01, 0.01, 0.085, 12]} />
        </mesh>
      ))}
    </group>
  );
}

interface DoorSpec {
  id: string;
  label: string;
  position: [number, number, number];
  baseYaw: number;
  width: number;
  height: number;
  slabDepth: number;
  frameDepth: number;
  frameWidth: number;
}

const DOORS: DoorSpec[] = [
  {
    id: 'ash-louver',
    label: 'Ash Louver Glass',
    position: [-2.96, 0, 0.16],
    baseYaw: 0,
    width: 1.02,
    height: 2.46,
    slabDepth: 0.052,
    frameDepth: 0.24,
    frameWidth: 0.048,
  },
  {
    id: 'satin-white',
    label: 'Satin White Inlay',
    position: [-1.48, 0, 0.16],
    baseYaw: 0,
    width: 1.04,
    height: 2.6,
    slabDepth: 0.054,
    frameDepth: 0.24,
    frameWidth: 0.05,
  },
  {
    id: 'teak-timber',
    label: 'Honey Teak Wood',
    position: [0, 0, 0.16],
    baseYaw: 0,
    width: 1.08,
    height: 2.74,
    slabDepth: 0.056,
    frameDepth: 0.24,
    frameWidth: 0.054,
  },
  {
    id: 'beige-cross',
    label: 'Beige Line Partition',
    position: [1.48, 0, 0.16],
    baseYaw: 0,
    width: 1.04,
    height: 2.6,
    slabDepth: 0.054,
    frameDepth: 0.24,
    frameWidth: 0.05,
  },
  {
    id: 'matte-black',
    label: 'Obsidian Vision',
    position: [2.96, 0, 0.16],
    baseYaw: 0,
    width: 1.02,
    height: 2.46,
    slabDepth: 0.052,
    frameDepth: 0.24,
    frameWidth: 0.048,
  },
];

/**
 * Generates an extruded full-thickness door leaf slab with true through-cut holes
 * for windows and ventilation louvers so light and sightlines pass through all sides.
 */
function createCutoutDoorSlab(
  slabW: number,
  slabH: number,
  slabDepth: number,
  cutouts: Array<{ cx: number; cy: number; w: number; h: number }>
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = slabW / 2;
  const hh = slabH / 2;
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  for (const c of cutouts) {
    const hole = new THREE.Path();
    const x0 = c.cx - c.w / 2;
    const x1 = c.cx + c.w / 2;
    const y0 = c.cy - c.h / 2;
    const y1 = c.cy + c.h / 2;
    // Clockwise inner cutout
    hole.moveTo(x0, y0);
    hole.lineTo(x0, y1);
    hole.lineTo(x1, y1);
    hole.lineTo(x1, y0);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: slabDepth,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0015,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -slabDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

interface InteractiveDoorStationProps {
  spec: DoorSpec;
  index: number;
  targetQuatRef: React.MutableRefObject<THREE.Quaternion>;
  baseQuat: THREE.Quaternion;
  isDraggingAnyRef: React.MutableRefObject<boolean>;
  onStartDrag: (index: number, clientX: number, clientY: number, pointerId: number) => void;
  onDoubleClickDoor: (index: number) => void;
  onResetSingleDoor: (index: number) => void;
  isDirty: boolean;
  showUiCues: boolean;
  children: React.ReactNode;
  thresholdMat: THREE.Material;
}

function InteractiveDoorStation({
  spec,
  index,
  targetQuatRef,
  baseQuat,
  isDraggingAnyRef,
  onStartDrag,
  onDoubleClickDoor,
  onResetSingleDoor,
  isDirty,
  showUiCues,
  children,
  thresholdMat,
}: InteractiveDoorStationProps) {
  const pivotRef = useRef<THREE.Group>(null);
  const currentQuat = useRef(baseQuat.clone());

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const alpha = 1 - Math.exp(-20 * dt);
    currentQuat.current.slerp(targetQuatRef.current, alpha);

    if (pivotRef.current) {
      pivotRef.current.quaternion.copy(currentQuat.current);
    }
  });

  const pivotY = spec.height / 2 + 0.03;

  return (
    <group position={spec.position}>
      {/* Flush architectural stone threshold sill grounding each installed door frame */}
      <mesh position={[0, 0.015, 0]} material={thresholdMat} receiveShadow>
        <boxGeometry args={[spec.width, 0.03, spec.frameDepth + 0.02]} />
      </mesh>

      <group
        ref={pivotRef}
        position={[0, pivotY, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (!isDraggingAnyRef.current) {
            document.body.style.cursor = 'grab';
          }
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (!isDraggingAnyRef.current) {
            document.body.style.cursor = 'auto';
          }
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStartDrag(index, e.clientX, e.clientY, e.pointerId);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onDoubleClickDoor(index);
        }}
      >
        {/* Invisible zero-draw raycast volume so cutouts/edge angles click cleanly */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[spec.width, spec.height, spec.frameDepth + 0.04]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        {children}
      </group>

      {showUiCues && isDirty && (
        <Html position={[0, -0.14, 0.35]} center style={{ pointerEvents: 'auto' }}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onResetSingleDoor(index);
            }}
            className="cursor-pointer whitespace-nowrap rounded-sm border border-[#D5E8F5] bg-[#FFFFFF]/95 px-2.5 py-1 font-mono text-[9px] font-medium tracking-[0.2em] text-[#14367D] shadow-lg backdrop-blur-md transition-colors hover:border-[#14367D] hover:bg-[#EAF6FF]"
          >
            ↺ RESET
          </button>
        </Html>
      )}
    </group>
  );
}

const CENTER_DOOR_WORLD_Z = FINALE_DOORWAY_Z; // -179.84
const DOOR_OPEN_START_DIST = 3.4;
const DOOR_OPEN_FULL_DIST = 1.2;

/**
 * Scene 07 Architectural 5-Door Residential Gallery:
 * - Five genuine 3D doors installed inside individual architectural wall openings at z = -53.94.
 * - All 5 doors support independent unrestricted 360-degree quaternion rotation via mouse/touch drag & double-click reset.
 * - Center door opens smoothly on its hinge at close range (<= 3.4m) into the sunlit rear living lounge.
 */
export function TaitonFinale({
  scrollProgressRef,
  isDraggingDoorRef,
}: TaitonFinaleProps) {
  // Prewarm lightweight GLB progress signal so AssetProgressBridge completes cleanly
  loadTaitonGLTF('/models/taiton-emblem.glb');

  const { camera } = useThree();
  const finaleRootRef = useRef<THREE.Group>(null);
  const collectionRef = useRef<THREE.Group>(null);
  const centerHingeRef = useRef<THREE.Group>(null);
  const portalLightRef = useRef<THREE.PointLight>(null);
  const currentOpenAngle = useRef(0);

  const [sceneUiActive, setSceneUiActive] = useState(false);
  const [dirtyMask, setDirtyMask] = useState<boolean[]>([false, false, false, false, false]);

  const baseQuats = useMemo(
    () =>
      DOORS.map((d) =>
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.baseYaw)
      ),
    []
  );

  const targetQuatRefs = [
    useRef(baseQuats[0].clone()),
    useRef(baseQuats[1].clone()),
    useRef(baseQuats[2].clone()),
    useRef(baseQuats[3].clone()),
    useRef(baseQuats[4].clone()),
  ];

  const activeDragRef = useRef<{
    doorIdx: number;
    lastX: number;
    lastY: number;
    pointerId: number;
  } | null>(null);

  const camRight = useMemo(() => new THREE.Vector3(), []);
  const camUp = useMemo(() => new THREE.Vector3(), []);
  const dragAxis = useMemo(() => new THREE.Vector3(), []);
  const deltaQuat = useMemo(() => new THREE.Quaternion(), []);

  const syncDirtyMask = useCallback(() => {
    setDirtyMask(
      DOORS.map((_, i) => Math.abs(targetQuatRefs[i].current.dot(baseQuats[i])) < 0.9995)
    );
  }, [baseQuats]);

  const resetDoor = useCallback(
    (index: number) => {
      targetQuatRefs[index].current.copy(baseQuats[index]);
      syncDirtyMask();
    },
    [baseQuats, syncDirtyMask]
  );

  const resetAllDoors = useCallback(() => {
    DOORS.forEach((_, i) => {
      targetQuatRefs[i].current.copy(baseQuats[i]);
    });
    setDirtyMask([false, false, false, false, false]);
  }, [baseQuats]);

  const startDrag = useCallback(
    (doorIdx: number, clientX: number, clientY: number, pointerId: number) => {
      activeDragRef.current = { doorIdx, lastX: clientX, lastY: clientY, pointerId };
      isDraggingDoorRef.current = true;
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';
    },
    [isDraggingDoorRef]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;

      const dist = Math.hypot(dx, dy);
      if (dist < 0.01) return;

      // Camera-aligned trackball rotation: continuous unrestricted 360° on horizontal, vertical & diagonal drags
      camera.updateMatrixWorld();
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      dragAxis
        .set(0, 0, 0)
        .addScaledVector(camUp, dx)
        .addScaledVector(camRight, dy)
        .normalize();

      deltaQuat.setFromAxisAngle(dragAxis, dist * 0.011);
      targetQuatRefs[drag.doorIdx].current.premultiply(deltaQuat).normalize();
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      activeDragRef.current = null;
      isDraggingDoorRef.current = false;
      document.body.style.cursor = 'auto';
      document.body.style.userSelect = '';
      syncDirtyMask();
    };

    const preventTouchScrollWhileDragging = (e: TouchEvent) => {
      if (activeDragRef.current) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('touchmove', preventTouchScrollWhileDragging, { passive: false });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('touchmove', preventTouchScrollWhileDragging);
      isDraggingDoorRef.current = false;
      document.body.style.cursor = 'auto';
      document.body.style.userSelect = '';
    };
  }, [camera, camRight, camUp, dragAxis, deltaQuat, isDraggingDoorRef, syncDirtyMask]);

  const assets = useMemo(() => {
    const tex = createShowcaseTextures();

    const teakMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D57A28'),
      emissive: new THREE.Color('#271202'),
      emissiveIntensity: 0.12,
      map: tex.teak.colorTex,
      bumpMap: tex.teak.bumpTex,
      bumpScale: 0.008,
      metalness: 0.04,
      roughness: 0.44,
      envMapIntensity: 1.25,
    });

    const teakFrameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C16A1E'),
      emissive: new THREE.Color('#211002'),
      emissiveIntensity: 0.1,
      map: tex.teak.colorTex,
      bumpMap: tex.teak.bumpTex,
      bumpScale: 0.006,
      metalness: 0.05,
      roughness: 0.48,
      envMapIntensity: 1.15,
    });

    const whiteSatinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F3F5F7'),
      emissive: new THREE.Color('#1A1E24'),
      emissiveIntensity: 0.1,
      metalness: 0.03,
      roughness: 0.3,
      clearcoat: 0.18,
      clearcoatRoughness: 0.35,
      envMapIntensity: 1.2,
    });

    const beigeSatinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#CFC6BC'),
      emissive: new THREE.Color('#1B1815'),
      emissiveIntensity: 0.09,
      map: tex.beigeGrain.colorTex,
      bumpMap: tex.beigeGrain.bumpTex,
      bumpScale: 0.003,
      metalness: 0.04,
      roughness: 0.38,
      envMapIntensity: 1.15,
    });

    const beigeTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#DED8D0'),
      emissive: new THREE.Color('#1A1714'),
      emissiveIntensity: 0.08,
      metalness: 0.03,
      roughness: 0.36,
      envMapIntensity: 1.15,
    });

    const ashTaupeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#B5A89C'),
      emissive: new THREE.Color('#191512'),
      emissiveIntensity: 0.09,
      map: tex.ashTaupe.colorTex,
      bumpMap: tex.ashTaupe.bumpTex,
      bumpScale: 0.005,
      metalness: 0.04,
      roughness: 0.44,
      envMapIntensity: 1.15,
    });

    const blackMatteMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#22262C'),
      emissive: new THREE.Color('#090B0E'),
      emissiveIntensity: 0.12,
      metalness: 0.25,
      roughness: 0.34,
      clearcoat: 0.22,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.55,
    });

    const hardwareBlackMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14171C'),
      metalness: 0.72,
      roughness: 0.24,
      envMapIntensity: 1.5,
    });

    const hingeSteelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#AEB6BF'),
      metalness: 0.85,
      roughness: 0.24,
      envMapIntensity: 1.8,
    });

    const visionGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#CBE0EB'),
      metalness: 0.04,
      roughness: 0.05,
      transmission: 0.76,
      transparent: true,
      opacity: 0.72,
      ior: 1.52,
      thickness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.96,
      envMapIntensity: 2.3,
      side: THREE.DoubleSide,
    });

    // True cutout extrude geometries for Door 1 (window + louver) and Door 5 (tall glass vision slot)
    const door1SlabGeo = createCutoutDoorSlab(
      DOORS[0].width - DOORS[0].frameWidth * 1.6,
      DOORS[0].height - DOORS[0].frameWidth,
      DOORS[0].slabDepth,
      [
        { cx: 0, cy: 0.56, w: 0.34, h: 0.34 },
        { cx: 0, cy: -0.58, w: 0.36, h: 0.52 },
      ]
    );

    const door5SlabGeo = createCutoutDoorSlab(
      DOORS[4].width - DOORS[4].frameWidth * 1.6,
      DOORS[4].height - DOORS[4].frameWidth,
      DOORS[4].slabDepth,
      [{ cx: 0, cy: 0.04, w: 0.26, h: 1.68 }]
    );

    return {
      tex,
      mats: {
        teakMat,
        teakFrameMat,
        whiteSatinMat,
        beigeSatinMat,
        beigeTrimMat,
        ashTaupeMat,
        blackMatteMat,
        hardwareBlackMat,
        hingeSteelMat,
        visionGlassMat,
      },
      door1SlabGeo,
      door5SlabGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      assets.tex.teak.colorTex.dispose();
      assets.tex.teak.bumpTex.dispose();
      assets.tex.ashTaupe.colorTex.dispose();
      assets.tex.ashTaupe.bumpTex.dispose();
      assets.tex.beigeGrain.colorTex.dispose();
      assets.tex.beigeGrain.bumpTex.dispose();
      Object.values(assets.mats).forEach((m) => m.dispose());
      assets.door1SlabGeo.dispose();
      assets.door5SlabGeo.dispose();
    };
  }, [assets]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollProgressRef.current;
    const reveal = THREE.MathUtils.smoothstep(p, 0.84, 0.89);

    // Distance from camera to center doorway plane (-53.94); positive = in front of door
    const signedDist = state.camera.position.z - CENTER_DOOR_WORLD_Z;
    const showCues = p >= 0.88 && signedDist > DOOR_OPEN_START_DIST + 0.3;
    if (showCues !== sceneUiActive) {
      setSceneUiActive(showCues);
    }

    // Center red/teak door remains closed while camera is far away (> 3.4m),
    // and opens smoothly on its hinge only once camera enters close range (3.4m -> 1.2m)
    const doorOpenT = 1 - THREE.MathUtils.smoothstep(signedDist, DOOR_OPEN_FULL_DIST, DOOR_OPEN_START_DIST);
    const targetOpenAngle = -1.68 * doorOpenT;

    // If user previously rotated Door 2, gently square its frame to face entry once approaching close range
    if (doorOpenT > 0.01 && Math.abs(targetQuatRefs[2].current.dot(baseQuats[2])) < 0.9999) {
      targetQuatRefs[2].current.slerp(baseQuats[2], 1 - Math.exp(-6.5 * dt));
    }

    currentOpenAngle.current = THREE.MathUtils.damp(
      currentOpenAngle.current,
      targetOpenAngle,
      6.5,
      dt
    );

    if (centerHingeRef.current) {
      centerHingeRef.current.rotation.y = currentOpenAngle.current;
    }

    if (finaleRootRef.current) {
      finaleRootRef.current.visible = reveal > 0.01;
    }

    if (collectionRef.current) {
      const targetScale = Math.max(0.001, reveal);
      const curScale = THREE.MathUtils.damp(collectionRef.current.scale.x, targetScale, 7, dt);
      collectionRef.current.scale.setScalar(curScale);
    }

    // Warm threshold daylight fill as Door 3 swings open into the rear living lounge
    const interiorDepthT = 1 - THREE.MathUtils.smoothstep(signedDist, -0.6, 1.8);
    if (portalLightRef.current) {
      const lightPower = doorOpenT * 12 + interiorDepthT * 14;
      portalLightRef.current.intensity = THREE.MathUtils.damp(
        portalLightRef.current.intensity,
        lightPower,
        6.0,
        dt
      );
    }
  });

  const anyDirty = dirtyMask.some(Boolean);
  const m = assets.mats;
  const centerDoor = DOORS[2];
  const centerHingeX = centerDoor.width / 2 - centerDoor.frameWidth + 0.004;

  const houseMats = useMemo(
    () => ({
      plaster: new THREE.MeshStandardMaterial({ color: '#F0ECE4', roughness: 0.78 }),
      stone: new THREE.MeshStandardMaterial({ color: '#D8D0C4', roughness: 0.42, metalness: 0.05 }),
      oak: new THREE.MeshStandardMaterial({ color: '#BC966D', roughness: 0.5 }),
      walnut: new THREE.MeshStandardMaterial({ color: '#583C28', roughness: 0.5 }),
      cedar: new THREE.MeshStandardMaterial({ color: '#8E5B37', roughness: 0.58 }),
      linen: new THREE.MeshStandardMaterial({ color: '#E8E1D6', roughness: 0.9 }),
      rug: new THREE.MeshStandardMaterial({ color: '#CAC1B4', roughness: 0.95 }),
      bronze: new THREE.MeshStandardMaterial({ color: '#24272D', roughness: 0.3, metalness: 0.85 }),
      glow: new THREE.MeshBasicMaterial({ color: '#FFE8C2' }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(houseMats).forEach((hm) => hm.dispose());
    };
  }, [houseMats]);

  return (
    <group ref={finaleRootRef} position={[0, 0, FINALE_ROOT_Z]}>
      {/* Natural daylight from left hallway windows + warm architectural downlights + rear lounge light */}
      <pointLight position={[-4.6, 2.5, 3.6]} color="#EEF6FC" intensity={26} distance={15} decay={1.8} />
      <pointLight position={[0, 3.7, 2.4]} color="#FFF2DC" intensity={24} distance={14} decay={1.8} />
      <pointLight position={[3.8, 3.4, 2.2]} color="#FFEBD0" intensity={18} distance={14} decay={1.8} />
      <pointLight position={[0, 2.9, -4.4]} color="#F5FAFF" intensity={30} distance={16} decay={1.8} />

      {/* =====================================================================
          MODERN RESIDENTIAL DOOR HOUSE ARCHITECTURE (z_local = -9..+9)
         ===================================================================== */}
      {/* Exterior entrance portico columns & travertine porch */}
      <mesh position={[0, 0.04, 1.2]} material={houseMats.stone} receiveShadow>
        <boxGeometry args={[13.2, 0.1, 18.8]} />
      </mesh>
      <mesh position={[0, 0.095, 4.6]} rotation={[-Math.PI / 2, 0, 0]} material={houseMats.oak} receiveShadow>
        <planeGeometry args={[7.4, 5.8]} />
      </mesh>
      {/* Coffered hallway & lounge ceiling + cedar beams + recessed downlights */}
      <mesh position={[0, 4.18, 0.5]} material={houseMats.plaster}>
        <boxGeometry args={[13.2, 0.22, 18.4]} />
      </mesh>
      {[6.6, 3.3, 0.16, -3.1, -6.3].map((cz) => (
        <mesh key={cz} position={[0, 4.02, cz]} material={houseMats.cedar}>
          <boxGeometry args={[12.2, 0.12, 0.22]} />
        </mesh>
      ))}
      {[-2.96, -1.48, 0, 1.48, 2.96].map((dx) => (
        <group key={dx} position={[dx, 4.06, 2.0]}>
          <mesh material={houseMats.bronze}>
            <cylinderGeometry args={[0.11, 0.11, 0.03, 16]} />
          </mesh>
          <mesh position={[0, -0.012, 0]} material={houseMats.glow}>
            <cylinderGeometry args={[0.075, 0.075, 0.015, 16]} />
          </mesh>
        </group>
      ))}
      {/* Left hallway wall with two large daylight windows */}
      <mesh position={[-6.0, 2.05, 8.0]} material={houseMats.plaster}>
        <boxGeometry args={[0.35, 4.1, 2.2]} />
      </mesh>
      <mesh position={[-6.0, 2.05, 0.1]} material={houseMats.plaster}>
        <boxGeometry args={[0.35, 4.1, 2.8]} />
      </mesh>
      <mesh position={[-6.0, 2.05, -7.7]} material={houseMats.plaster}>
        <boxGeometry args={[0.35, 4.1, 2.4]} />
      </mesh>
      {[4.2, -3.9].map((wz) => (
        <group key={wz} position={[-6.0, 2.05, wz]}>
          <mesh position={[0, 1.92, 0]} material={houseMats.bronze}>
            <boxGeometry args={[0.18, 0.28, 5.4]} />
          </mesh>
          <mesh position={[0, -1.85, 0]} material={houseMats.bronze}>
            <boxGeometry args={[0.18, 0.42, 5.4]} />
          </mesh>
          <mesh material={m.visionGlassMat}>
            <boxGeometry args={[0.03, 3.55, 5.3]} />
          </mesh>
        </group>
      ))}
      {/* Right hallway wall + walnut panel + travertine console */}
      <mesh position={[6.0, 2.05, 0.1]} material={houseMats.plaster}>
        <boxGeometry args={[0.35, 4.1, 18.2]} />
      </mesh>
      <mesh position={[5.76, 2.05, 4.9]} material={houseMats.walnut}>
        <boxGeometry args={[0.12, 3.85, 4.8]} />
      </mesh>
      <mesh position={[5.35, 0.45, 4.9]} material={houseMats.stone}>
        <boxGeometry args={[0.62, 0.84, 2.1]} />
      </mesh>
      {/* Front Entrance Archway Portal Framing Entry */}
      <mesh position={[-4.5, 2.05, 9.2]} material={houseMats.plaster}>
        <boxGeometry args={[3.4, 4.1, 0.35]} />
      </mesh>
      <mesh position={[4.5, 2.05, 9.2]} material={houseMats.plaster}>
        <boxGeometry args={[3.4, 4.1, 0.35]} />
      </mesh>
      <mesh position={[0, 3.65, 9.2]} material={houseMats.plaster}>
        <boxGeometry args={[5.8, 0.9, 0.35]} />
      </mesh>

      {/* 5-Door Punched Feature Wall (z_local = +0.16) */}
      {[
        { x: -4.835, w: 2.73 },
        { x: -2.225, w: 0.45 },
        { x: -0.75, w: 0.42 },
        { x: 0.75, w: 0.42 },
        { x: 2.225, w: 0.45 },
        { x: 4.835, w: 2.73 },
      ].map((pier, idx) => (
        <group key={idx} position={[pier.x, 0, 0.16]}>
          <mesh position={[0, 2.05, 0]} material={houseMats.plaster} receiveShadow>
            <boxGeometry args={[pier.w, 4.1, 0.22]} />
          </mesh>
          <mesh position={[0, 0.07, 0]} material={houseMats.stone}>
            <boxGeometry args={[pier.w + 0.01, 0.12, 0.25]} />
          </mesh>
        </group>
      ))}
      {[
        { x: -2.96, w: 1.02, bottomY: 2.49 },
        { x: -1.48, w: 1.04, bottomY: 2.63 },
        { x: 0.0, w: 1.08, bottomY: 2.77 },
        { x: 1.48, w: 1.04, bottomY: 2.63 },
        { x: 2.96, w: 1.02, bottomY: 2.49 },
      ].map((lintel, idx) => {
        const h = 4.1 - lintel.bottomY;
        return (
          <mesh
            key={idx}
            position={[lintel.x, lintel.bottomY + h / 2, 0.16]}
            material={houseMats.plaster}
            receiveShadow
          >
            <boxGeometry args={[lintel.w, h, 0.22]} />
          </mesh>
        );
      })}

      {/* Sunlit Rear Living Lounge & Garden Terrace Window (z_local = -0.5..-8.5) */}
      <mesh position={[0, 0.095, -4.9]} rotation={[-Math.PI / 2, 0, 0]} material={houseMats.rug} receiveShadow>
        <planeGeometry args={[6.8, 4.2]} />
      </mesh>
      <group position={[-3.3, 0.08, -4.5]} rotation={[0, 0.45, 0]}>
        <mesh position={[0, 0.26, 0]} material={houseMats.linen}>
          <boxGeometry args={[0.92, 0.48, 0.88]} />
        </mesh>
        <mesh position={[0, 0.56, -0.34]} material={houseMats.linen}>
          <boxGeometry args={[0.92, 0.52, 0.2]} />
        </mesh>
      </group>
      <mesh position={[3.5, 0.46, -4.7]} rotation={[0, -0.35, 0]} material={houseMats.walnut}>
        <boxGeometry args={[1.95, 0.74, 0.62]} />
      </mesh>
      <group position={[0, 2.05, -8.5]}>
        <mesh position={[-5.1, 0, 0]} material={houseMats.stone}>
          <boxGeometry args={[1.8, 4.1, 0.35]} />
        </mesh>
        <mesh position={[5.1, 0, 0]} material={houseMats.stone}>
          <boxGeometry args={[1.8, 4.1, 0.35]} />
        </mesh>
        <mesh position={[0, 1.9, 0]} material={houseMats.bronze}>
          <boxGeometry args={[8.6, 0.3, 0.2]} />
        </mesh>
        <mesh material={m.visionGlassMat}>
          <boxGeometry args={[8.4, 3.7, 0.03]} />
        </mesh>
      </group>

      <group ref={collectionRef}>
        {/* =================================================================
            DOOR 1 (FAR LEFT): Ash-Taupe Timber + Through Square Glass + White Louvers
           ================================================================= */}
        <InteractiveDoorStation
          spec={DOORS[0]}
          index={0}
          targetQuatRef={targetQuatRefs[0]}
          baseQuat={baseQuats[0]}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[0]}
          showUiCues={sceneUiActive}
          thresholdMat={m.beigeTrimMat}
        >
          <ArchitecturalDoorFrame
            w={DOORS[0].width}
            h={DOORS[0].height}
            frameDepth={DOORS[0].frameDepth}
            frameWidth={DOORS[0].frameWidth}
            mat={m.ashTaupeMat}
            hingeMat={m.hingeSteelMat}
          />
          <mesh
            position={[0, -DOORS[0].frameWidth / 2, 0]}
            geometry={assets.door1SlabGeo}
            material={m.ashTaupeMat}
            castShadow
            receiveShadow
          />
          {/* Through-hole white square window frame (wraps both front & back) */}
          <group position={[0, 0.56 - DOORS[0].frameWidth / 2, 0]}>
            <mesh position={[0, 0.175, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.37, 0.032, DOORS[0].slabDepth + 0.012]} />
            </mesh>
            <mesh position={[0, -0.175, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.37, 0.032, DOORS[0].slabDepth + 0.012]} />
            </mesh>
            <mesh position={[-0.175, 0, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.032, 0.37, DOORS[0].slabDepth + 0.012]} />
            </mesh>
            <mesh position={[0.175, 0, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.032, 0.37, DOORS[0].slabDepth + 0.012]} />
            </mesh>
            <mesh material={m.visionGlassMat}>
              <boxGeometry args={[0.33, 0.33, 0.012]} />
            </mesh>
          </group>
          {/* Through-hole lower white ventilation louver box + 9 angled 3D slats */}
          <group position={[0, -0.58 - DOORS[0].frameWidth / 2, 0]}>
            <mesh position={[0, 0.265, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.38, 0.026, DOORS[0].slabDepth + 0.01]} />
            </mesh>
            <mesh position={[0, -0.265, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.38, 0.026, DOORS[0].slabDepth + 0.01]} />
            </mesh>
            <mesh position={[-0.18, 0, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.026, 0.54, DOORS[0].slabDepth + 0.01]} />
            </mesh>
            <mesh position={[0.18, 0, 0]} material={m.whiteSatinMat}>
              <boxGeometry args={[0.026, 0.54, DOORS[0].slabDepth + 0.01]} />
            </mesh>
            {[-0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2].map((ly) => (
              <mesh key={ly} position={[0, ly, 0]} rotation={[0.42, 0, 0]} material={m.whiteSatinMat} castShadow>
                <boxGeometry args={[0.34, 0.018, DOORS[0].slabDepth * 0.92]} />
              </mesh>
            ))}
          </group>
          <DoubleSidedLeverLockset
            x={-(DOORS[0].width / 2 - DOORS[0].frameWidth - 0.095)}
            y={-0.06}
            slabDepth={DOORS[0].slabDepth}
            mat={m.hardwareBlackMat}
          />
        </InteractiveDoorStation>

        {/* =================================================================
            DOOR 2 (INNER LEFT): Satin Pure White with Double Vertical Black Inlays
           ================================================================= */}
        <InteractiveDoorStation
          spec={DOORS[1]}
          index={1}
          targetQuatRef={targetQuatRefs[1]}
          baseQuat={baseQuats[1]}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[1]}
          showUiCues={sceneUiActive}
          thresholdMat={m.beigeTrimMat}
        >
          <ArchitecturalDoorFrame
            w={DOORS[1].width}
            h={DOORS[1].height}
            frameDepth={DOORS[1].frameDepth}
            frameWidth={DOORS[1].frameWidth}
            mat={m.whiteSatinMat}
            hingeMat={m.hingeSteelMat}
          />
          <mesh
            position={[0, -DOORS[1].frameWidth / 2, 0]}
            material={m.whiteSatinMat}
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={[
                DOORS[1].width - DOORS[1].frameWidth * 1.6,
                DOORS[1].height - DOORS[1].frameWidth,
                DOORS[1].slabDepth,
              ]}
            />
          </mesh>
          {/* Vertical black architectural inlays mirrored on BOTH front and back */}
          {[1, -1].map((side) => (
            <group key={side} position={[-0.31, 0, side * (DOORS[1].slabDepth / 2 + 0.001)]}>
              <mesh position={[0, 0.59, 0]} material={m.hardwareBlackMat}>
                <boxGeometry args={[0.016, 1.24, 0.004]} />
              </mesh>
              <mesh position={[0, -0.68, 0]} material={m.hardwareBlackMat}>
                <boxGeometry args={[0.016, 1.1, 0.004]} />
              </mesh>
            </group>
          ))}
          <DoubleSidedLeverLockset
            x={-0.36}
            y={-0.06}
            slabDepth={DOORS[1].slabDepth}
            mat={m.hardwareBlackMat}
          />
        </InteractiveDoorStation>

        {/* =================================================================
            DOOR 3 (CENTER HERO): Individual drag rotation + close-range realistic right-hinge opening
           ================================================================= */}
        <group>
          {/* Warm threshold accent light illuminating the open rear living lounge */}
          <pointLight
            ref={portalLightRef}
            position={[centerDoor.position[0], 2.2, centerDoor.position[2] - 1.1]}
            color="#FFF2DC"
            intensity={0}
            distance={10}
            decay={2}
          />

          <InteractiveDoorStation
            spec={DOORS[2]}
            index={2}
            targetQuatRef={targetQuatRefs[2]}
            baseQuat={baseQuats[2]}
            isDraggingAnyRef={isDraggingDoorRef}
            onStartDrag={startDrag}
            onDoubleClickDoor={resetDoor}
            onResetSingleDoor={resetDoor}
            isDirty={dirtyMask[2]}
            showUiCues={sceneUiActive}
            thresholdMat={m.beigeTrimMat}
          >
            <ArchitecturalDoorFrame
              w={centerDoor.width}
              h={centerDoor.height}
              frameDepth={centerDoor.frameDepth}
              frameWidth={centerDoor.frameWidth}
              mat={m.teakFrameMat}
              hingeMat={m.hingeSteelMat}
            />

            {/* True right-side hinge pivot: slab + horizontal bars + double-sided lockset swing together */}
            <group ref={centerHingeRef} position={[centerHingeX, 0, 0]}>
              <group position={[-centerHingeX, 0, 0]}>
                <mesh
                  position={[0, -centerDoor.frameWidth / 2, 0]}
                  material={m.teakMat}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry
                    args={[
                      centerDoor.width - centerDoor.frameWidth * 1.65,
                      centerDoor.height - centerDoor.frameWidth,
                      centerDoor.slabDepth,
                    ]}
                  />
                </mesh>
                {/* Three crisp horizontal dark inlay bars on BOTH front and back */}
                {[1, -1].map((side) => (
                  <group key={side} position={[0.145, -0.1, side * (centerDoor.slabDepth / 2 + 0.001)]}>
                    {[0.054, 0, -0.054].map((gy) => (
                      <mesh key={gy} position={[0, gy, 0]} material={m.hardwareBlackMat}>
                        <boxGeometry args={[0.68, 0.016, 0.005]} />
                      </mesh>
                    ))}
                  </group>
                ))}
                <DoubleSidedLeverLockset
                  x={-0.375}
                  y={-0.09}
                  slabDepth={centerDoor.slabDepth}
                  mat={m.hardwareBlackMat}
                />
              </group>
            </group>
          </InteractiveDoorStation>
        </group>

        {/* =================================================================
            DOOR 4 (INNER RIGHT): Warm Beige with Asymmetric Black Cross Grooves
           ================================================================= */}
        <InteractiveDoorStation
          spec={DOORS[3]}
          index={3}
          targetQuatRef={targetQuatRefs[3]}
          baseQuat={baseQuats[3]}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[3]}
          showUiCues={sceneUiActive}
          thresholdMat={m.beigeTrimMat}
        >
          <ArchitecturalDoorFrame
            w={DOORS[3].width}
            h={DOORS[3].height}
            frameDepth={DOORS[3].frameDepth}
            frameWidth={DOORS[3].frameWidth}
            mat={m.beigeTrimMat}
            hingeMat={m.hingeSteelMat}
          />
          <mesh
            position={[0, -DOORS[3].frameWidth / 2, 0]}
            material={m.beigeSatinMat}
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={[
                DOORS[3].width - DOORS[3].frameWidth * 1.6,
                DOORS[3].height - DOORS[3].frameWidth,
                DOORS[3].slabDepth,
              ]}
            />
          </mesh>
          {/* Asymmetric horizontal + vertical cross grooves on BOTH front and back */}
          {[1, -1].map((side) => (
            <group key={side} position={[0, -DOORS[3].frameWidth / 2, side * (DOORS[3].slabDepth / 2 + 0.001)]}>
              <mesh position={[0, -0.34, 0]} material={m.hardwareBlackMat}>
                <boxGeometry args={[DOORS[3].width - DOORS[3].frameWidth * 1.65, 0.014, 0.004]} />
              </mesh>
              <mesh position={[0.26, 0, 0]} material={m.hardwareBlackMat}>
                <boxGeometry args={[0.014, DOORS[3].height - DOORS[3].frameWidth * 1.1, 0.004]} />
              </mesh>
            </group>
          ))}
          <DoubleSidedLeverLockset
            x={-0.36}
            y={-0.06}
            slabDepth={DOORS[3].slabDepth}
            mat={m.hardwareBlackMat}
          />
        </InteractiveDoorStation>

        {/* =================================================================
            DOOR 5 (FAR RIGHT): Matte Charcoal-Black with Through Vertical Glass Slot
           ================================================================= */}
        <InteractiveDoorStation
          spec={DOORS[4]}
          index={4}
          targetQuatRef={targetQuatRefs[4]}
          baseQuat={baseQuats[4]}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[4]}
          showUiCues={sceneUiActive}
          thresholdMat={m.beigeTrimMat}
        >
          <ArchitecturalDoorFrame
            w={DOORS[4].width}
            h={DOORS[4].height}
            frameDepth={DOORS[4].frameDepth}
            frameWidth={DOORS[4].frameWidth}
            mat={m.blackMatteMat}
            hingeMat={m.hingeSteelMat}
          />
          <mesh
            position={[0, -DOORS[4].frameWidth / 2, 0]}
            geometry={assets.door5SlabGeo}
            material={m.blackMatteMat}
            castShadow
            receiveShadow
          />
          {/* Through-cut vertical architectural glass vision slot + slim perimeter bead */}
          <group position={[0, 0.04 - DOORS[4].frameWidth / 2, 0]}>
            <mesh position={[0, 0.85, 0]} material={m.hardwareBlackMat}>
              <boxGeometry args={[0.29, 0.024, DOORS[4].slabDepth + 0.01]} />
            </mesh>
            <mesh position={[0, -0.85, 0]} material={m.hardwareBlackMat}>
              <boxGeometry args={[0.29, 0.024, DOORS[4].slabDepth + 0.01]} />
            </mesh>
            <mesh position={[-0.135, 0, 0]} material={m.hardwareBlackMat}>
              <boxGeometry args={[0.024, 1.72, DOORS[4].slabDepth + 0.01]} />
            </mesh>
            <mesh position={[0.135, 0, 0]} material={m.hardwareBlackMat}>
              <boxGeometry args={[0.024, 1.72, DOORS[4].slabDepth + 0.01]} />
            </mesh>
            <mesh material={m.visionGlassMat}>
              <boxGeometry args={[0.25, 1.66, 0.014]} />
            </mesh>
          </group>
          <DoubleSidedLeverLockset
            x={-(DOORS[4].width / 2 - DOORS[4].frameWidth - 0.095)}
            y={-0.06}
            slabDepth={DOORS[4].slabDepth}
            mat={m.hardwareBlackMat}
          />
        </InteractiveDoorStation>
      </group>

      {sceneUiActive && (
        <Html position={[0, -0.36, 0.4]} center style={{ pointerEvents: 'auto' }}>
          <div className="flex items-center gap-3 whitespace-nowrap rounded-sm border border-[#D5E8F5] bg-[#FFFFFF]/92 px-3.5 py-1.5 shadow-[0_8px_22px_-8px_rgba(20,54,125,0.16)] backdrop-blur-md">
            <span className="font-mono text-[9px] tracking-[0.22em] text-[#172B3A]">
              DRAG ANY DOOR TO ROTATE · DOUBLE-CLICK TO RESET
            </span>
            {anyDirty && (
              <button
                type="button"
                onClick={resetAllDoors}
                className="cursor-pointer rounded-sm border border-[#14367D] bg-[#14367D] px-2 py-0.5 font-mono text-[9px] font-medium tracking-[0.2em] text-[#FFFFFF] transition-colors hover:bg-[#0F2A63]"
              >
                RESET VIEW
              </button>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
