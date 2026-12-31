import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  TProRoomImageAsset,
  TProSelectionRegion,
} from '../../tproTypes';
import {
  type DoorCornerKey,
  type TProDoorAlignment,
  updateAlignmentCorner,
} from '../../aluminium-doors/utils/doorPerspectiveAligner';
import type { TelescopicSystemState } from '../data/tavicTelescopicTypes';
import { computeTelescopicAssemblyLayout } from '../engine/telescopicKinematics';
import {
  solveWallPlanePlacement,
  TELESCOPIC_CAMERA_FOV_DEG,
  TELESCOPIC_CAMERA_Z,
} from '../engine/telescopicPerspective';
import { TelescopicSlidingModel } from './TelescopicSlidingModel';
import { buildArchitecturalStudioEnvMap } from '../../utils/studioEnvironment';

export type TelescopicGestureTarget =
  | 'none'
  | 'room-camera'
  | 'product-360'
  | 'telescopic-slide'
  | 'fixed-panel';

export interface TProTelescopicScene3DProps {
  imageAsset: TProRoomImageAsset;
  selectionRegion: TProSelectionRegion | null;
  alignment: TProDoorAlignment | null;
  isEditingCorners: boolean;
  onChangeAlignment: (next: TProDoorAlignment) => void;
  telescopicState: TelescopicSystemState;
  lightingTone: 'warm' | 'cool' | 'neutral';
  orbitResetSignal: number;
  viewMode?: 'room' | '360';
  showOriginalReference?: boolean;
  roomPreset?: {
    yawDeg: number;
    pitchDeg: number;
    zoom: number;
    panX: number;
    panY: number;
    seq: number;
  } | null;
  orbitPreset?: {
    yawDeg: number;
    pitchDeg: number;
    zoom: number;
    seq: number;
  } | null;
  onStateReport?: (report: {
    openPercent: number;
    roomYawDeg: number;
    roomPitchDeg: number;
    roomZoom: number;
    roomPanX: number;
    roomPanY: number;
    productYawDeg: number;
    productPitchDeg: number;
    productZoom: number;
  }) => void;
}

interface OrbitState {
  yaw: number;
  pitch: number;
  zoom: number;
  panX: number;
  panY: number;
}

interface EdgePalette {
  leftHex: string;
  rightHex: string;
  floorHex: string;
  ceilHex: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clampProductOrbit(next: Partial<OrbitState>, cur: OrbitState): OrbitState {
  return {
    yaw: next.yaw ?? cur.yaw,
    pitch: clamp(next.pitch ?? cur.pitch, -0.62, 0.62),
    zoom: clamp(next.zoom ?? cur.zoom, 0.65, 2.35),
    panX: 0,
    panY: 0,
  };
}

function clampRoomViewOrbit(next: Partial<OrbitState>, cur: OrbitState): OrbitState {
  return {
    yaw: clamp(next.yaw ?? cur.yaw, -1.28, 1.28),
    pitch: clamp(next.pitch ?? cur.pitch, -0.44, 0.56),
    zoom: clamp(next.zoom ?? cur.zoom, 0.72, 2.45),
    panX: clamp(next.panX ?? cur.panX, -1.5, 1.5),
    panY: clamp(next.panY ?? cur.panY, -1.1, 1.1),
  };
}

/**
 * Computes honest edge-averaged palette tones from the photo borders without smearing pixels
 * or generating fake tiles, so off-axis Room 3D orbiting feels spatially grounded.
 */
function sampleRoomEdgePalette(img: HTMLImageElement): EdgePalette {
  try {
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return { leftHex: '#D8D4CC', rightHex: '#D8D4CC', floorHex: '#A6AAB0', ceilHex: '#ECEAE6' };
    }
    ctx.drawImage(img, 0, 0, 48, 48);
    const avg = (x0: number, x1: number, y0: number, y1: number) => {
      const data = ctx.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        n += 1;
      }
      const toHex = (v: number) => Math.max(0, Math.min(255, Math.round(v / Math.max(1, n)))).toString(16).padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    };
    return {
      leftHex: avg(0, 4, 8, 40),
      rightHex: avg(44, 48, 8, 40),
      floorHex: avg(6, 42, 42, 48),
      ceilHex: avg(6, 42, 0, 5),
    };
  } catch {
    return { leftHex: '#D8D4CC', rightHex: '#D8D4CC', floorHex: '#A6AAB0', ceilHex: '#ECEAE6' };
  }
}

