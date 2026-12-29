import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { loadTaitonGLTF } from './gltfLoaderConfig';
import type { TaitonMaterialSet } from './materials';
import { isNativeAndroid } from '../native/capacitorBridge';

interface TaitonFinaleProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  particleCount: number;
  isDraggingDoorRef: React.MutableRefObject<boolean>;
  basePosition?: [number, number, number];
  revealRange?: [number, number];
  convergeRange?: [number, number];
  uiMinProgress?: number;
  visibilityRange?: [number, number];
}

const FINALE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uConverge;
  attribute vec3 aScatter;
  varying float vLum;

  void main() {
    vec3 mixed = mix(aScatter, position, uConverge);
    mixed.x += sin(uTime * 0.9 + position.y * 2.0) * (1.0 - uConverge) * 0.35;
    mixed.y += cos(uTime * 0.7 + position.x * 2.0) * (1.0 - uConverge) * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(mixed, 1.0);
    gl_PointSize = (1.25 + uConverge * 0.65) * (42.0 / max(-mvPos.z, 2.0));
    gl_Position = projectionMatrix * mvPos;
    vLum = 0.22 + uConverge * 0.5;
  }
`;

const FINALE_FRAG = /* glsl */ `
  varying float vLum;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float alpha = smoothstep(0.5, 0.08, d) * vLum;
    vec3 col = mix(vec3(0.529, 0.808, 0.922), vec3(0.078, 0.212, 0.490), 0.55);
    gl_FragColor = vec4(col, alpha * 0.55);
  }
`;

const PORTAL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PORTAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPower;
  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - vec2(0.5, 0.48)) * vec2(1.0, 1.35);
    float dist = length(centered);
    float pulse = 1.0 + sin(uTime * 2.4) * 0.04;
    float core = smoothstep(0.95, 0.0, dist) * pulse;
    float halo = smoothstep(1.25, 0.15, dist);

    vec3 champagne = vec3(0.88, 0.73, 0.48);
    vec3 warmWhite = vec3(1.0, 0.97, 0.91);
    vec3 pureWhite = vec3(1.0, 1.0, 1.0);

    vec3 col = mix(champagne, warmWhite, clamp(core * 1.15, 0.0, 1.0));
    col = mix(col, pureWhite, clamp(pow(core, 1.6) * (0.55 + uPower * 0.95), 0.0, 1.0));

    float intensity = (0.35 * halo + 1.45 * pow(core, 1.3)) * uPower;
    gl_FragColor = vec4(col * (1.0 + uPower * 1.8), clamp(intensity, 0.0, 1.0));
  }
`;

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

  // Soft floor contact shadow radial texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);

  const teak = createWoodMaps('#C97124', '#7C3E0E', '#E39549', 1.15);
  const ashTaupe = createWoodMaps('#B4A79B', '#8E8074', '#CBBFB4', 0.55);
  const beigeGrain = createWoodMaps('#CFC7BD', '#B2A89C', '#DFD8CF', 0.35);

  return { teak, ashTaupe, beigeGrain, shadowTex };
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
    position: [-2.96, 0, -0.24],
    baseYaw: 0.14,
    width: 1.02,
    height: 2.46,
    slabDepth: 0.052,
    frameDepth: 0.09,
    frameWidth: 0.048,
  },
  {
    id: 'satin-white',
    label: 'Satin White Inlay',
    position: [-1.48, 0, -0.06],
    baseYaw: 0.07,
    width: 1.04,
    height: 2.6,
    slabDepth: 0.054,
    frameDepth: 0.092,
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
    frameDepth: 0.096,
    frameWidth: 0.054,
  },
  {
    id: 'beige-cross',
    label: 'Beige Line Partition',
    position: [1.48, 0, -0.06],
    baseYaw: -0.07,
    width: 1.04,
    height: 2.6,
    slabDepth: 0.054,
    frameDepth: 0.092,
    frameWidth: 0.05,
  },
  {
    id: 'matte-black',
    label: 'Obsidian Vision',
    position: [2.96, 0, -0.24],
    baseYaw: -0.14,
    width: 1.02,
    height: 2.46,
    slabDepth: 0.052,
    frameDepth: 0.09,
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
  targetYawRef: React.MutableRefObject<number>;
  targetPitchRef: React.MutableRefObject<number>;
  baseYaw: number;
  isDraggingAnyRef: React.MutableRefObject<boolean>;
  onStartDrag: (index: number, clientX: number, clientY: number, pointerId: number) => void;
  onDoubleClickDoor: (index: number) => void;
  onResetSingleDoor: (index: number) => void;
  isDirty: boolean;
  showUiCues: boolean;
  children: React.ReactNode;
  shadowTex: THREE.Texture;
}

