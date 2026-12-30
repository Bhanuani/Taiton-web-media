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
  | 'room-locked'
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
  orbitPreset?: {
    yawDeg: number;
    pitchDeg: number;
    zoom: number;
    seq: number;
  } | null;
  onStateReport?: (report: {
    openPercent: number;
    roomYawDeg: number;
    roomZoom: number;
    productYawDeg: number;
    productPitchDeg: number;
    productZoom: number;
  }) => void;
}

interface OrbitState {
  yaw: number;
  pitch: number;
  zoom: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clampProductOrbit(next: Partial<OrbitState>, cur: OrbitState): OrbitState {
  return {
    yaw: next.yaw ?? cur.yaw,
    pitch: clamp(next.pitch ?? cur.pitch, -0.62, 0.62),
    zoom: clamp(next.zoom ?? cur.zoom, 0.65, 2.35),
  };
}

/**
 * Syncs procedural indoor PMREM studio lighting into the Three.js scene so metallic PVD/anodized
 * profiles and architectural glass catch realistic specular highlights without background washing.
 */
const StudioEnvSynchronizer: React.FC<{
  lightingTone: 'warm' | 'cool' | 'neutral';
  viewMode: 'room' | '360';
}> = ({ lightingTone, viewMode }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    gl.setClearColor(0x000000, viewMode === '360' ? 0 : 0);
    scene.background = null;
    const envTex = buildArchitecturalStudioEnvMap(gl, lightingTone);
    if (envTex) {
      scene.environment = envTex;
    }
    return () => {
      scene.environment = null;
      envTex?.dispose();
    };
  }, [gl, lightingTone, scene, viewMode]);

  return null;
};

/**
 * Camera controller:
 * - In 'room' mode: strictly locks camera at (0, 0, TELESCOPIC_CAMERA_Z) looking at origin so
 *   3D product coordinates match the locked pixel photograph 1:1 with zero parallax drift.
 * - In '360' mode: smoothly orbits around the centered isolated TAVIC product across 360°.
 */
const TelescopicCameraController: React.FC<{
  viewMode: 'room' | '360';
  targetOrbitRef: React.MutableRefObject<OrbitState>;
  currentOrbitRef: React.MutableRefObject<OrbitState>;
  onOrbitTick?: (yaw: number, pitch: number, zoom: number) => void;
}> = ({ viewMode, targetOrbitRef, currentOrbitRef, onOrbitTick }) => {
  const { camera } = useThree();
  const lastReportRef = useRef({ yaw: 0, pitch: 0, zoom: 1 });

  useFrame((_, rawDelta) => {
    if (viewMode === 'room') {
      camera.position.set(0, 0, TELESCOPIC_CAMERA_Z);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      return;
    }

    const alpha = Math.min(1, Math.max(0.08, rawDelta * 12));
    const cur = currentOrbitRef.current;
    const tgt = targetOrbitRef.current;
    cur.yaw += (tgt.yaw - cur.yaw) * alpha;
    cur.pitch += (tgt.pitch - cur.pitch) * alpha;
    cur.zoom += (tgt.zoom - cur.zoom) * alpha;

    const radius = TELESCOPIC_CAMERA_Z / Math.max(0.65, cur.zoom);
    const cosPitch = Math.cos(cur.pitch);
    const cx = Math.sin(cur.yaw) * cosPitch * radius;
    const cy = Math.sin(cur.pitch) * radius * 0.85;
    const cz = Math.cos(cur.yaw) * cosPitch * radius;

    camera.position.set(cx, cy, cz);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    if (
      onOrbitTick &&
      (Math.abs(cur.yaw - lastReportRef.current.yaw) > 0.015 ||
        Math.abs(cur.pitch - lastReportRef.current.pitch) > 0.015 ||
        Math.abs(cur.zoom - lastReportRef.current.zoom) > 0.015)
    ) {
      lastReportRef.current = { ...cur };
      onOrbitTick(cur.yaw, cur.pitch, cur.zoom);
    }
  });

  return null;
};

/**
 * Raycasts screen pointer coordinates into the TAVIC 3D assembly to determine whether the user
 * touched a Sliding leaf, Fixed panel, or outside area cleanly on both touch and desktop.
 */
