import React, {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AluminiumDoorModel } from './aluminium-doors/scene/AluminiumDoorModel';
import {
  clampDoorOrbit,
  clampRoomCamera,
  isPointerTap,
  type DoorOrbitState,
  type RoomCameraState,
  type StudioGestureTarget,
  type StudioInteractionMode,
} from './aluminium-doors/scene/DoorInteractionController';
import type { ReconstructedDoorConfig } from './aluminium-doors/utils/doorGeometryBuilder';
import {
  updateAlignmentCorner,
  type DoorCornerKey,
  type TProDoorAlignment,
} from './aluminium-doors/utils/doorPerspectiveAligner';
import {
  computeDoorRigTransform,
  computeRoomDoorProjection,
  ROOM_PRODUCT_BASE_Z,
  STUDIO_CAMERA_FOV,
  STUDIO_CAMERA_Z,
  type DoorRoomProjection,
} from './aluminium-doors/utils/doorPlacement';
import type {
  TrillionsDoorDesignRecord,
  TrillionsFinishSwatch,
  TrillionsHingeSide,
  TrillionsOpeningDirection,
  TrillionsProfileSpec,
} from './aluminium-doors/data/aluminiumDoorTypes';
import type { TProRoomImageAsset, TProSelectionRegion } from './tproTypes';
import {
  buildProceduralRoomSurround,
  type RoomSurroundTextures,
} from './utils/roomEnvironmentBuilder';