/**
 * Loads the uploaded room photo unmodified at full texture fidelity for the Z=0 wall plane
 * and constructs subtle perspective-aware boundary datum wings outside the verified photo frame.
 */
const PhotographedRoomStage: React.FC<{
  imageAsset: TProRoomImageAsset;
  roomW: number;
  roomH: number;
  visible: boolean;
}> = ({ imageAsset, roomW, roomH, visible }) => {
  const { gl } = useThree();
  const [photoTex, setPhotoTex] = useState<THREE.Texture | null>(null);
  const [palette, setPalette] = useState<EdgePalette>({
    leftHex: '#DAD6CE',
    rightHex: '#DAD6CE',
    floorHex: '#A7ACB2',
    ceilHex: '#ECEAE6',
  });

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
      tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy?.() ?? 1);
      tex.needsUpdate = true;
      setPhotoTex((prev) => {
        prev?.dispose();
        return tex;
      });
      setPalette(sampleRoomEdgePalette(img));
    };
    img.src = imageAsset.dataUrl;
    return () => {
      active = false;
    };
  }, [gl, imageAsset.dataUrl]);

  const borderGeo = useMemo(() => {
    const plane = new THREE.PlaneGeometry(roomW, roomH);
    const edges = new THREE.EdgesGeometry(plane);
    plane.dispose();
    return edges;
  }, [roomH, roomW]);

  useEffect(() => {
    return () => {
      photoTex?.dispose();
    };
  }, [photoTex]);

  useEffect(() => {
    return () => {
      borderGeo.dispose();
    };
  }, [borderGeo]);

  if (!visible || !photoTex) return null;

  const wingDepth = Math.max(roomW, roomH) * 0.72;

  return (
    <group name="telescopic-room-stage">
      {/* VERIFIED ORIGINAL PHOTOGRAPH PLANE (Z=0) — zero cutout hole, zero blur, zero distortion */}
      <mesh position={[0, 0, 0]} name="room-photo-front-wall">
        <planeGeometry args={[roomW, roomH]} />
        <meshBasicMaterial map={photoTex} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>

      {/* Subtle hairline reference border distinguishing the verified 2D photo plane when orbiting off-axis */}
      <lineSegments position={[0, 0, 0.002]} geometry={borderGeo}>
        <lineBasicMaterial color="#94A3B8" transparent opacity={0.45} />
      </lineSegments>

      {/* Honest Inferred Matte Depth Envelope (extends forward strictly from photo outer frame edges) */}
      <mesh
        position={[-roomW / 2, 0, wingDepth / 2]}
        rotation={[0, Math.PI / 2, 0]}
        name="inferred-left-wall-wing"
      >
        <planeGeometry args={[wingDepth, roomH]} />
        <meshBasicMaterial
          color={palette.leftHex}
          transparent
          opacity={0.78}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        position={[roomW / 2, 0, wingDepth / 2]}
        rotation={[0, -Math.PI / 2, 0]}
        name="inferred-right-wall-wing"
      >
        <planeGeometry args={[wingDepth, roomH]} />
        <meshBasicMaterial
          color={palette.rightHex}
          transparent
          opacity={0.78}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        position={[0, -roomH / 2, wingDepth / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        name="inferred-floor-datum"
      >
        <planeGeometry args={[roomW, wingDepth]} />
        <meshBasicMaterial
          color={palette.floorHex}
          transparent
          opacity={0.82}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      <mesh
        position={[0, roomH / 2, wingDepth / 2]}
        rotation={[Math.PI / 2, 0, 0]}
        name="inferred-ceiling-datum"
      >
        <planeGeometry args={[roomW, wingDepth]} />
        <meshBasicMaterial
          color={palette.ceilHex}
          transparent
          opacity={0.75}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>
    </group>
  );
};

/**
 * Syncs procedural indoor PMREM studio lighting into Three.js for brushed metallic reflections & crisp glass.
 */
const StudioEnvSynchronizer: React.FC<{
  lightingTone: 'warm' | 'cool' | 'neutral';
}> = ({ lightingTone }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    gl.setClearColor(0x000000, 0);
    scene.background = null;
    const envTex = buildArchitecturalStudioEnvMap(gl, lightingTone);
    if (envTex) {
      scene.environment = envTex;
    }
    return () => {
      scene.environment = null;
      envTex?.dispose();
    };
  }, [gl, lightingTone, scene]);

  return null;
};