function InteractiveDoorStation({
  spec,
  index,
  targetYawRef,
  targetPitchRef,
  baseYaw,
  isDraggingAnyRef,
  onStartDrag,
  onDoubleClickDoor,
  onResetSingleDoor,
  isDirty,
  showUiCues,
  children,
  shadowTex,
}: InteractiveDoorStationProps) {
  const pivotRef = useRef<THREE.Group>(null);
  const currentYaw = useRef(baseYaw);
  const currentPitch = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    currentYaw.current = THREE.MathUtils.damp(currentYaw.current, targetYawRef.current, 7.5, dt);
    currentPitch.current = THREE.MathUtils.damp(currentPitch.current, targetPitchRef.current, 7.5, dt);

    if (pivotRef.current) {
      pivotRef.current.rotation.order = 'YXZ';
      pivotRef.current.rotation.y = currentYaw.current;
      pivotRef.current.rotation.x = currentPitch.current;
    }
  });

  // Ground door bottom frame flush on top of 0.08m architectural exhibition plinth
  const pivotY = spec.height / 2 + 0.08;

  return (
    <group position={spec.position}>
      {/* Soft grounded floor contact shadow on top of plinth directly beneath each standing door */}
      <mesh position={[0, 0.084, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[spec.width + 0.65, 0.92]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.85} />
      </mesh>

      <group
        ref={pivotRef}
        position={[0, pivotY, 0]}
        rotation={[0, baseYaw, 0]}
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
        <Html position={[0, -0.06, 0.35]} center style={{ pointerEvents: 'auto' }}>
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

/**
 * Animates a single door leaf swinging open/closed cleanly around its vertical right-side hinge/pivot axis
 * while leaving its outer ArchitecturalDoorFrame fixed in place.
 */
function HingedLeafGroup({
  hingeX,
  isOpen,
  openAngle = -1.35,
  children,
}: {
  hingeX: number;
  isOpen: boolean;
  openAngle?: number;
  children: React.ReactNode;
}) {
  const leafRef = useRef<THREE.Group>(null);
  const currentAngle = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const target = isOpen ? openAngle : 0;
    currentAngle.current = THREE.MathUtils.damp(currentAngle.current, target, 6.2, dt);
    if (leafRef.current) {
      leafRef.current.rotation.y = currentAngle.current;
    }
  });

  return (
    <group ref={leafRef} position={[hingeX, 0, 0]}>
      <group position={[-hingeX, 0, 0]}>{children}</group>
    </group>
  );
}

const DOOR_OPEN_START_DIST = 3.4;
const DOOR_OPEN_FULL_DIST = 1.2;

/**
 * Architectural 5-Door Gallery (Trillions Doors):
 * - Grounded on a continuous architectural exhibition plinth (min.y = 0).
 * - All 5 doors support independent 360-degree vertical-axis rotation without floor clipping.
 * - Clicking any of the 5 doors operates its hinged/pivot door leaf smoothly open or closed.
 */