export interface TProRoomScene3DProps {
  imageAsset: TProRoomImageAsset;
  selectionRegion: TProSelectionRegion;
  alignment?: TProDoorAlignment | null;
  isEditingCorners?: boolean;
  onChangeAlignment?: (next: TProDoorAlignment) => void;
  design: TrillionsDoorDesignRecord;
  profile: TrillionsProfileSpec;
  finish: TrillionsFinishSwatch;
  handleSku: string;
  handleFinishHex: string;
  hingeSku: string;
  hingeFinishHex: string;
  hingeSide: TrillionsHingeSide;
  openingDirection: TrillionsOpeningDirection;
  openingWidthMm: number;
  openingHeightMm: number;
  interactionMode: StudioInteractionMode;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  lightingTone?: 'warm' | 'neutral' | 'cool';
  orbitResetSignal?: number;
  onOrbitStateChange?: (state: {
    yawDeg: number;
    zoom: number;
    roomYawDeg: number;
    roomPitchDeg: number;
    roomZoom: number;
    lastGesture: StudioGestureTarget;
  }) => void;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function StudioAndRoomLights({
  tone,
  shadowX,
  shadowY,
  doorWidth,
  doorHeight,
  inspectionScaleFactor,
  inspectionMode,
}: {
  tone: 'warm' | 'neutral' | 'cool';
  shadowX: number;
  shadowY: number;
  doorWidth: number;
  doorHeight: number;
  inspectionScaleFactor: number;
  inspectionMode: boolean;
}) {
  const keyColor =
    tone === 'warm' ? '#FFF5E8' : tone === 'cool' ? '#EEF6FF' : '#FFFFFF';
  const fillColor = tone === 'warm' ? '#FFEBD4' : '#E3EEFF';

  // Soft elliptical contact shadow (avoids rectangular slab / depth-sort artifacts)
  const softShadowTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 128);
      ctx.save();
      ctx.translate(128, 64);
      ctx.scale(1.9, 0.78);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 62);
      grad.addColorStop(0, 'rgba(18, 22, 28, 0.34)');
      grad.addColorStop(0.52, 'rgba(18, 22, 28, 0.14)');
      grad.addColorStop(1, 'rgba(18, 22, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      softShadowTex.dispose();
    };
  }, [softShadowTex]);

  return (
    <group name="studio-lighting-rig">
      <ambientLight intensity={inspectionMode ? 0.94 : 0.9} color={keyColor} />
      <hemisphereLight
        args={[keyColor, inspectionMode ? '#E5E9F0' : '#D5D8DE', inspectionMode ? 0.9 : 0.76]}
      />
      <directionalLight
        position={[2.6, 3.9, 5.5]}
        intensity={inspectionMode ? 1.25 : 1.32}
        color={keyColor}
      />
      <directionalLight
        position={[-3.2, 1.8, 3.4]}
        intensity={inspectionMode ? 0.88 : 0.7}
        color={fillColor}
      />
      {/* Omnidirectional rear and lateral fill lights guarantee back face & edges never darken through 360° spin */}
      <directionalLight
        position={[0, 2.2, -5.2]}
        intensity={inspectionMode ? 1.22 : 1.05}
        color="#FFFFFF"
      />
      <directionalLight
        position={[3.8, 0.8, -2.0]}
        intensity={inspectionMode ? 0.78 : 0.65}
        color="#F8FAFC"
      />
      <directionalLight
        position={[-3.8, 0.8, -2.0]}
        intensity={inspectionMode ? 0.78 : 0.65}
        color="#F8FAFC"
      />

      {!inspectionMode ? (
        <mesh
          position={[shadowX, shadowY + 0.008, 0.06]}
          rotation={[-Math.PI / 2 + 0.04, 0, 0]}
          renderOrder={2}
          name="room-floor-shadow-receiver"
        >
          <planeGeometry args={[doorWidth * 1.42, doorWidth * 0.42]} />
          <meshBasicMaterial map={softShadowTex} transparent depthWrite={false} />
        </mesh>
      ) : (
        <mesh
          position={[0, -(doorHeight * inspectionScaleFactor) / 2 - 0.02, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={1}
          name="studio-inspect-shadow-receiver"
        >
          <planeGeometry
            args={[
              Math.max(1.5, doorWidth * inspectionScaleFactor * 1.85),
              Math.max(0.85, doorWidth * inspectionScaleFactor * 0.95),
            ]}
          />
          <meshBasicMaterial map={softShadowTex} transparent depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Full 360° Architectural Room Box:
 * - Front Wall (+Z inward FrontSide) keeps the user's original uploaded room photograph 100% unmodified.
 * - Left, Right, Rear, Floor, and Ceiling use FrontSide inward-facing normals built from edge-sampled
 *   room tones so orbiting 360° never stalls against a closed rear wall while enclosing the room seamlessly.
 */
function RoomEnvironment360({
  imageAsset,
  projection,
  alignment,
  lightingTone,
  needsOpeningCutout,
  visible,
}: {
  imageAsset: TProRoomImageAsset;
  projection: DoorRoomProjection;
  alignment?: TProDoorAlignment | null;
  lightingTone: 'warm' | 'neutral' | 'cool';
  needsOpeningCutout: boolean;
  visible: boolean;
}) {
  const [roomTexture, setRoomTexture] = useState<THREE.Texture | null>(null);
  const [surround, setSurround] = useState<RoomSurroundTextures | null>(null);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;

      const builtSurround = buildProceduralRoomSurround(img);

      setRoomTexture((prev) => {
        prev?.dispose();
        return tex;
      });
      setSurround((prev) => {
        prev?.dispose();
        return builtSurround;
      });
    };
    img.src = imageAsset.dataUrl;
    return () => {
      active = false;
    };
  }, [imageAsset.dataUrl]);

  useEffect(() => {
    return () => {
      roomTexture?.dispose();
    };
  }, [roomTexture]);

  useEffect(() => {
    return () => {
      surround?.dispose();
    };
  }, [surround]);

  // Persistent tiny 256x256 alphaMask for open/glazed doorway reveal
  const { alphaCanvas, alphaTexture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return { alphaCanvas: canvas, alphaTexture: tex };
  }, []);

  useEffect(() => {
    return () => {
      alphaTexture.dispose();
    };
  }, [alphaTexture]);

  useEffect(() => {
    const ctx = alphaCanvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 256);

    if (needsOpeningCutout) {
      const b = projection.alignedBounds;
      const padX = b.width * 0.065;
      const padTop = b.height * 0.032;
      const cx = (b.x + b.width / 2) * 256;
      const cy = (b.y + b.height / 2) * 256;
      const w = Math.max(4, (b.width - padX * 2) * 256);
      const h = Math.max(6, (b.height - padTop) * 256);
      const rollRad = ((alignment?.rotateDeg ?? 0) * Math.PI) / 180;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-rollRad);
      ctx.fillStyle = '#000000';
      ctx.fillRect(-w / 2, -h / 2 + (padTop * 256) / 2, w, h);
      ctx.restore();
    }
    alphaTexture.needsUpdate = true;
  }, [
    alignment?.rotateDeg,
    alphaCanvas,
    alphaTexture,
    needsOpeningCutout,
    projection.alignedBounds,
  ]);

  const roomW = projection.roomWorldW;
  const roomH = projection.roomWorldH;
  const roomDepth = Math.max(roomW, roomH) * 1.25;

  const passageColor =
    lightingTone === 'warm'
      ? '#DDD7CE'
      : lightingTone === 'cool'
      ? '#D7DFE9'
      : '#D8DCE3';

  if (!visible || !roomTexture || !surround) return null;

  return (
    <group name="room-360-enclosure-group">
      {/* FRONT WALL: 100% unmodified original uploaded photograph (inward FrontSide normal +Z) */}
      <mesh position={[0, 0, 0]} name="room-photo-front-wall">
        <planeGeometry args={[roomW, roomH]} />
        <meshBasicMaterial
          map={roomTexture}
          alphaMap={alphaTexture}
          transparent
          alphaTest={0.08}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Recessed architectural passage wall behind open/glazed doorway (FrontSide +Z culls at 180° rear orbit) */}
      {needsOpeningCutout && (
        <mesh
          position={[projection.worldX, projection.worldY, -0.95]}
          name="room-recessed-passage-backdrop"
        >
          <planeGeometry
            args={[
              Math.max(roomW, projection.doorWidth * 3),
              Math.max(roomH, projection.doorHeight * 1.6),
            ]}
          />
          <meshStandardMaterial
            color={passageColor}
            roughness={0.92}
            metalness={0.02}
            side={THREE.FrontSide}
          />
        </mesh>
      )}

      {/* LEFT WALL (inward +X FrontSide normal) */}
      <mesh
        position={[-roomW / 2, 0, roomDepth / 2]}
        rotation={[0, Math.PI / 2, 0]}
        name="room-360-left-wall"
      >
        <planeGeometry args={[roomDepth, roomH]} />
        <meshBasicMaterial map={surround.leftWall} toneMapped={false} side={THREE.FrontSide} />
      </mesh>

      {/* RIGHT WALL (inward -X FrontSide normal) */}
      <mesh
        position={[roomW / 2, 0, roomDepth / 2]}
        rotation={[0, -Math.PI / 2, 0]}
        name="room-360-right-wall"
      >
        <planeGeometry args={[roomDepth, roomH]} />
        <meshBasicMaterial map={surround.rightWall} toneMapped={false} side={THREE.FrontSide} />
      </mesh>

      {/* REAR WALL (inward -Z FrontSide normal — automatically culls at 0° front view, visible through 180°) */}
      <mesh
        position={[0, 0, roomDepth]}
        rotation={[0, Math.PI, 0]}
        name="room-360-rear-wall"
      >
        <planeGeometry args={[roomW, roomH]} />
        <meshBasicMaterial map={surround.backWall} toneMapped={false} side={THREE.FrontSide} />
      </mesh>

      {/* FLOOR (inward +Y FrontSide normal) */}
      <mesh
        position={[0, -roomH / 2, roomDepth / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        name="room-360-floor"
      >
        <planeGeometry args={[roomW, roomDepth]} />
        <meshBasicMaterial map={surround.floor} toneMapped={false} side={THREE.FrontSide} />
      </mesh>

      {/* CEILING (inward -Y FrontSide normal) */}
      <mesh
        position={[0, roomH / 2, roomDepth / 2]}
        rotation={[Math.PI / 2, 0, 0]}
        name="room-360-ceiling"
      >
        <planeGeometry args={[roomW, roomDepth]} />
        <meshBasicMaterial map={surround.ceiling} toneMapped={false} side={THREE.FrontSide} />
      </mesh>
    </group>
  );
}