/**
 * Dual-Mode Smooth Camera Controller:
 * - Room Mode ('room'): Smoothly orbits & pans around the installed doorway plane
 *   while locking room and product geometrically in 3D space! At (yaw=0, pitch=0, zoom=1, pan=0)
 *   camera sits at exact (0, 0, TELESCOPIC_CAMERA_Z) matching pixel-for-pixel photo framing.
 * - 360° Product View ('360'): Orbits continuously around the isolated product center (0, 0, 0).
 */
const TelescopicCameraController: React.FC<{
  viewMode: 'room' | '360';
  roomPivot: { x: number; y: number };
  targetRoomCamRef: React.MutableRefObject<OrbitState>;
  currentRoomCamRef: React.MutableRefObject<OrbitState>;
  targetProductCamRef: React.MutableRefObject<OrbitState>;
  currentProductCamRef: React.MutableRefObject<OrbitState>;
}> = ({
  viewMode,
  roomPivot,
  targetRoomCamRef,
  currentRoomCamRef,
  targetProductCamRef,
  currentProductCamRef,
}) => {
  const { camera } = useThree();

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const alpha = Math.min(1, Math.max(0.08, dt * 13));

    if (viewMode === '360') {
      const cur = currentProductCamRef.current;
      const tgt = targetProductCamRef.current;
      cur.yaw += (tgt.yaw - cur.yaw) * alpha;
      cur.pitch += (tgt.pitch - cur.pitch) * alpha;
      cur.zoom += (tgt.zoom - cur.zoom) * alpha;

      const radius = TELESCOPIC_CAMERA_Z / Math.max(0.65, cur.zoom);
      const cosP = Math.cos(cur.pitch);
      camera.position.set(
        Math.sin(cur.yaw) * cosP * radius,
        Math.sin(cur.pitch) * radius * 0.85,
        Math.cos(cur.yaw) * cosP * radius
      );
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      return;
    }

    // Room 3D Mode: Blend pivot smoothly from (0,0) at front rest -> (doorCenter) during orbit/zoom
    const cur = currentRoomCamRef.current;
    const tgt = targetRoomCamRef.current;
    cur.yaw += (tgt.yaw - cur.yaw) * alpha;
    cur.pitch += (tgt.pitch - cur.pitch) * alpha;
    cur.zoom += (tgt.zoom - cur.zoom) * alpha;
    cur.panX += (tgt.panX - cur.panX) * alpha;
    cur.panY += (tgt.panY - cur.panY) * alpha;

    const engagePivot = Math.min(
      1,
      (Math.abs(cur.yaw) + Math.abs(cur.pitch) + Math.max(0, cur.zoom - 1)) * 2.2
    );
    const pivX = roomPivot.x * engagePivot + cur.panX;
    const pivY = roomPivot.y * engagePivot + cur.panY;

    const radius = TELESCOPIC_CAMERA_Z / Math.max(0.65, cur.zoom);
    const cosP = Math.cos(cur.pitch);
    const cx = pivX + Math.sin(cur.yaw) * cosP * radius;
    const cy = pivY + Math.sin(cur.pitch) * radius * 0.85;
    const cz = Math.cos(cur.yaw) * cosP * radius;

    camera.position.set(cx, cy, Math.max(0.35, cz));
    camera.lookAt(pivX, pivY, 0);
    camera.updateProjectionMatrix();
  });

  return null;
};

