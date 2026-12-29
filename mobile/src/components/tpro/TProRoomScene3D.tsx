import React, { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TProAluminiumDoor3D } from './TProAluminiumDoor3D';
import type { TProDoorGeometrySpec } from './tproDoorGeometry';
import type {
  TProRoomImageAsset,
  TProSelectionRegion,
} from './tproTypes';

export interface TProRoomScene3DProps {
  imageAsset: TProRoomImageAsset;
  selectionRegion: TProSelectionRegion;
  doorSpec: Omit<TProDoorGeometrySpec, 'width' | 'height' | 'depth'>;
  isDoorOpen: boolean;
  onToggleDoor: () => void;
  lightingTone?: 'warm' | 'neutral' | 'cool';
  orbitResetSignal?: number;
  onOrbitStateChange?: (state: { yawDeg: number; zoom: number }) => void;
}

interface OrbitState {
  yaw: number;
  pitch: number;
  zoom: number;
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

const CAMERA_Z = 6;
const CAMERA_FOV = 40;
const PRODUCT_BASE_Z = 0.08;

interface ProjectedDoorPlacement {
  imgX: number;
  imgY: number;
  imgW: number;
  imgH: number;
  worldX: number;
  worldY: number;
  doorWidth: number;
  doorHeight: number;
}

function computeDoorProjection(
  viewportW: number,
  viewportH: number,
  imageAsset: TProRoomImageAsset,
  selection: TProSelectionRegion
): ProjectedDoorPlacement {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const naturalW = Math.max(1, imageAsset.width);
  const naturalH = Math.max(1, imageAsset.height);

  const scale = Math.min(safeW / naturalW, safeH / naturalH);
  const imgW = naturalW * scale;
  const imgH = naturalH * scale;
  const imgX = (safeW - imgW) / 2;
  const imgY = (safeH - imgH) / 2;

  const visibleH = 2 * CAMERA_Z * Math.tan((CAMERA_FOV * Math.PI) / 360);
  const visibleW = visibleH * (safeW / safeH);

  const bounds = selection.bounds;
  const px = imgX + (bounds.x + bounds.width / 2) * imgW;
  const py = imgY + (bounds.y + bounds.height / 2) * imgH;

  const perspectiveComp = CAMERA_Z / (CAMERA_Z - PRODUCT_BASE_Z);
  const worldX = ((px / safeW - 0.5) * visibleW) / perspectiveComp;
  const worldY = ((0.5 - py / safeH) * visibleH) / perspectiveComp;
  const doorWidth = (((bounds.width * imgW) / safeW) * visibleW) / perspectiveComp;
  const doorHeight = (((bounds.height * imgH) / safeH) * visibleH) / perspectiveComp;

  return {
    imgX,
    imgY,
    imgW,
    imgH,
    worldX,
    worldY,
    doorWidth: Math.max(0.45, doorWidth),
    doorHeight: Math.max(0.75, doorHeight),
  };
}

function RoomStationaryLights({
  tone,
  shadowX,
  shadowY,
  doorWidth,
}: {
  tone: 'warm' | 'neutral' | 'cool';
  shadowX: number;
  shadowY: number;
  doorWidth: number;
}) {
  const keyColor =
    tone === 'warm' ? '#FFF4E6' : tone === 'cool' ? '#EEF6FF' : '#FFFFFF';
  const fillColor = tone === 'warm' ? '#FFE8CC' : '#DCEBFF';

  return (
    <group name="room-fixed-group">
      <ambientLight intensity={0.78} color={keyColor} />
      <hemisphereLight args={[keyColor, '#D4D6DC', 0.65]} />
      <directionalLight
        position={[2.4, 3.8, 5.2]}
        intensity={1.35}
        color={keyColor}
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
      />
      <directionalLight position={[-3.0, 1.8, 3.4]} intensity={0.55} color={fillColor} />
      <pointLight position={[0, -0.5, 2.5]} intensity={0.35} color="#FFFFFF" />

      {/* Grounded threshold shadow receiver aligned cleanly under doorway */}
      <mesh
        position={[shadowX, shadowY - 0.015, -0.02]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        name="room-floor-shadow-receiver"
      >
        <planeGeometry args={[doorWidth * 1.45, doorWidth * 0.9]} />
        <shadowMaterial transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

function InteractiveProductRig({
  projection,
  targetOrbitRef,
  doorSpec,
  isDoorOpen,
  onToggleDoor,
}: {
  projection: ProjectedDoorPlacement;
  targetOrbitRef: React.MutableRefObject<OrbitState>;
  doorSpec: Omit<TProDoorGeometrySpec, 'width' | 'height' | 'depth'>;
  isDoorOpen: boolean;
  onToggleDoor: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const currentOrbitRef = useRef<OrbitState>({ yaw: 0, pitch: 0, zoom: 1 });

  const fullSpec: TProDoorGeometrySpec = useMemo(
    () => ({
      ...doorSpec,
      width: projection.doorWidth,
      height: projection.doorHeight,
      depth: Math.max(0.065, Math.min(0.14, projection.doorWidth * 0.11)),
    }),
    [doorSpec, projection.doorHeight, projection.doorWidth]
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const cur = currentOrbitRef.current;
    const tgt = targetOrbitRef.current;

    cur.yaw = THREE.MathUtils.damp(cur.yaw, tgt.yaw, 9, dt);
    cur.pitch = THREE.MathUtils.damp(cur.pitch, tgt.pitch, 9, dt);
    cur.zoom = THREE.MathUtils.damp(cur.zoom, tgt.zoom, 9, dt);

    if (groupRef.current) {
      groupRef.current.rotation.y = cur.yaw;
      groupRef.current.rotation.x = cur.pitch;
      groupRef.current.scale.setScalar(cur.zoom);
      // Slight +Z clearance when zoomed or rotated so side edges never intersect opening wall
      const rotForward = Math.abs(Math.sin(cur.yaw)) * projection.doorWidth * 0.24 * cur.zoom;
      const zoomForward = Math.max(0, cur.zoom - 1) * 0.55;
      groupRef.current.position.set(
        projection.worldX,
        projection.worldY,
        PRODUCT_BASE_Z + rotForward + zoomForward
      );
    }
  });

  return (
    <group
      ref={groupRef}
      position={[projection.worldX, projection.worldY, PRODUCT_BASE_Z]}
      name="product-interactive-group"
    >
      <TProAluminiumDoor3D
        spec={fullSpec}
        isOpen={isDoorOpen}
        onToggleOpen={onToggleDoor}
      />
    </group>
  );
}

export const TProRoomScene3D: React.FC<TProRoomScene3DProps> = ({
  imageAsset,
  selectionRegion,
  doorSpec,
  isDoorOpen,
  onToggleDoor,
  lightingTone = 'neutral',
  orbitResetSignal = 0,
  onOrbitStateChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 390, height: 500 });
  const targetOrbitRef = useRef<OrbitState>({ yaw: 0, pitch: 0, zoom: 1 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (orbitResetSignal > 0) {
      targetOrbitRef.current = { yaw: 0, pitch: 0, zoom: 1 };
      onOrbitStateChange?.({ yawDeg: 0, zoom: 1 });
    }
  }, [onOrbitStateChange, orbitResetSignal]);

  const notifyOrbit = () => {
    if (!onOrbitStateChange) return;
    const normDeg = Math.round(
      (((targetOrbitRef.current.yaw * 180) / Math.PI) % 360 + 360) % 360
    );
    onOrbitStateChange({
      yawDeg: normDeg,
      zoom: Number(targetOrbitRef.current.zoom.toFixed(2)),
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      lastPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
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
        targetOrbitRef.current.zoom = THREE.MathUtils.clamp(
          targetOrbitRef.current.zoom * ratio,
          0.78,
          1.95
        );
        notifyOrbit();
      }
      lastPinchDistRef.current = dist;
      return;
    }

    if (pointersRef.current.size === 1) {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      // Full unbounded 360-degree product-only yaw rotation
      targetOrbitRef.current.yaw += dx * 0.012;
      targetOrbitRef.current.pitch = THREE.MathUtils.clamp(
        targetOrbitRef.current.pitch + dy * 0.004,
        -0.34,
        0.34
      );
      notifyOrbit();
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      lastPinchDistRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const deltaScale = e.deltaY < 0 ? 1.06 : 0.94;
    targetOrbitRef.current.zoom = THREE.MathUtils.clamp(
      targetOrbitRef.current.zoom * deltaScale,
      0.78,
      1.95
    );
    notifyOrbit();
  };

  const projection = useMemo(
    () =>
      computeDoorProjection(
        viewportSize.width,
        viewportSize.height,
        imageAsset,
        selectionRegion
      ),
    [imageAsset, selectionRegion, viewportSize.height, viewportSize.width]
  );

  const polygonPointsAttr = useMemo(() => {
    const poly =
      selectionRegion.polygon.length >= 3
        ? selectionRegion.polygon
        : [
            { x: selectionRegion.bounds.x, y: selectionRegion.bounds.y },
            {
              x: selectionRegion.bounds.x + selectionRegion.bounds.width,
              y: selectionRegion.bounds.y,
            },
            {
              x: selectionRegion.bounds.x + selectionRegion.bounds.width,
              y: selectionRegion.bounds.y + selectionRegion.bounds.height,
            },
            {
              x: selectionRegion.bounds.x,
              y: selectionRegion.bounds.y + selectionRegion.bounds.height,
            },
          ];
    return poly
      .map((pt) => `${(pt.x * 1000).toFixed(1)},${(pt.y * 1000).toFixed(1)}`)
      .join(' ');
  }, [selectionRegion.bounds, selectionRegion.polygon]);

  const cssFallback = (
    <div
      className="absolute flex items-center justify-center"
      style={{
        left: projection.imgX + selectionRegion.bounds.x * projection.imgW,
        top: projection.imgY + selectionRegion.bounds.y * projection.imgH,
        width: selectionRegion.bounds.width * projection.imgW,
        height: selectionRegion.bounds.height * projection.imgH,
      }}
      onClick={onToggleDoor}
      data-testid="tpro-webgl-fallback-door"
    >
      <div
        className="w-full h-full border-[5px] relative overflow-hidden"
        style={{
          borderColor: doorSpec.profileColorHex,
          backgroundColor: 'rgba(18, 22, 28, 0.45)',
        }}
      >
        <div
          className="w-full h-full transition-transform duration-500"
          style={{
            transformOrigin:
              doorSpec.mechanism === 'sliding'
                ? 'center'
                : doorSpec.hingeSide === 'left'
                ? 'left center'
                : 'right center',
            transform: isDoorOpen
              ? doorSpec.mechanism === 'sliding'
                ? 'translateX(-42%)'
                : 'perspective(650px) rotateY(-58deg)'
              : 'none',
            backgroundColor: doorSpec.glassColorHex,
            opacity: doorSpec.glassOpacity,
          }}
        />
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[#111317] select-none"
      style={{ touchAction: 'none' }}
      data-testid="tpro-3d-viewport"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onWheel={handleWheel}
    >
      {/* STATIONARY ORIGINAL ROOM LAYER (never moves, scales, or rotates) */}
      <img
        src={imageAsset.dataUrl}
        alt=""
        draggable={false}
        className="absolute pointer-events-none select-none object-fill"
        data-testid="tpro-stationary-room-img"
        style={{
          left: projection.imgX,
          top: projection.imgY,
          width: projection.imgW,
          height: projection.imgH,
        }}
      />

      {/* MASKED RECESS ONLY INSIDE SELECTED INSTALLATION POLYGON */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="absolute pointer-events-none"
        style={{
          left: projection.imgX,
          top: projection.imgY,
          width: projection.imgW,
          height: projection.imgH,
        }}
      >
        <polygon points={polygonPointsAttr} fill="rgba(16, 20, 26, 0.84)" />
      </svg>

      {/* INTERACTIVE 3D DOOR VIEWPORT (FIXED ROOM CAMERA + PRODUCT-ONLY ORBIT) */}
      <SceneErrorBoundary fallback={cssFallback}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          camera={{ position: [0, 0, CAMERA_Z], fov: CAMERA_FOV, near: 0.1, far: 40 }}
          className="absolute inset-0 w-full h-full"
        >
          <Suspense fallback={null}>
            <RoomStationaryLights
              tone={lightingTone}
              shadowX={projection.worldX}
              shadowY={projection.worldY - projection.doorHeight / 2}
              doorWidth={projection.doorWidth}
            />
            <InteractiveProductRig
              projection={projection}
              targetOrbitRef={targetOrbitRef}
              doorSpec={doorSpec}
              isDoorOpen={isDoorOpen}
              onToggleDoor={onToggleDoor}
            />
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
};