function SceneCameraAndRaycastBridge({
  projection,
  interactionMode,
  targetRoomCamRef,
  activeDoorOrbitRef,
  activeInspectMixRef,
  doorConfig,
  leftOpen,
  rightOpen,
  orbitResetSignal,
  doorHitGroupRef,
  raycastBridgeRef,
}: {
  projection: DoorRoomProjection;
  interactionMode: StudioInteractionMode;
  targetRoomCamRef: React.MutableRefObject<RoomCameraState>;
  activeDoorOrbitRef: React.MutableRefObject<DoorOrbitState>;
  activeInspectMixRef: React.MutableRefObject<number>;
  doorConfig: ReconstructedDoorConfig;
  leftOpen: boolean;
  rightOpen: boolean;
  orbitResetSignal: number;
  doorHitGroupRef: React.RefObject<THREE.Group>;
  raycastBridgeRef: React.MutableRefObject<{
    camera: THREE.Camera | null;
    doorGroup: THREE.Group | null;
  }>;
}) {
  const { camera } = useThree();
  const currentCamRef = useRef<RoomCameraState>({ yaw: 0, pitch: 0, zoom: 1 });
  const lookTargetRef = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    if (orbitResetSignal > 0) {
      currentCamRef.current = { yaw: 0, pitch: 0, zoom: 1 };
    }
  }, [orbitResetSignal]);

  useEffect(() => {
    raycastBridgeRef.current.camera = camera;
    raycastBridgeRef.current.doorGroup = doorHitGroupRef.current;
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    raycastBridgeRef.current.camera = camera;
    raycastBridgeRef.current.doorGroup = doorHitGroupRef.current;

    const tgt =
      interactionMode === 'inspection'
        ? { yaw: 0, pitch: 0, zoom: 1 }
        : targetRoomCamRef.current;

    const cur = currentCamRef.current;
    cur.yaw = THREE.MathUtils.damp(cur.yaw, tgt.yaw, 15, dt);
    cur.pitch = THREE.MathUtils.damp(cur.pitch, tgt.pitch, 15, dt);
    cur.zoom = THREE.MathUtils.damp(cur.zoom, tgt.zoom, 15, dt);

    const roomDepth = Math.max(projection.roomWorldW, projection.roomWorldH) * 1.25;
    const pivotZ = interactionMode === 'inspection' ? 0 : roomDepth * 0.28;
    const baseRadius = STUDIO_CAMERA_Z - pivotZ;
    const radius = baseRadius / Math.max(0.55, cur.zoom);

    const cosP = Math.cos(cur.pitch);
    const orbitWeight =
      interactionMode === 'inspection'
        ? 0
        : Math.min(1, (Math.abs(cur.yaw) + Math.abs(cur.pitch)) * 2.5);

    let cx = radius * Math.sin(cur.yaw) * cosP;
    let cy = radius * Math.sin(cur.pitch);
    let cz = pivotZ + radius * Math.cos(cur.yaw) * cosP;

    const curDoor = activeDoorOrbitRef.current;
    const rig = computeDoorRigTransform({
      projection,
      doorYaw: curDoor.yaw,
      doorPitch: curDoor.pitch,
      doorZoom: curDoor.zoom,
      inspectMix: activeInspectMixRef.current,
      leftOpen,
      rightOpen,
      isDoubleDoor: doorConfig.design.isDoubleDoor,
      openingDirection: doorConfig.openingDirection,
      frameSizeMm: doorConfig.profile.frameSizeMm,
    });

    if (interactionMode === 'inspection') {
      // Prevent open/tilted/zoomed leaves from reaching Z >= camera.z and clipping near frustum
      const minSafeCamZ = Math.max(STUDIO_CAMERA_Z, rig.z + rig.maxFrontExtent + 0.55);
      cz = Math.max(cz, minSafeCamZ);
    } else {
      // Ensure rotated/open zoomed door in Room Mode never clips camera near plane from any view angle
      const vx = cx - rig.x;
      const vy = cy - rig.y;
      const vz = cz - rig.z;
      const dist = Math.hypot(vx, vy, vz);
      const minSafeDist = rig.maxFrontExtent + 0.45;
      if (dist > 0.001 && dist < minSafeDist) {
        const push = minSafeDist / dist;
        cx = rig.x + vx * push;
        cy = rig.y + vy * push;
        cz = rig.z + vz * push;
      }
    }

    camera.position.set(cx, cy, cz);
    lookTargetRef.current.set(0, 0, pivotZ * orbitWeight);
    camera.lookAt(lookTargetRef.current);
  });

  return null;
}