const TelescopicSceneContent: React.FC<{
  viewMode: 'room' | '360';
  placement: ReturnType<typeof solveWallPlanePlacement>;
  telescopicState: TelescopicSystemState;
  lightingTone: 'warm' | 'cool' | 'neutral';
  slideProgress: number;
  targetOrbitRef: React.MutableRefObject<OrbitState>;
  currentOrbitRef: React.MutableRefObject<OrbitState>;
  assemblyGroupRef: React.MutableRefObject<THREE.Group | null>;
  cameraOutRef: React.MutableRefObject<THREE.Camera | null>;
  onOrbitTick: (yaw: number, pitch: number, zoom: number) => void;
}> = ({
  viewMode,
  placement,
  telescopicState,
  lightingTone,
  slideProgress,
  targetOrbitRef,
  currentOrbitRef,
  assemblyGroupRef,
  cameraOutRef,
  onOrbitTick,
}) => {
  const { camera } = useThree();
  cameraOutRef.current = camera;

  // In 360° Product View, normalize display size to showcase height cleanly at origin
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
      <StudioEnvSynchronizer lightingTone={lightingTone} viewMode={viewMode} />
      <TelescopicCameraController
        viewMode={viewMode}
        targetOrbitRef={targetOrbitRef}
        currentOrbitRef={currentOrbitRef}
        onOrbitTick={onOrbitTick}
      />

      {/* Calibrated architectural lighting (soft ambient + crisp key light + rim light for edge bevels) */}
      <ambientLight intensity={viewMode === '360' ? 0.85 : 0.72} color={keyLightColor} />
      <directionalLight
        position={[3.4, 4.2, 5.4]}
        intensity={1.35}
        color={keyLightColor}
        castShadow
      />
      <directionalLight
        position={[-3.2, 2.0, -3.8]}
        intensity={0.75}
        color="#DCE8F5"
      />
      <directionalLight
        position={[0, -2.5, 2.5]}
        intensity={0.28}
        color="#F0F4F8"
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
            <meshBasicMaterial
              color="#CBD5E1"
              transparent
              opacity={0.32}
              depthWrite={false}
            />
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
  const [orbitTelemetry, setOrbitTelemetry] = useState({
    yawDeg: 0,
    pitchDeg: 0,
    zoom: 1,
  });

  const targetOrbitRef = useRef<OrbitState>({ yaw: 0, pitch: 0.04, zoom: 1 });
  const currentOrbitRef = useRef<OrbitState>({ yaw: 0, pitch: 0.04, zoom: 1 });

  // Measure actual CSS container size so DOM photo and 3D camera align 1:1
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

  // Apply explicit reset signal or preset camera angles in 360° Product View
  useEffect(() => {
    if (orbitResetSignal === 0) return;
    targetOrbitRef.current = { yaw: 0, pitch: 0.04, zoom: 1 };
    setOrbitTelemetry({ yawDeg: 0, pitchDeg: 2, zoom: 1 });
  }, [orbitResetSignal]);

  useEffect(() => {
    if (!orbitPreset) return;
    const next = clampProductOrbit(
      {
        yaw: (orbitPreset.yawDeg * Math.PI) / 180,
        pitch: (orbitPreset.pitchDeg * Math.PI) / 180,
        zoom: orbitPreset.zoom,
      },
      targetOrbitRef.current
    );
    targetOrbitRef.current = next;
    setOrbitTelemetry({
      yawDeg: Math.round((next.yaw * 180) / Math.PI),
      pitchDeg: Math.round((next.pitch * 180) / Math.PI),
      zoom: Number(next.zoom.toFixed(2)),
    });
  }, [orbitPreset]);

  // Reset slide progress cleanly if config switches and panels would overflow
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

  // Compute live layout on host as well for exact slide displacement math during drag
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

  // Notify studio modal of live slide & 360° telemetry
  useEffect(() => {
    onStateReport?.({
      openPercent: Math.round(slideProgress * 100),
      roomYawDeg: 0,
      roomZoom: 1,
      productYawDeg: orbitTelemetry.yawDeg,
      productPitchDeg: orbitTelemetry.pitchDeg,
      productZoom: orbitTelemetry.zoom,
    });
  }, [onStateReport, orbitTelemetry, slideProgress]);

  // Pointer interaction state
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

  // Corner edit drag state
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
    if (isEditingCorners) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const hit = hitTestTelescopicPanel(e.clientX, e.clientY);
    let target: TelescopicGestureTarget;
    if (hit?.role === 'sliding') {
      target = 'telescopic-slide';
    } else if (hit?.role === 'fixed') {
      target = viewMode === '360' ? 'product-360' : 'fixed-panel';
    } else {
      target = viewMode === '360' ? 'product-360' : 'room-locked';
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
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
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

      // Convert horizontal CSS pixel drag to world-X displacement along door plane
      const camHalfH =
        TELESCOPIC_CAMERA_Z *
        Math.tan(((TELESCOPIC_CAMERA_FOV_DEG * Math.PI) / 180) * 0.5);
      const camHalfW =
        camHalfH * (viewportSize.width / Math.max(1, viewportSize.height));
      const worldPerPx =
        (camHalfW * 2) /
        (Math.max(1, viewportSize.width) *
          (viewMode === '360' ? Math.max(0.65, targetOrbitRef.current.zoom) : 1));

      // Account for viewing angle in 360° mode (flipped horizontal if viewing rear 180°) or wall yaw in room mode
      const activeYaw =
        viewMode === '360' ? targetOrbitRef.current.yaw : placement.yawRad;
      const cosFactor = Math.cos(activeYaw);
      const effSign = Math.abs(cosFactor) < 0.2 ? (cosFactor >= 0 ? 0.2 : -0.2) : cosFactor;
      const worldDeltaX = (dx * worldPerPx) / effSign;

      setSlideProgress((prev) => clamp(prev + worldDeltaX / travelSpan, 0, 1));
      return;
    }

    if (ps.target === 'product-360' && viewMode === '360') {
      const next = clampProductOrbit(
        {
          yaw: targetOrbitRef.current.yaw - dx * 0.011,
          pitch: targetOrbitRef.current.pitch + dy * 0.0085,
        },
        targetOrbitRef.current
      );
      targetOrbitRef.current = next;
      setOrbitTelemetry({
        yawDeg: Math.round((next.yaw * 180) / Math.PI),
        pitchDeg: Math.round((next.pitch * 180) / Math.PI),
        zoom: Number(next.zoom.toFixed(2)),
      });
    }
    // Note: ps.target === 'room-locked' or 'fixed-panel' intentionally keeps room & panels stationary!
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (ps.pointerId === e.pointerId) {
      ps.active = false;
      ps.pointerId = -1;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (viewMode !== '360') return;
    const next = clampProductOrbit(
      { zoom: targetOrbitRef.current.zoom - e.deltaY * 0.0011 },
      targetOrbitRef.current
    );
    targetOrbitRef.current = next;
    setOrbitTelemetry({
      yawDeg: Math.round((next.yaw * 180) / Math.PI),
      pitchDeg: Math.round((next.pitch * 180) / Math.PI),
      zoom: Number(next.zoom.toFixed(2)),
    });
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
      data-gesture-target={gestureTarget}
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
      onWheel={handleWheel}
      className={`relative w-full h-full overflow-hidden select-none touch-none ${
        viewMode === '360'
          ? 'bg-gradient-to-b from-[#F4F7FB] via-[#FFFFFF] to-[#EBF0F6]'
          : 'bg-[#F3F4F6]'
      }`}
    >
      {/* LOCKED ORIGINAL ROOM PHOTOGRAPH — zero blur, zero cutout, zero rotation */}
      {viewMode === 'room' && (
        <img
          src={imageAsset.dataUrl}
          alt=""
          draggable={false}
          data-testid="tpro-locked-room-photo"
          className="absolute pointer-events-none select-none"
          style={{
            left: `${placement.drawnRect.left}px`,
            top: `${placement.drawnRect.top}px`,
            width: `${placement.drawnRect.width}px`,
            height: `${placement.drawnRect.height}px`,
          }}
        />
      )}

      {/* TRANSPARENT WEBGL PRODUCT COMPOSITOR OVERLAY */}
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
          toneMappingExposure: 1.06,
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
          placement={placement}
          telescopicState={telescopicState}
          lightingTone={lightingTone}
          slideProgress={slideProgress}
          targetOrbitRef={targetOrbitRef}
          currentOrbitRef={currentOrbitRef}
          assemblyGroupRef={assemblyGroupRef}
          cameraOutRef={cameraOutRef}
          onOrbitTick={(yaw, pitch, zoom) =>
            setOrbitTelemetry({
              yawDeg: Math.round((yaw * 180) / Math.PI),
              pitchDeg: Math.round((pitch * 180) / Math.PI),
              zoom: Number(zoom.toFixed(2)),
            })
          }
        />
      </Canvas>

      {/* INTERACTIVE 4-CORNER PERSPECTIVE ADJUSTMENT OVERLAY (Room Mode Only, Zero Text) */}
      {viewMode === 'room' && isEditingCorners && alignment && (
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