export function TaitonFinale({
  materials,
  scrollProgressRef,
  particleCount,
  isDraggingDoorRef,
  basePosition = [0, 0, -54.1],
  revealRange = [0.84, 0.89],
  convergeRange = [0.87, 0.93],
  uiMinProgress = 0.88,
  visibilityRange = [0.76, 1.0],
}: TaitonFinaleProps) {
  // Prewarm lightweight GLB progress signal so AssetProgressBridge completes cleanly
  loadTaitonGLTF('/models/taiton-emblem.glb');

  const finaleRootRef = useRef<THREE.Group>(null);
  const collectionRef = useRef<THREE.Group>(null);
  const centerHingeRef = useRef<THREE.Group>(null);
  const portalLightRef = useRef<THREE.PointLight>(null);
  const thresholdGroupRef = useRef<THREE.Group>(null);
  const currentOpenAngle = useRef(0);
  const isAndroidShowroom = useMemo(() => isNativeAndroid(), []);

  const [sceneUiActive, setSceneUiActive] = useState(false);
  const [dirtyMask, setDirtyMask] = useState<boolean[]>([false, false, false, false, false]);
  const [doorOpenMask, setDoorOpenMask] = useState<boolean[]>([false, false, false, false, false]);

  const targetYawRefs = [
    useRef(DOORS[0].baseYaw),
    useRef(DOORS[1].baseYaw),
    useRef(DOORS[2].baseYaw),
    useRef(DOORS[3].baseYaw),
    useRef(DOORS[4].baseYaw),
  ];

  const targetPitchRefs = [
    useRef(0),
    useRef(0),
    useRef(0),
    useRef(0),
    useRef(0),
  ];

  const activeDragRef = useRef<{
    doorIdx: number;
    downX: number;
    downY: number;
    lastX: number;
    lastY: number;
    movedDist: number;
    pointerId: number;
  } | null>(null);

  const syncDirtyMask = useCallback(() => {
    setDirtyMask(
      DOORS.map(
        (d, i) =>
          Math.abs(targetYawRefs[i].current - d.baseYaw) > 0.02 ||
          Math.abs(targetPitchRefs[i].current) > 0.02
      )
    );
  }, []);

  const resetDoor = useCallback(
    (index: number) => {
      targetYawRefs[index].current = DOORS[index].baseYaw;
      targetPitchRefs[index].current = 0;
      syncDirtyMask();
    },
    [syncDirtyMask]
  );

  const resetAllDoors = useCallback(() => {
    DOORS.forEach((d, i) => {
      targetYawRefs[i].current = d.baseYaw;
      targetPitchRefs[i].current = 0;
    });
    setDirtyMask([false, false, false, false, false]);
  }, []);

  const startDrag = useCallback(
    (doorIdx: number, clientX: number, clientY: number, pointerId: number) => {
      activeDragRef.current = {
        doorIdx,
        downX: clientX,
        downY: clientY,
        lastX: clientX,
        lastY: clientY,
        movedDist: 0,
        pointerId,
      };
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
      drag.movedDist = Math.hypot(e.clientX - drag.downX, e.clientY - drag.downY);

      // Simultaneous 360° sideways (Y-axis) and clamped up-and-down (X-axis) inspection
      targetYawRefs[drag.doorIdx].current += dx * 0.009;
      targetPitchRefs[drag.doorIdx].current = THREE.MathUtils.clamp(
        targetPitchRefs[drag.doorIdx].current + dy * 0.007,
        -1.08,
        1.08
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      const wasClick = drag.movedDist < 6;
      const clickedIdx = drag.doorIdx;
      activeDragRef.current = null;
      isDraggingDoorRef.current = false;
      document.body.style.cursor = 'auto';
      document.body.style.userSelect = '';

      if (wasClick) {
        setDoorOpenMask((prev) => {
          const next = [...prev];
          next[clickedIdx] = !next[clickedIdx];
          return next;
        });
      } else {
        syncDirtyMask();
      }
    };

    const handleSpinEvent = (e: Event) => {
      const custom = e as CustomEvent<{ sceneIndex: number; action?: 'spin' | 'reset' }>;
      if (custom.detail?.sceneIndex !== 12) return;
      if (custom.detail.action === 'reset') {
        resetAllDoors();
      } else {
        DOORS.forEach((_, i) => {
          targetYawRefs[i].current += Math.PI * 2;
        });
      }
    };

    const preventTouchScrollWhileDragging = (e: TouchEvent) => {
      if (activeDragRef.current) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('taiton:rotate360', handleSpinEvent);
    window.addEventListener('touchmove', preventTouchScrollWhileDragging, { passive: false });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('taiton:rotate360', handleSpinEvent);
      window.removeEventListener('touchmove', preventTouchScrollWhileDragging);
      isDraggingDoorRef.current = false;
      document.body.style.cursor = 'auto';
      document.body.style.userSelect = '';
    };
  }, [isDraggingDoorRef, resetAllDoors, syncDirtyMask]);

  const portalUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPower: { value: 0 },
    }),
    []
  );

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
      color: new THREE.Color('#303640'),
      emissive: new THREE.Color('#0E1218'),
      emissiveIntensity: 0.16,
      metalness: 0.42,
      roughness: 0.28,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.95,
    });

    const hardwareBlackMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#232932'),
      metalness: 0.78,
      roughness: 0.22,
      envMapIntensity: 1.95,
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

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uConverge: { value: 0 },
    }),
    []
  );

  const { geometry: particleGeo, shaderMat: particleMat } = useMemo(() => {
    const count = Math.max(400, Math.floor(particleCount * 1.1));
    const targetPos = new Float32Array(count * 3);
    const scatterPos = new Float32Array(count * 3);

    let seed = 2026;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const radius = 3.6 + rand() * 2.1;
      targetPos[i * 3] = Math.cos(angle) * radius * 1.15;
      targetPos[i * 3 + 1] = 1.45 + Math.sin(angle) * radius * 0.52;
      targetPos[i * 3 + 2] = -1.6 + (rand() - 0.5) * 0.8;

      scatterPos[i * 3] = (rand() - 0.5) * 16.0;
      scatterPos[i * 3 + 1] = 1.5 + (rand() - 0.5) * 8.5;
      scatterPos[i * 3 + 2] = -2.0 - rand() * 5.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(targetPos, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatterPos, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FINALE_VERT,
      fragmentShader: FINALE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, shaderMat: mat };
  }, [particleCount, uniforms]);

  useEffect(() => {
    return () => {
      assets.tex.teak.colorTex.dispose();
      assets.tex.teak.bumpTex.dispose();
      assets.tex.ashTaupe.colorTex.dispose();
      assets.tex.ashTaupe.bumpTex.dispose();
      assets.tex.beigeGrain.colorTex.dispose();
      assets.tex.beigeGrain.bumpTex.dispose();
      assets.tex.shadowTex.dispose();
      Object.values(assets.mats).forEach((m) => m.dispose());
      assets.door1SlabGeo.dispose();
      assets.door5SlabGeo.dispose();
    };
  }, [assets]);

  const portalMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: portalUniforms,
        vertexShader: PORTAL_VERT,
        fragmentShader: PORTAL_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [portalUniforms]
  );

  useEffect(() => {
    return () => {
      particleGeo.dispose();
      particleMat.dispose();
      portalMat.dispose();
    };
  }, [particleGeo, particleMat, portalMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollProgressRef.current;
    const converge = THREE.MathUtils.smoothstep(p, convergeRange[0], convergeRange[1]);
    const enterReveal = THREE.MathUtils.smoothstep(p, revealRange[0], revealRange[1]);
    const exitFade =
      visibilityRange[1] < 0.99
        ? 1 - THREE.MathUtils.smoothstep(p, visibilityRange[1] - 0.04, visibilityRange[1])
        : 1;
    const reveal = enterReveal * exitFade;

    const centerDoorWorldZ = basePosition[2] + DOORS[2].position[2];
    const signedDist = state.camera.position.z - centerDoorWorldZ;
    const showCues =
      p >= uiMinProgress && p <= visibilityRange[1] - 0.005 && signedDist > DOOR_OPEN_START_DIST + 0.3;
    if (showCues !== sceneUiActive) {
      setSceneUiActive(showCues);
    }

    const doorOpenT = doorOpenMask[2]
      ? 1
      : 1 - THREE.MathUtils.smoothstep(signedDist, DOOR_OPEN_FULL_DIST, DOOR_OPEN_START_DIST);
    const targetOpenAngle = -1.52 * doorOpenT;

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
      finaleRootRef.current.visible = p >= visibilityRange[0] && p <= visibilityRange[1] && reveal > 0.01;
    }

    if (thresholdGroupRef.current) {
      thresholdGroupRef.current.visible = doorOpenT > 0.005 || currentOpenAngle.current < -0.01;
    }

    if (collectionRef.current) {
      const targetScale = Math.max(0.001, reveal);
      const curScale = THREE.MathUtils.damp(collectionRef.current.scale.x, targetScale, 7, dt);
      collectionRef.current.scale.setScalar(curScale);
    }

    // Subtle interior corridor illumination only (zero bright flash in front of the door)
    const interiorDepthT = 1 - THREE.MathUtils.smoothstep(signedDist, -0.6, 1.8);
    if (portalLightRef.current) {
      const lightPower = doorOpenT * 14 + interiorDepthT * 18;
      portalLightRef.current.intensity = THREE.MathUtils.damp(
        portalLightRef.current.intensity,
        lightPower,
        6.0,
        dt
      );
    }

    portalUniforms.uTime.value = state.clock.elapsedTime;
    portalUniforms.uPower.value = THREE.MathUtils.damp(
      portalUniforms.uPower.value,
      doorOpenT * 0.25 + interiorDepthT * 0.55,
      6.0,
      dt
    );

    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uConverge.value = THREE.MathUtils.damp(uniforms.uConverge.value, converge, 4.5, dt);
  });

  const anyDirty = dirtyMask.some(Boolean);
  const m = assets.mats;
  const centerDoor = DOORS[2];
  const centerPivotY = centerDoor.height / 2 + 0.08;
  const centerHingeX = centerDoor.width / 2 - centerDoor.frameWidth + 0.004;
  const hingeXFor = (d: DoorSpec) => d.width / 2 - d.frameWidth + 0.004;

  return (
    <group ref={finaleRootRef} position={basePosition}>
      {/* Grounded Architectural Threshold beneath all 5 Trillions Doors */}
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow material={materials.architecturalStone}>
        <boxGeometry args={[isAndroidShowroom ? 8.1 : 8.4, 0.08, isAndroidShowroom ? 1.65 : 2.3]} />
      </mesh>
      <mesh position={[0, 0.084, 0]} material={materials.anodizedAluminium} receiveShadow>
        <boxGeometry args={[7.9, 0.008, isAndroidShowroom ? 1.38 : 1.9]} />
      </mesh>

      {/* Balanced front + rear architectural showroom lighting so front, back, sides, and wood grain read crisply */}
      <pointLight position={[0, 3.8, 4.4]} color="#FFF3E0" intensity={34} distance={15} decay={2} />
      <pointLight position={[-4.5, 2.2, 3.2]} color="#D6E6F5" intensity={18} distance={13} decay={2} />
      <pointLight position={[4.5, 2.2, 3.2]} color="#FFE5BE" intensity={18} distance={13} decay={2} />
      <pointLight position={[0, 2.6, -4.0]} color="#DCE9F6" intensity={24} distance={14} decay={2} />

      <group ref={collectionRef}>
        {/* =================================================================
            DOOR 1 (FAR LEFT): Ash-Taupe Timber + Through Square Glass + White Louvers
           ================================================================= */}
        <InteractiveDoorStation
          spec={DOORS[0]}
          index={0}
          targetYawRef={targetYawRefs[0]}
          targetPitchRef={targetPitchRefs[0]}
          baseYaw={DOORS[0].baseYaw}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[0]}
          showUiCues={sceneUiActive}
          shadowTex={assets.tex.shadowTex}
        >
          <ArchitecturalDoorFrame
            w={DOORS[0].width}
            h={DOORS[0].height}
            frameDepth={DOORS[0].frameDepth}
            frameWidth={DOORS[0].frameWidth}
            mat={m.ashTaupeMat}
            hingeMat={m.hingeSteelMat}
          />
          <HingedLeafGroup hingeX={hingeXFor(DOORS[0])} isOpen={doorOpenMask[0]}>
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
          </HingedLeafGroup>
        </InteractiveDoorStation>

        {/* =================================================================
            DOOR 2 (INNER LEFT): Satin Pure White with Double Vertical Black Inlays
           ================================================================= */}
        <InteractiveDoorStation
          spec={DOORS[1]}
          index={1}
          targetYawRef={targetYawRefs[1]}
          targetPitchRef={targetPitchRefs[1]}
          baseYaw={DOORS[1].baseYaw}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[1]}
          showUiCues={sceneUiActive}
          shadowTex={assets.tex.shadowTex}
        >
          <ArchitecturalDoorFrame
            w={DOORS[1].width}
            h={DOORS[1].height}
            frameDepth={DOORS[1].frameDepth}
            frameWidth={DOORS[1].frameWidth}
            mat={m.whiteSatinMat}
            hingeMat={m.hingeSteelMat}
          />
          <HingedLeafGroup hingeX={hingeXFor(DOORS[1])} isOpen={doorOpenMask[1]}>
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
          </HingedLeafGroup>
        </InteractiveDoorStation>

        {/* =================================================================
            DOOR 3 (CENTER HERO): Individual 360° drag rotation + click/approach hinge opening
           ================================================================= */}
        <group>
          {/* Deep dark architectural corridor behind Door 2 (2.8m deep) revealed only when Door 2 opens */}
          <group position={[centerDoor.position[0], centerPivotY, centerDoor.position[2]]}>
            <group ref={thresholdGroupRef} visible={false}>
              <pointLight
                ref={portalLightRef}
                position={[0, 0.35, -1.25]}
                color="#FFEAD0"
                intensity={0}
                distance={9}
                decay={2}
              />
              {/* Matte dark corridor side, top, and floor walls enclosing the interior space */}
              <mesh position={[-0.495, 0, -1.42]} material={m.hardwareBlackMat}>
                <boxGeometry args={[0.02, centerDoor.height - 0.06, 2.75]} />
              </mesh>
              <mesh position={[0.495, 0, -1.42]} material={m.hardwareBlackMat}>
                <boxGeometry args={[0.02, centerDoor.height - 0.06, 2.75]} />
              </mesh>
              <mesh position={[0, centerDoor.height / 2 - 0.04, -1.42]} material={m.hardwareBlackMat}>
                <boxGeometry args={[0.99, 0.02, 2.75]} />
              </mesh>
              <mesh position={[0, -(centerDoor.height / 2 - 0.02), -1.42]} material={m.hardwareBlackMat}>
                <boxGeometry args={[0.99, 0.02, 2.75]} />
              </mesh>
              {/* Subtle warm interior backdrop at far end (-2.75m), never flashing in front of door */}
              <mesh position={[0, 0, -2.75]} material={portalMat}>
                <planeGeometry args={[0.98, centerDoor.height - 0.08]} />
              </mesh>
            </group>
          </group>

          <InteractiveDoorStation
            spec={DOORS[2]}
            index={2}
            targetYawRef={targetYawRefs[2]}
            targetPitchRef={targetPitchRefs[2]}
            baseYaw={DOORS[2].baseYaw}
            isDraggingAnyRef={isDraggingDoorRef}
            onStartDrag={startDrag}
            onDoubleClickDoor={resetDoor}
            onResetSingleDoor={resetDoor}
            isDirty={dirtyMask[2]}
            showUiCues={sceneUiActive}
            shadowTex={assets.tex.shadowTex}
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
          targetYawRef={targetYawRefs[3]}
          targetPitchRef={targetPitchRefs[3]}
          baseYaw={DOORS[3].baseYaw}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[3]}
          showUiCues={sceneUiActive}
          shadowTex={assets.tex.shadowTex}
        >
          <ArchitecturalDoorFrame
            w={DOORS[3].width}
            h={DOORS[3].height}
            frameDepth={DOORS[3].frameDepth}
            frameWidth={DOORS[3].frameWidth}
            mat={m.beigeTrimMat}
            hingeMat={m.hingeSteelMat}
          />
          <HingedLeafGroup hingeX={hingeXFor(DOORS[3])} isOpen={doorOpenMask[3]}>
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
          </HingedLeafGroup>
        </InteractiveDoorStation>

        {/* =================================================================
            DOOR 5 (FAR RIGHT): Matte Charcoal-Black with Through Vertical Glass Slot
           ================================================================= */}
        <InteractiveDoorStation
          spec={DOORS[4]}
          index={4}
          targetYawRef={targetYawRefs[4]}
          targetPitchRef={targetPitchRefs[4]}
          baseYaw={DOORS[4].baseYaw}
          isDraggingAnyRef={isDraggingDoorRef}
          onStartDrag={startDrag}
          onDoubleClickDoor={resetDoor}
          onResetSingleDoor={resetDoor}
          isDirty={dirtyMask[4]}
          showUiCues={sceneUiActive}
          shadowTex={assets.tex.shadowTex}
        >
          <ArchitecturalDoorFrame
            w={DOORS[4].width}
            h={DOORS[4].height}
            frameDepth={DOORS[4].frameDepth}
            frameWidth={DOORS[4].frameWidth}
            mat={m.blackMatteMat}
            hingeMat={m.hingeSteelMat}
          />
          <HingedLeafGroup hingeX={hingeXFor(DOORS[4])} isOpen={doorOpenMask[4]}>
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
          </HingedLeafGroup>
        </InteractiveDoorStation>
      </group>

      {sceneUiActive && (
        <Html position={[0, -0.44, 0.4]} center style={{ pointerEvents: 'auto' }}>
          <div className="flex w-max max-w-[90vw] flex-wrap items-center justify-center gap-2 rounded-sm border border-[#D5E8F5] bg-[#FFFFFF]/[0.92] px-3 py-1.5 text-center shadow-[0_8px_22px_-8px_rgba(20,54,125,0.16)] backdrop-blur-md sm:max-w-none sm:whitespace-nowrap sm:gap-3 sm:px-3.5">
            <span className="font-mono text-[8.5px] leading-snug tracking-[0.14em] text-[#172B3A] sm:text-[9px] sm:tracking-[0.22em]">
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

      <points geometry={particleGeo} material={particleMat} />
    </group>
  );
}