function InteractiveProductRig({
  projection,
  alignment,
  targetOrbitRef,
  activeDoorOrbitRef,
  activeInspectMixRef,
  orbitResetSignal,
  interactionMode,
  doorConfig,
  leftOpen,
  rightOpen,
  doorHitGroupRef,
}: {
  projection: DoorRoomProjection;
  alignment?: TProDoorAlignment | null;
  targetOrbitRef: React.MutableRefObject<DoorOrbitState>;
  activeDoorOrbitRef: React.MutableRefObject<DoorOrbitState>;
  activeInspectMixRef: React.MutableRefObject<number>;
  orbitResetSignal: number;
  interactionMode: StudioInteractionMode;
  doorConfig: ReconstructedDoorConfig;
  leftOpen: boolean;
  rightOpen: boolean;
  doorHitGroupRef: React.RefObject<THREE.Group>;
}) {
  const currentOrbitRef = useRef<DoorOrbitState>({ yaw: 0, pitch: 0, zoom: 1 });
  const focusProgressRef = useRef(0);

  useEffect(() => {
    if (orbitResetSignal > 0) {
      currentOrbitRef.current = { yaw: 0, pitch: 0, zoom: 1 };
    }
  }, [orbitResetSignal]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const cur = currentOrbitRef.current;
    const tgt = targetOrbitRef.current;

    cur.yaw = THREE.MathUtils.damp(cur.yaw, tgt.yaw, 15, dt);
    cur.pitch = THREE.MathUtils.damp(cur.pitch, tgt.pitch, 15, dt);
    cur.zoom = THREE.MathUtils.damp(cur.zoom, tgt.zoom, 15, dt);
    focusProgressRef.current = THREE.MathUtils.damp(
      focusProgressRef.current,
      interactionMode === 'inspection' ? 1 : 0,
      8,
      dt
    );

    const inspectMix = focusProgressRef.current;
    activeDoorOrbitRef.current = { yaw: cur.yaw, pitch: cur.pitch, zoom: cur.zoom };
    activeInspectMixRef.current = inspectMix;

    const rig = computeDoorRigTransform({
      projection,
      doorYaw: cur.yaw,
      doorPitch: cur.pitch,
      doorZoom: cur.zoom,
      inspectMix,
      leftOpen,
      rightOpen,
      isDoubleDoor: doorConfig.design.isDoubleDoor,
      openingDirection: doorConfig.openingDirection,
      frameSizeMm: doorConfig.profile.frameSizeMm,
    });

    const baseYawRad = ((alignment?.perspectiveYawDeg ?? 0) * Math.PI) / 180;
    const baseTiltRad = ((alignment?.perspectiveTiltDeg ?? 0) * Math.PI) / 180;
    const baseRollRad = ((alignment?.rotateDeg ?? 0) * Math.PI) / 180;

    const appliedBaseYaw = THREE.MathUtils.lerp(baseYawRad, 0, inspectMix);
    const appliedBaseTilt = THREE.MathUtils.lerp(baseTiltRad, 0, inspectMix);
    const appliedBaseRoll = THREE.MathUtils.lerp(baseRollRad, 0, inspectMix);

    if (doorHitGroupRef.current) {
      doorHitGroupRef.current.rotation.order = 'YXZ';
      doorHitGroupRef.current.rotation.y = appliedBaseYaw + cur.yaw;
      doorHitGroupRef.current.rotation.x = appliedBaseTilt + cur.pitch;
      doorHitGroupRef.current.rotation.z = appliedBaseRoll;
      doorHitGroupRef.current.scale.setScalar(rig.finalScale);
      doorHitGroupRef.current.position.set(rig.x, rig.y, rig.z);
    }
  });

  return (
    <group
      ref={doorHitGroupRef}
      position={[projection.worldX, projection.worldY, ROOM_PRODUCT_BASE_Z]}
      name="product-interactive-group"
    >
      <AluminiumDoorModel
        config={doorConfig}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
      />
    </group>
  );
}