const TelescopicSceneContent: React.FC<{
  viewMode: 'room' | '360';
  imageAsset: TProRoomImageAsset;
  placement: ReturnType<typeof solveWallPlanePlacement>;
  telescopicState: TelescopicSystemState;
  lightingTone: 'warm' | 'cool' | 'neutral';
  slideProgress: number;
  targetRoomCamRef: React.MutableRefObject<OrbitState>;
  currentRoomCamRef: React.MutableRefObject<OrbitState>;
  targetProductCamRef: React.MutableRefObject<OrbitState>;
  currentProductCamRef: React.MutableRefObject<OrbitState>;
  assemblyGroupRef: React.MutableRefObject<THREE.Group | null>;
  cameraOutRef: React.MutableRefObject<THREE.Camera | null>;
}> = ({
  viewMode,
  imageAsset,
  placement,
  telescopicState,
  lightingTone,
  slideProgress,
  targetRoomCamRef,
  currentRoomCamRef,
  targetProductCamRef,
  currentProductCamRef,
  assemblyGroupRef,
  cameraOutRef,
}) => {
  const { camera } = useThree();
  cameraOutRef.current = camera;

  const showcaseDims = useMemo(() => {
    const aspect =
      telescopicState.opening.widthMm / Math.max(1200, telescopicState.opening.heightMm);
    const height = 2.65;
    const width = clamp(height * aspect, 1.55, 3.85);
    return { width, height };
  }, [telescopicState.opening.heightMm, telescopicState.opening.widthMm]);

  const activeOpeningWidth =
    viewMode === '360' ? showcaseDims.width : placement.doorWidth;
  const activeOpeningHeight =
    viewMode === '360' ? showcaseDims.height : placement.doorHeight;

  const layout = useMemo(
    () =>
      computeTelescopicAssemblyLayout({
        configId: telescopicState.configId,
        duty: telescopicState.duty,
        openingWidthWorld: activeOpeningWidth,
        openingHeightWorld: activeOpeningHeight,
        openingHeightMm: telescopicState.opening.heightMm,
        handleSide: telescopicState.opening.handleSide,
        openProgress: slideProgress,
      }),
    [
      activeOpeningHeight,
      activeOpeningWidth,
      slideProgress,
      telescopicState.configId,
      telescopicState.duty,
      telescopicState.opening.handleSide,
      telescopicState.opening.heightMm,
    ]
  );

  const keyLightColor =
    lightingTone === 'warm'
      ? '#FFF6EA'
      : lightingTone === 'cool'
      ? '#EEF6FF'
      : '#FFFFFF';

  const groupPosition: [number, number, number] =
    viewMode === '360'
      ? [0, 0, 0]
      : [placement.worldX, placement.worldY, placement.worldZ];

  const groupRotation: [number, number, number] =
    viewMode === '360'
      ? [0, 0, 0]
      : [placement.pitchRad, placement.yawRad, placement.rollRad];

  return (
    <>
      <StudioEnvSynchronizer lightingTone={lightingTone} />
      <TelescopicCameraController
        viewMode={viewMode}
        roomPivot={{ x: placement.worldX, y: placement.worldY }}
        targetRoomCamRef={targetRoomCamRef}
        currentRoomCamRef={currentRoomCamRef}
        targetProductCamRef={targetProductCamRef}
        currentProductCamRef={currentProductCamRef}
      />

      <ambientLight intensity={viewMode === '360' ? 0.85 : 0.74} color={keyLightColor} />
      <directionalLight
        position={[3.4, 4.2, 5.4]}
        intensity={1.38}
        color={keyLightColor}
        castShadow
      />
      <directionalLight position={[-3.2, 2.0, -3.8]} intensity={0.75} color="#DCE8F5" />
      <directionalLight position={[0, -2.5, 2.5]} intensity={0.28} color="#F0F4F8" />

      <PhotographedRoomStage
        imageAsset={imageAsset}
        roomW={placement.roomWorldW}
        roomH={placement.roomWorldH}
        visible={viewMode === 'room'}
      />

      <group
        ref={assemblyGroupRef}
        position={groupPosition}
        rotation={groupRotation}
        name="tavic-world-anchor"
      >
        <TelescopicSlidingModel
          layout={layout}
          state={telescopicState}
          lightingTone={lightingTone}
          showFloorContactShadow={viewMode === '360'}
        />

        {viewMode === '360' && (
          <mesh
            position={[0, -activeOpeningHeight * 0.5 - 0.025, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <circleGeometry args={[Math.max(1.8, activeOpeningWidth * 0.76), 48]} />
            <meshBasicMaterial color="#CBD5E1" transparent opacity={0.32} depthWrite={false} />
          </mesh>
        )}
      </group>
    </>
  );
};

export const TProTelescopicScene3D: React.FC<TProTelescopicScene3DProps> = ({
  imageAsset,
  selectionRegion,
  alignment,
  isEditingCorners,
  onChangeAlignment,
  telescopicState,
  lightingTone,
  orbitResetSignal,
  viewMode = 'room',
  showOriginalReference = false,
  roomPreset = null,
  orbitPreset = null,
  onStateReport,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const assemblyGroupRef = useRef<THREE.Group | null>(null);
  const cameraOutRef = useRef<THREE.Camera | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());

  const [viewportSize, setViewportSize] = useState({ width: 390, height: 520 });
  const [slideProgress, setSlideProgress] = useState(0);
  const [gestureTarget, setGestureTarget] = useState<TelescopicGestureTarget>('none');
  const [telemetry, setTelemetry] = useState({
    roomYawDeg: 0,
    roomPitchDeg: 0,
    roomZoom: 1,
    roomPanX: 0,
    roomPanY: 0,
    productYawDeg: 0,
    productPitchDeg: 0,
    productZoom: 1,
  });

  const targetRoomCamRef = useRef<OrbitState>({ yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 });
  const currentRoomCamRef = useRef<OrbitState>({ yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 });
  const targetProductCamRef = useRef<OrbitState>({ yaw: 0, pitch: 0.04, zoom: 1, panX: 0, panY: 0 });
  const currentProductCamRef = useRef<OrbitState>({ yaw: 0, pitch: 0.04, zoom: 1, panX: 0, panY: 0 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; cx: number; cy: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    sync();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(sync);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  const syncTelemetryFromTargets = () => {
    const r = targetRoomCamRef.current;
    const p = targetProductCamRef.current;
    setTelemetry({
      roomYawDeg: Math.round((r.yaw * 180) / Math.PI),
      roomPitchDeg: Math.round((r.pitch * 180) / Math.PI),
      roomZoom: Number(r.zoom.toFixed(2)),
      roomPanX: Number(r.panX.toFixed(2)),
      roomPanY: Number(r.panY.toFixed(2)),
      productYawDeg: Math.round((p.yaw * 180) / Math.PI),
      productPitchDeg: Math.round((p.pitch * 180) / Math.PI),
      productZoom: Number(p.zoom.toFixed(2)),
    });
  };

  // Snap Room camera cleanly back to front when editing corner handles
  useEffect(() => {
    if (isEditingCorners) {
      targetRoomCamRef.current = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };
      currentRoomCamRef.current = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };
      syncTelemetryFromTargets();
    }
  }, [isEditingCorners]);

  // Reset active mode camera on reset signal
  useEffect(() => {
    if (orbitResetSignal === 0) return;
    if (viewMode === '360') {
      targetProductCamRef.current = { yaw: 0, pitch: 0.04, zoom: 1, panX: 0, panY: 0 };
    } else {
      targetRoomCamRef.current = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };
    }
    syncTelemetryFromTargets();
  }, [orbitResetSignal, viewMode]);

  useEffect(() => {
    if (!roomPreset) return;
    targetRoomCamRef.current = clampRoomViewOrbit(
      {
        yaw: (roomPreset.yawDeg * Math.PI) / 180,
        pitch: (roomPreset.pitchDeg * Math.PI) / 180,
        zoom: roomPreset.zoom,
        panX: roomPreset.panX,
        panY: roomPreset.panY,
      },
      targetRoomCamRef.current
    );
    syncTelemetryFromTargets();
  }, [roomPreset]);

  useEffect(() => {
    if (!orbitPreset) return;
    targetProductCamRef.current = clampProductOrbit(
      {
        yaw: (orbitPreset.yawDeg * Math.PI) / 180,
        pitch: (orbitPreset.pitchDeg * Math.PI) / 180,
        zoom: orbitPreset.zoom,
      },
      targetProductCamRef.current
    );
    syncTelemetryFromTargets();
  }, [orbitPreset]);

  useEffect(() => {
    setSlideProgress((p) => clamp(p, 0, 1));
  }, [telescopicState.configId]);

  const placement = useMemo(
    () =>
      solveWallPlanePlacement(
        viewportSize.width,
        viewportSize.height,
        imageAsset,
        alignment,
        selectionRegion,
        {
          widthMm: telescopicState.opening.widthMm,
          heightMm: telescopicState.opening.heightMm,
        }
      ),
    [
      alignment,
      imageAsset,
      selectionRegion,
      telescopicState.opening.heightMm,
      telescopicState.opening.widthMm,
      viewportSize.height,
      viewportSize.width,
    ]
  );

  const dragLayout = useMemo(() => {
    const aspect =
      telescopicState.opening.widthMm / Math.max(1200, telescopicState.opening.heightMm);
    const w = viewMode === '360' ? clamp(2.65 * aspect, 1.55, 3.85) : placement.doorWidth;
    const h = viewMode === '360' ? 2.65 : placement.doorHeight;
    return computeTelescopicAssemblyLayout({
      configId: telescopicState.configId,
      duty: telescopicState.duty,
      openingWidthWorld: w,
      openingHeightWorld: h,
      openingHeightMm: telescopicState.opening.heightMm,
      handleSide: telescopicState.opening.handleSide,
      openProgress: slideProgress,
    });
  }, [
    placement.doorHeight,
    placement.doorWidth,
    slideProgress,
    telescopicState.configId,
    telescopicState.duty,
    telescopicState.opening.handleSide,
    telescopicState.opening.heightMm,
    telescopicState.opening.widthMm,
    viewMode,
  ]);

  useEffect(() => {
    onStateReport?.({
      openPercent: Math.round(slideProgress * 100),
      ...telemetry,
    });
  }, [onStateReport, slideProgress, telemetry]);

  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    target: TelescopicGestureTarget;
    panelIndex: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    target: 'none',
    panelIndex: -1,
  });

  const cornerDragRef = useRef<DoorCornerKey | null>(null);

  const hitTestTelescopicPanel = (
    clientX: number,
    clientY: number
  ): { panelIndex: number; role: 'fixed' | 'sliding' } | null => {
    const el = containerRef.current;
    const cam = cameraOutRef.current;
    const grp = assemblyGroupRef.current;
    if (!el || !cam || !grp) return null;

    const rect = el.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    raycasterRef.current.setFromCamera(ndc, cam);
    const hits = raycasterRef.current.intersectObjects(grp.children, true);

    for (const hit of hits) {
      let node: THREE.Object3D | null = hit.object;
      while (node && node !== grp) {
        const ud = node.userData as {
          telescopicRole?: 'fixed' | 'sliding';
          panelIndex?: number;
        };
        if (ud && typeof ud.panelIndex === 'number' && ud.telescopicRole) {
          return { panelIndex: ud.panelIndex, role: ud.telescopicRole };
        }
        node = node.parent;
      }
    }
    return null;
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditingCorners || showOriginalReference) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchRef.current = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        cx: (pts[0].x + pts[1].x) * 0.5,
        cy: (pts[0].y + pts[1].y) * 0.5,
      };
      return;
    }

    const hit = hitTestTelescopicPanel(e.clientX, e.clientY);
    let target: TelescopicGestureTarget;
    if (hit?.role === 'sliding') {
      target = 'telescopic-slide';
    } else if (hit?.role === 'fixed') {
      target = viewMode === '360' ? 'product-360' : 'fixed-panel';
    } else {
      target = viewMode === '360' ? 'product-360' : 'room-camera';
    }

    pointerStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      target,
      panelIndex: hit?.panelIndex ?? -1,
    };
    setGestureTarget(target);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Multi-touch Pinch-to-Zoom & 2-Finger Pan in Room 3D or 360° Product View
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const cx = (pts[0].x + pts[1].x) * 0.5;
      const cy = (pts[0].y + pts[1].y) * 0.5;
      if (pinchRef.current && pinchRef.current.dist > 8) {
        const ratio = dist / pinchRef.current.dist;
        const dcx = cx - pinchRef.current.cx;
        const dcy = cy - pinchRef.current.cy;
        if (viewMode === '360') {
          targetProductCamRef.current = clampProductOrbit(
            { zoom: targetProductCamRef.current.zoom * ratio },
            targetProductCamRef.current
          );
        } else {
          targetRoomCamRef.current = clampRoomViewOrbit(
            {
              zoom: targetRoomCamRef.current.zoom * ratio,
              panX: targetRoomCamRef.current.panX - dcx * 0.005,
              panY: targetRoomCamRef.current.panY + dcy * 0.005,
            },
            targetRoomCamRef.current
          );
        }
        syncTelemetryFromTargets();
      }
      pinchRef.current = { dist, cx, cy };
      return;
    }

    const ps = pointerStateRef.current;
    if (!ps.active || ps.pointerId !== e.pointerId) return;

    const dx = e.clientX - ps.lastX;
    const dy = e.clientY - ps.lastY;
    ps.lastX = e.clientX;
    ps.lastY = e.clientY;

    const totalMove = Math.hypot(e.clientX - ps.startX, e.clientY - ps.startY);
    if (totalMove < 4) return;

    if (ps.target === 'telescopic-slide' && ps.panelIndex >= 0) {
      const panel = dragLayout.panels[ps.panelIndex];
      if (!panel || panel.role === 'fixed') return;
      const travelSpan = panel.maxOpenCenterX - panel.closedCenterX;
      if (Math.abs(travelSpan) < 1e-4) return;

      const camHalfH =
        TELESCOPIC_CAMERA_Z *
        Math.tan(((TELESCOPIC_CAMERA_FOV_DEG * Math.PI) / 180) * 0.5);
      const camHalfW =
        camHalfH * (viewportSize.width / Math.max(1, viewportSize.height));
      const activeZoom =
        viewMode === '360'
          ? Math.max(0.65, targetProductCamRef.current.zoom)
          : Math.max(0.72, targetRoomCamRef.current.zoom);
      const worldPerPx = (camHalfW * 2) / (Math.max(1, viewportSize.width) * activeZoom);

      const activeYaw =
        viewMode === '360'
          ? targetProductCamRef.current.yaw
          : placement.yawRad - targetRoomCamRef.current.yaw;
      const cosFactor = Math.cos(activeYaw);
      const effSign = Math.abs(cosFactor) < 0.2 ? (cosFactor >= 0 ? 0.2 : -0.2) : cosFactor;
      const worldDeltaX = (dx * worldPerPx) / effSign;

      setSlideProgress((prev) => clamp(prev + worldDeltaX / travelSpan, 0, 1));
      return;
    }

    if (ps.target === 'room-camera' && viewMode === 'room') {
      targetRoomCamRef.current = clampRoomViewOrbit(
        {
          yaw: targetRoomCamRef.current.yaw - dx * 0.0085,
          pitch: targetRoomCamRef.current.pitch + dy * 0.006,
        },
        targetRoomCamRef.current
      );
      syncTelemetryFromTargets();
      return;
    }

    if (ps.target === 'product-360' && viewMode === '360') {
      targetProductCamRef.current = clampProductOrbit(
        {
          yaw: targetProductCamRef.current.yaw - dx * 0.011,
          pitch: targetProductCamRef.current.pitch + dy * 0.0085,
        },
        targetProductCamRef.current
      );
      syncTelemetryFromTargets();
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    const ps = pointerStateRef.current;
    if (ps.pointerId === e.pointerId) {
      ps.active = false;
      ps.pointerId = -1;
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (viewMode === '360') {
      targetProductCamRef.current = clampProductOrbit(
        { zoom: targetProductCamRef.current.zoom - e.deltaY * 0.0011 },
        targetProductCamRef.current
      );
    } else {
      targetRoomCamRef.current = clampRoomViewOrbit(
        { zoom: targetRoomCamRef.current.zoom - e.deltaY * 0.0011 },
        targetRoomCamRef.current
      );
    }
    syncTelemetryFromTargets();
  };

  const handleCornerPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const activeCorner = cornerDragRef.current;
    if (!activeCorner || !alignment) return;
    const rect = placement.drawnRect;
    if (rect.width <= 1 || rect.height <= 1) return;
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return;

    const nx = (e.clientX - containerRect.left - rect.left) / rect.width;
    const ny = (e.clientY - containerRect.top - rect.top) / rect.height;
    onChangeAlignment(updateAlignmentCorner(alignment, activeCorner, { x: nx, y: ny }));
  };

  return (
    <div
      ref={containerRef}
      data-testid="tpro-3d-viewport"
      data-system-type="telescopic-sliding"
      data-view-mode={viewMode}
      data-reconstructed-preview={viewMode === 'room' && !showOriginalReference ? 'true' : 'false'}
      data-gesture-target={gestureTarget}
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
      onWheel={handleWheel}
      className={`relative w-full h-full overflow-hidden select-none touch-none ${
        viewMode === '360'
          ? 'bg-gradient-to-b from-[#F4F7FB] via-[#FFFFFF] to-[#EBF0F6]'
          : 'bg-gradient-to-b from-[#ECEEF3] to-[#DCE0E8]'
      }`}
    >
      {/* PERSPECTIVE-AWARE 3D ROOM + TRANSPARENT OPTICAL TAVIC PRODUCT CANVAS */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0, 0, TELESCOPIC_CAMERA_Z],
          fov: TELESCOPIC_CAMERA_FOV_DEG,
          near: 0.05,
          far: 60,
        }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          background: 'transparent',
        }}
      >
        <TelescopicSceneContent
          viewMode={viewMode}
          imageAsset={imageAsset}
          placement={placement}
          telescopicState={telescopicState}
          lightingTone={lightingTone}
          slideProgress={slideProgress}
          targetRoomCamRef={targetRoomCamRef}
          currentRoomCamRef={currentRoomCamRef}
          targetProductCamRef={targetProductCamRef}
          currentProductCamRef={currentProductCamRef}
          assemblyGroupRef={assemblyGroupRef}
          cameraOutRef={cameraOutRef}
        />
      </Canvas>

      {/* UNMODIFIED ORIGINAL PHOTOGRAPH REFERENCE OVERLAY (On-Demand Compare Only) */}
      {viewMode === 'room' && showOriginalReference && (
        <img
          src={imageAsset.dataUrl}
          alt=""
          draggable={false}
          data-testid="tpro-original-reference-overlay"
          className="absolute pointer-events-none select-none z-10"
          style={{
            left: `${placement.drawnRect.left}px`,
            top: `${placement.drawnRect.top}px`,
            width: `${placement.drawnRect.width}px`,
            height: `${placement.drawnRect.height}px`,
          }}
        />
      )}

      {/* INTERACTIVE 4-CORNER PERSPECTIVE ADJUSTMENT OVERLAY (Zero Text Inside Viewport) */}
      {viewMode === 'room' && !showOriginalReference && isEditingCorners && alignment && (
        <svg
          data-testid="tpro-corner-adjust-overlay"
          className="absolute inset-0 w-full h-full z-20 touch-none"
          onPointerMove={handleCornerPointerMove}
          onPointerUp={() => {
            cornerDragRef.current = null;
          }}
          onPointerCancel={() => {
            cornerDragRef.current = null;
          }}
        >
          <polygon
            points={`${placement.pixelCorners.tl.x},${placement.pixelCorners.tl.y} ${placement.pixelCorners.tr.x},${placement.pixelCorners.tr.y} ${placement.pixelCorners.br.x},${placement.pixelCorners.br.y} ${placement.pixelCorners.bl.x},${placement.pixelCorners.bl.y}`}
            fill="rgba(0, 113, 227, 0.08)"
            stroke="#0071E3"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          {(['tl', 'tr', 'br', 'bl'] as const).map((cid) => {
            const pt = placement.pixelCorners[cid];
            return (
              <circle
                key={cid}
                data-testid={`tpro-corner-handle-${cid}`}
                cx={pt.x}
                cy={pt.y}
                r={12}
                fill="#FFFFFF"
                stroke="#0071E3"
                strokeWidth={3}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  cornerDragRef.current = cid;
                  (e.currentTarget as SVGCircleElement).setPointerCapture?.(e.pointerId);
                }}
              />
            );
          })}
        </svg>
      )}
    </div>
  );
};