function findLeafSideFromHit(obj: THREE.Object3D | null): 'left' | 'right' | 'single' {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const side = cur.userData?.doorLeafSide as 'left' | 'right' | 'single' | undefined;
    if (side) return side;
    cur = cur.parent;
  }
  return 'single';
}

export const TProRoomScene3D: React.FC<TProRoomScene3DProps> = ({
  imageAsset,
  selectionRegion,
  alignment = null,
  isEditingCorners = false,
  onChangeAlignment,
  design,
  profile,
  finish,
  handleSku,
  handleFinishHex,
  hingeSku,
  hingeFinishHex,
  hingeSide,
  openingDirection,
  openingWidthMm,
  openingHeightMm,
  interactionMode,
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
  lightingTone = 'neutral',
  orbitResetSignal = 0,
  onOrbitStateChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 390, height: 520 });
  const targetOrbitRef = useRef<DoorOrbitState>({ yaw: 0, pitch: 0, zoom: 1 });
  const targetRoomCamRef = useRef<RoomCameraState>({ yaw: 0, pitch: 0, zoom: 1 });
  const activeDoorOrbitRef = useRef<DoorOrbitState>({ yaw: 0, pitch: 0, zoom: 1 });
  const activeInspectMixRef = useRef(0);

  const doorHitGroupRef = useRef<THREE.Group>(null);
  const raycastBridgeRef = useRef<{
    camera: THREE.Camera | null;
    doorGroup: THREE.Group | null;
  }>({ camera: null, doorGroup: null });
  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureStartRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    leafSide: 'left' | 'right' | 'single';
    didDrag: boolean;
  } | null>(null);
  const activeGestureRef = useRef<StudioGestureTarget>('none');
  const lastGestureRef = useRef<StudioGestureTarget>('none');
  const [gestureTargetAttr, setGestureTargetAttr] = useState<StudioGestureTarget>('none');
  const lastPinchDistRef = useRef<number | null>(null);
  const [draggingCorner, setDraggingCorner] = useState<DoorCornerKey | null>(null);
  const cornerOverlaySvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const notifyOrbit = (gestureUsed?: StudioGestureTarget) => {
    if (gestureUsed && gestureUsed !== gestureTargetAttr) {
      lastGestureRef.current = gestureUsed;
      setGestureTargetAttr(gestureUsed);
    }
    if (!onOrbitStateChange) return;
    const normDoorDeg = Math.round(
      (((targetOrbitRef.current.yaw * 180) / Math.PI) % 360 + 360) % 360
    );
    const normRoomDeg = Math.round(
      (((targetRoomCamRef.current.yaw * 180) / Math.PI) % 360 + 360) % 360
    );
    const roomPitchDeg = Math.round((targetRoomCamRef.current.pitch * 180) / Math.PI);
    onOrbitStateChange({
      yawDeg: normDoorDeg,
      zoom: Number(targetOrbitRef.current.zoom.toFixed(2)),
      roomYawDeg: normRoomDeg,
      roomPitchDeg,
      roomZoom: Number(targetRoomCamRef.current.zoom.toFixed(2)),
      lastGesture: gestureUsed ?? lastGestureRef.current,
    });
  };

  useEffect(() => {
    if (isEditingCorners) {
      targetRoomCamRef.current = { yaw: 0, pitch: 0, zoom: 1 };
      targetOrbitRef.current = { yaw: 0, pitch: 0, zoom: 1 };
      notifyOrbit('none');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditingCorners]);

  useEffect(() => {
    if (orbitResetSignal > 0) {
      targetOrbitRef.current = { yaw: 0, pitch: 0, zoom: 1 };
      targetRoomCamRef.current = { yaw: 0, pitch: 0, zoom: 1 };
      notifyOrbit('none');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orbitResetSignal]);

  const hitTestDoorAtClientPoint = (
    clientX: number,
    clientY: number
  ): { hit: boolean; leafSide: 'left' | 'right' | 'single' } => {
    const el = containerRef.current;
    const { camera, doorGroup } = raycastBridgeRef.current;
    if (!el || !camera || !doorGroup) {
      return { hit: interactionMode === 'inspection', leafSide: 'single' };
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { hit: false, leafSide: 'single' };
    }
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const hits = raycaster.intersectObject(doorGroup, true);
    if (hits.length > 0) {
      return { hit: true, leafSide: findLeafSideFromHit(hits[0].object) };
    }
    return { hit: interactionMode === 'inspection', leafSide: 'single' };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isEditingCorners && interactionMode === 'room-placement') return;

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      const hitResult = hitTestDoorAtClientPoint(e.clientX, e.clientY);
      const nextTarget: StudioGestureTarget =
        interactionMode === 'inspection' || hitResult.hit ? 'door-rotate' : 'room-camera';
      activeGestureRef.current = nextTarget;
      gestureStartRef.current = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        leafSide: hitResult.leafSide,
        didDrag: false,
      };
      notifyOrbit(nextTarget);
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      lastPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (gestureStartRef.current) gestureStartRef.current.didDrag = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;

    const next = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, next);

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDistRef.current && dist > 10) {
        const ratio = dist / lastPinchDistRef.current;
        if (interactionMode === 'inspection') {
          targetOrbitRef.current = clampDoorOrbit(
            { zoom: targetOrbitRef.current.zoom * ratio },
            targetOrbitRef.current,
            interactionMode
          );
        } else {
          targetRoomCamRef.current = clampRoomCamera(
            { zoom: targetRoomCamRef.current.zoom * ratio },
            targetRoomCamRef.current
          );
        }
        notifyOrbit(activeGestureRef.current);
      }
      lastPinchDistRef.current = dist;
      return;
    }

    if (pointersRef.current.size === 1) {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      if (Math.hypot(dx, dy) < 0.4) return;

      if (
        gestureStartRef.current &&
        gestureStartRef.current.pointerId === e.pointerId &&
        !isPointerTap(gestureStartRef.current.x, gestureStartRef.current.y, next.x, next.y)
      ) {
        gestureStartRef.current.didDrag = true;
      }

      if (activeGestureRef.current === 'room-camera' && interactionMode === 'room-placement') {
        targetRoomCamRef.current = clampRoomCamera(
          {
            yaw: targetRoomCamRef.current.yaw - dx * 0.014,
            pitch: targetRoomCamRef.current.pitch + dy * 0.0075,
          },
          targetRoomCamRef.current
        );
        notifyOrbit('room-camera');
      } else {
        targetOrbitRef.current = clampDoorOrbit(
          {
            yaw: targetOrbitRef.current.yaw + dx * 0.017,
            pitch: targetOrbitRef.current.pitch + dy * 0.0085,
          },
          targetOrbitRef.current,
          interactionMode
        );
        notifyOrbit('door-rotate');
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    const startInfo = gestureStartRef.current;
    const isCancel = e.type === 'pointercancel';

    if (
      !isCancel &&
      startInfo &&
      startInfo.pointerId === e.pointerId &&
      !startInfo.didDrag &&
      pointersRef.current.size === 1 &&
      activeGestureRef.current === 'door-rotate' &&
      isPointerTap(startInfo.x, startInfo.y, e.clientX, e.clientY)
    ) {
      if (startInfo.leafSide === 'right') {
        onToggleRight();
      } else {
        onToggleLeft();
      }
    }

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      lastPinchDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      activeGestureRef.current = 'none';
      gestureStartRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const deltaScale = e.deltaY < 0 ? 1.07 : 0.93;
    if (interactionMode === 'inspection') {
      targetOrbitRef.current = clampDoorOrbit(
        { zoom: targetOrbitRef.current.zoom * deltaScale },
        targetOrbitRef.current,
        interactionMode
      );
      notifyOrbit('door-rotate');
    } else {
      targetRoomCamRef.current = clampRoomCamera(
        { zoom: targetRoomCamRef.current.zoom * deltaScale },
        targetRoomCamRef.current
      );
      notifyOrbit('room-camera');
    }
  };

  const projection = useMemo(
    () =>
      computeRoomDoorProjection(
        viewportSize.width,
        viewportSize.height,
        imageAsset,
        selectionRegion,
        alignment
      ),
    [alignment, imageAsset, selectionRegion, viewportSize.height, viewportSize.width]
  );

  const doorConfig: ReconstructedDoorConfig = useMemo(
    () => ({
      design,
      profile,
      finish,
      handleSku,
      handleFinishHex,
      hingeSku,
      hingeFinishHex,
      hingeSide,
      openingDirection,
      openingWidthMm,
      openingHeightMm,
      viewportWidthWorld: projection.doorWidth,
      viewportHeightWorld: projection.doorHeight,
    }),
    [
      design,
      finish,
      handleFinishHex,
      handleSku,
      hingeFinishHex,
      hingeSide,
      hingeSku,
      openingDirection,
      openingHeightMm,
      openingWidthMm,
      profile,
      projection.doorHeight,
      projection.doorWidth,
    ]
  );

  const handleCornerPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingCorner || !alignment || !onChangeAlignment) return;
    e.stopPropagation();
    const rect = containerRef.current?.getBoundingClientRect();
    const x = THREE.MathUtils.clamp(
      (e.clientX - (rect?.left ?? 0) - projection.imgX) / Math.max(1, projection.imgW),
      0.02,
      0.98
    );
    const y = THREE.MathUtils.clamp(
      (e.clientY - (rect?.top ?? 0) - projection.imgY) / Math.max(1, projection.imgH),
      0.02,
      0.98
    );
    onChangeAlignment(updateAlignmentCorner(alignment, draggingCorner, { x, y }));
  };

  const handleCornerPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingCorner) return;
    e.stopPropagation();
    setDraggingCorner(null);
  };

  const needsOpeningCutout =
    interactionMode === 'room-placement' &&
    (leftOpen || rightOpen || design.glassSpec.hasGlass);

  const fallbackView = (
    <div
      className="absolute flex items-center justify-center"
      style={{
        left: projection.imgX + projection.alignedBounds.x * projection.imgW,
        top: projection.imgY + projection.alignedBounds.y * projection.imgH,
        width: projection.alignedBounds.width * projection.imgW,
        height: projection.alignedBounds.height * projection.imgH,
      }}
    >
      <div
        className="w-full h-full border-4 shadow-xl"
        style={{
          borderColor: finish.primaryHex,
          backgroundColor: `${finish.primaryHex}CC`,
        }}
      />
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        touchAction: 'none',
        background:
          interactionMode === 'inspection'
            ? 'linear-gradient(180deg, #F4F6F9 0%, #E2E7EF 100%)'
            : 'linear-gradient(180deg, #ECEEF2 0%, #D8DCE3 100%)',
      }}
      data-testid="tpro-3d-viewport"
      data-interaction-mode={interactionMode}
      data-gesture-target={gestureTargetAttr}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onWheel={handleWheel}
    >
      <SceneErrorBoundary fallback={fallbackView}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          camera={{
            position: [0, 0, STUDIO_CAMERA_Z],
            fov: STUDIO_CAMERA_FOV,
            near: 0.02,
            far: 80,
          }}
          className="absolute inset-0 w-full h-full"
        >
          <Suspense fallback={null}>
            <StudioAndRoomLights
              tone={lightingTone}
              shadowX={projection.worldX}
              shadowY={projection.worldY - projection.doorHeight / 2}
              doorWidth={projection.doorWidth}
              doorHeight={projection.doorHeight}
              inspectionScaleFactor={projection.inspectionScaleFactor}
              inspectionMode={interactionMode === 'inspection'}
            />
            <RoomEnvironment360
              imageAsset={imageAsset}
              projection={projection}
              alignment={alignment}
              lightingTone={lightingTone}
              needsOpeningCutout={needsOpeningCutout}
              visible={interactionMode === 'room-placement'}
            />
            <InteractiveProductRig
              projection={projection}
              alignment={alignment}
              targetOrbitRef={targetOrbitRef}
              activeDoorOrbitRef={activeDoorOrbitRef}
              activeInspectMixRef={activeInspectMixRef}
              orbitResetSignal={orbitResetSignal}
              interactionMode={interactionMode}
              doorConfig={doorConfig}
              leftOpen={leftOpen}
              rightOpen={rightOpen}
              doorHitGroupRef={doorHitGroupRef}
            />
            <SceneCameraAndRaycastBridge
              projection={projection}
              interactionMode={interactionMode}
              targetRoomCamRef={targetRoomCamRef}
              activeDoorOrbitRef={activeDoorOrbitRef}
              activeInspectMixRef={activeInspectMixRef}
              doorConfig={doorConfig}
              leftOpen={leftOpen}
              rightOpen={rightOpen}
              orbitResetSignal={orbitResetSignal}
              doorHitGroupRef={doorHitGroupRef}
              raycastBridgeRef={raycastBridgeRef}
            />
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>

      {/* Corner Alignment Handles: visible ONLY when user activates Corner Edit Mode (zero text inside viewport) */}
      {isEditingCorners &&
        interactionMode === 'room-placement' &&
        alignment &&
        onChangeAlignment && (
          <svg
            ref={cornerOverlaySvgRef}
            width={viewportSize.width}
            height={viewportSize.height}
            viewBox={`0 0 ${viewportSize.width} ${viewportSize.height}`}
            className="absolute inset-0 w-full h-full z-20"
            style={{ touchAction: 'none' }}
            data-testid="tpro-corner-handles-overlay"
            onPointerMove={handleCornerPointerMove}
            onPointerUp={handleCornerPointerUp}
            onPointerCancel={handleCornerPointerUp}
          >
            {(() => {
              const mapPt = (p: { x: number; y: number }) => ({
                px: projection.imgX + p.x * projection.imgW,
                py: projection.imgY + p.y * projection.imgH,
              });
              const c = alignment.corners;
              const pTL = mapPt(c.tl);
              const pTR = mapPt(c.tr);
              const pBR = mapPt(c.br);
              const pBL = mapPt(c.bl);
              const polyPts = `${pTL.px},${pTL.py} ${pTR.px},${pTR.py} ${pBR.px},${pBR.py} ${pBL.px},${pBL.py}`;
              const handleList: { key: DoorCornerKey; pt: { px: number; py: number } }[] = [
                { key: 'tl', pt: pTL },
                { key: 'tr', pt: pTR },
                { key: 'br', pt: pBR },
                { key: 'bl', pt: pBL },
              ];
              return (
                <>
                  <polygon
                    points={polyPts}
                    fill="rgba(0, 113, 227, 0.08)"
                    stroke="#0A84FF"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                    pointerEvents="none"
                  />
                  {handleList.map(({ key, pt }) => (
                    <g key={key}>
                      <circle
                        cx={pt.px}
                        cy={pt.py}
                        r={19}
                        fill="transparent"
                        style={{ cursor: 'grab' }}
                        data-testid={`tpro-corner-handle-${key}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          try {
                            cornerOverlaySvgRef.current?.setPointerCapture?.(e.pointerId);
                          } catch {}
                          setDraggingCorner(key);
                        }}
                      />
                      <circle
                        cx={pt.px}
                        cy={pt.py}
                        r={8}
                        fill={draggingCorner === key ? '#30D158' : '#0071E3'}
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                        pointerEvents="none"
                      />
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>
        )}
    </div>
  );
};
