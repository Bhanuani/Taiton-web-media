import React, { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  clampRoomCamera,
  isPointerTap,
  type RoomCameraState,
} from '../../aluminium-doors/scene/DoorInteractionController';
import {
  updateAlignmentCorner,
  type DoorCornerKey,
  type TProDoorAlignment,
} from '../../aluminium-doors/utils/doorPerspectiveAligner';
import {
  computeRoomDoorProjection,
  ROOM_PRODUCT_BASE_Z,
  STUDIO_CAMERA_FOV,
  STUDIO_CAMERA_Z,
  type DoorRoomProjection,
} from '../../aluminium-doors/utils/doorPlacement';
import type { TProRoomImageAsset, TProSelectionRegion } from '../../tproTypes';
import {
  buildProceduralRoomSurround,
  type RoomSurroundTextures,
} from '../../utils/roomEnvironmentBuilder';
import {
  applyTelescopicDragDelta,
  computeTelescopicAssemblyLayout,
} from '../engine/telescopicKinematics';
import type { TelescopicSystemState } from '../data/tavicTelescopicTypes';
import { TelescopicSlidingModel } from './TelescopicSlidingModel';

export type TelescopicGestureTarget =
  | 'none'
  | 'room-camera'
  | 'telescopic-slide'
  | 'fixed-panel';

export interface TProTelescopicScene3DProps {
  imageAsset: TProRoomImageAsset;
  selectionRegion: TProSelectionRegion;
  alignment?: TProDoorAlignment | null;
  isEditingCorners?: boolean;
  onChangeAlignment?: (next: TProDoorAlignment) => void;
  telescopicState: TelescopicSystemState;
  lightingTone?: 'warm' | 'neutral' | 'cool';
  orbitResetSignal?: number;
  onStateReport?: (report: {
    openPercent: number;
    roomYawDeg: number;
    roomZoom: number;
    lastGesture: TelescopicGestureTarget;
  }) => void;
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(): void {}
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function RoomSurroundForTelescopic({
  imageAsset,
  projection,
  alignment,
  lightingTone,
  needsOpeningCutout,
}: {
  imageAsset: TProRoomImageAsset;
  projection: DoorRoomProjection;
  alignment?: TProDoorAlignment | null;
  lightingTone: 'warm' | 'neutral' | 'cool';
  needsOpeningCutout: boolean;
}) {
  const [roomTexture, setRoomTexture] = useState<THREE.Texture | null>(null);
  const [surround, setSurround] = useState<RoomSurroundTextures | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeTex: THREE.Texture | null = null;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      activeTex = tex;
      setRoomTexture(tex);
      setSurround(buildProceduralRoomSurround(img));
    };
    img.src = imageAsset.dataUrl;
    return () => {
      cancelled = true;
      activeTex?.dispose();
    };
  }, [imageAsset.dataUrl]);

  useEffect(() => {
    return () => surround?.dispose();
  }, [surround]);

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

  useEffect(() => () => alphaTexture.dispose(), [alphaTexture]);

  useEffect(() => {
    const ctx = alphaCanvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 256);

    if (needsOpeningCutout) {
      const b = projection.alignedBounds;
      const padX = b.width * 0.03;
      const padTop = b.height * 0.02;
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

  if (!roomTexture || !surround) return null;

  return (
    <group name="telescopic-room-360-enclosure">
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

      {needsOpeningCutout && (
        <mesh position={[projection.worldX, projection.worldY, -0.95]}>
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

      <mesh position={[-roomW / 2, 0, roomDepth / 2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[roomDepth, roomH]} />
        <meshBasicMaterial map={surround.leftWall} toneMapped={false} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[roomW / 2, 0, roomDepth / 2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[roomDepth, roomH]} />
        <meshBasicMaterial map={surround.rightWall} toneMapped={false} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, 0, roomDepth]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[roomW, roomH]} />
        <meshBasicMaterial map={surround.backWall} toneMapped={false} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, -roomH / 2, roomDepth / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[roomW, roomDepth]} />
        <meshBasicMaterial map={surround.floor} toneMapped={false} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, roomH / 2, roomDepth / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[roomW, roomDepth]} />
        <meshBasicMaterial map={surround.ceiling} toneMapped={false} side={THREE.FrontSide} />
      </mesh>
    </group>
  );
}

function TelescopicCameraController({
  projection,
  alignment,
  targetRoomCamRef,
  orbitResetSignal,
  telescopicState,
  openProgressRef,
  assemblyGroupRef,
  raycastBridgeRef,
}: {
  projection: DoorRoomProjection;
  alignment?: TProDoorAlignment | null;
  targetRoomCamRef: React.MutableRefObject<RoomCameraState>;
  orbitResetSignal: number;
  telescopicState: TelescopicSystemState;
  openProgressRef: React.MutableRefObject<number>;
  assemblyGroupRef: React.RefObject<THREE.Group>;
  raycastBridgeRef: React.MutableRefObject<{
    camera: THREE.Camera | null;
    assemblyGroup: THREE.Group | null;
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

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    raycastBridgeRef.current.camera = camera;
    raycastBridgeRef.current.assemblyGroup = assemblyGroupRef.current;

    // Position the installed telescopic system strictly at its aligned room opening (no 360 product rotation!)
    if (assemblyGroupRef.current) {
      const baseYawRad = ((alignment?.perspectiveYawDeg ?? 0) * Math.PI) / 180;
      const baseTiltRad = ((alignment?.perspectiveTiltDeg ?? 0) * Math.PI) / 180;
      const baseRollRad = ((alignment?.rotateDeg ?? 0) * Math.PI) / 180;
      assemblyGroupRef.current.rotation.order = 'YXZ';
      assemblyGroupRef.current.rotation.set(baseTiltRad, baseYawRad, baseRollRad);
      assemblyGroupRef.current.position.set(
        projection.worldX,
        projection.worldY,
        ROOM_PRODUCT_BASE_Z
      );
    }

    const cur = currentCamRef.current;
    const tgt = targetRoomCamRef.current;
    cur.yaw = THREE.MathUtils.damp(cur.yaw, tgt.yaw, 15, dt);
    cur.pitch = THREE.MathUtils.damp(cur.pitch, tgt.pitch, 15, dt);
    cur.zoom = THREE.MathUtils.damp(cur.zoom, tgt.zoom, 15, dt);

    const roomDepth = Math.max(projection.roomWorldW, projection.roomWorldH) * 1.25;
    const pivotZ = roomDepth * 0.28;
    const baseRadius = STUDIO_CAMERA_Z - pivotZ;
    const radius = baseRadius / Math.max(0.55, cur.zoom);

    const cosP = Math.cos(cur.pitch);
    const orbitWeight = Math.min(1, (Math.abs(cur.yaw) + Math.abs(cur.pitch)) * 2.5);

    const cx = radius * Math.sin(cur.yaw) * cosP;
    const cy = radius * Math.sin(cur.pitch);
    const cz = pivotZ + radius * Math.cos(cur.yaw) * cosP;

    camera.position.set(cx, cy, cz);
    lookTargetRef.current.set(0, 0, pivotZ * orbitWeight);
    camera.lookAt(lookTargetRef.current);
  });

  return (
    <group ref={assemblyGroupRef} name="telescopic-installed-group">
      <TelescopicSlidingModel
        configId={telescopicState.configId}
        duty={telescopicState.duty}
        finishCode={telescopicState.finishCode}
        handleSku={telescopicState.handleSku}
        handleFinishCode={telescopicState.handleFinishCode}
        glassTypeId={telescopicState.glassTypeId}
        handleSide={telescopicState.opening.handleSide}
        includeLock={telescopicState.includeLock}
        openingWidthWorld={projection.doorWidth}
        openingHeightWorld={projection.doorHeight}
        openingWidthMm={telescopicState.opening.widthMm}
        openingHeightMm={telescopicState.opening.heightMm}
        openProgressRef={openProgressRef}
      />
    </group>
  );
}

function findPanelMetaFromHit(obj: THREE.Object3D | null): {
  role: 'fixed' | 'sliding' | null;
  panelIndex: number;
} {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const role = cur.userData?.telescopicRole as 'fixed' | 'sliding' | undefined;
    if (role) {
      return {
        role,
        panelIndex: Number(cur.userData?.panelIndex ?? 0),
      };
    }
    cur = cur.parent;
  }
  return { role: null, panelIndex: 0 };
}

export const TProTelescopicScene3D: React.FC<TProTelescopicScene3DProps> = ({
  imageAsset,
  selectionRegion,
  alignment = null,
  isEditingCorners = false,
  onChangeAlignment,
  telescopicState,
  lightingTone = 'neutral',
  orbitResetSignal = 0,
  onStateReport,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 390, height: 520 });
  const targetRoomCamRef = useRef<RoomCameraState>({ yaw: 0, pitch: 0, zoom: 1 });
  const openProgressRef = useRef<number>(0);

  const assemblyGroupRef = useRef<THREE.Group>(null);
  const raycastBridgeRef = useRef<{
    camera: THREE.Camera | null;
    assemblyGroup: THREE.Group | null;
  }>({ camera: null, assemblyGroup: null });
  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panelIndex: number;
    didDrag: boolean;
  } | null>(null);
  const activeGestureRef = useRef<TelescopicGestureTarget>('none');
  const [gestureAttr, setGestureAttr] = useState<TelescopicGestureTarget>('none');
  const lastPinchDistRef = useRef<number | null>(null);
  const [draggingCorner, setDraggingCorner] = useState<DoorCornerKey | null>(null);
  const cornerOverlaySvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setViewportSize({ width: r.width, height: r.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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

  const reportState = (gestureUsed?: TelescopicGestureTarget) => {
    if (gestureUsed) {
      setGestureAttr(gestureUsed);
    }
    if (!onStateReport) return;
    const roomDeg = Math.round(
      (((targetRoomCamRef.current.yaw * 180) / Math.PI) % 360 + 360) % 360
    );
    onStateReport({
      openPercent: Math.round(openProgressRef.current * 100),
      roomYawDeg: roomDeg,
      roomZoom: Number(targetRoomCamRef.current.zoom.toFixed(2)),
      lastGesture: gestureUsed ?? activeGestureRef.current,
    });
  };

  useEffect(() => {
    if (orbitResetSignal > 0) {
      targetRoomCamRef.current = { yaw: 0, pitch: 0, zoom: 1 };
      reportState('none');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orbitResetSignal]);

  const hitTestPanel = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    const { camera, assemblyGroup } = raycastBridgeRef.current;
    if (!el || !camera || !assemblyGroup) return { role: null as 'fixed' | 'sliding' | null, panelIndex: 0 };
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { role: null, panelIndex: 0 };
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const hits = raycaster.intersectObject(assemblyGroup, true);
    if (hits.length > 0) {
      return findPanelMetaFromHit(hits[0].object);
    }
    return { role: null, panelIndex: 0 };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isEditingCorners) return;

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      const hit = hitTestPanel(e.clientX, e.clientY);
      const nextTarget: TelescopicGestureTarget =
        hit.role === 'fixed'
          ? 'fixed-panel'
          : hit.role === 'sliding'
          ? 'telescopic-slide'
          : 'room-camera';
      activeGestureRef.current = nextTarget;
      gestureStartRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        panelIndex: hit.panelIndex,
        didDrag: false,
      };
      reportState(nextTarget);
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
        targetRoomCamRef.current = clampRoomCamera(
          { zoom: targetRoomCamRef.current.zoom * (dist / lastPinchDistRef.current) },
          targetRoomCamRef.current
        );
        reportState('room-camera');
      }
      lastPinchDistRef.current = dist;
      return;
    }

    if (pointersRef.current.size === 1) {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      if (Math.hypot(dx, dy) < 0.35) return;

      const startInfo = gestureStartRef.current;
      // Critical rule: a simple tap MUST NOT move the door! Wait until pointer moves past drag threshold
      if (startInfo && startInfo.pointerId === e.pointerId && !startInfo.didDrag) {
        if (isPointerTap(startInfo.startX, startInfo.startY, next.x, next.y)) {
          return;
        }
        startInfo.didDrag = true;
      }

      if (activeGestureRef.current === 'fixed-panel') {
        // Fixed panel must NEVER move and must NOT rotate room
        return;
      }

      if (activeGestureRef.current === 'telescopic-slide' && startInfo) {
        // Map screen horizontal dx into local wall-plane worldX delta (works across angled 360° room views)
        const cam = raycastBridgeRef.current.camera;
        const asm = raycastBridgeRef.current.assemblyGroup;
        const pixelsToWorldScale =
          (2 * STUDIO_CAMERA_Z * Math.tan((STUDIO_CAMERA_FOV * Math.PI) / 360)) /
          Math.max(1, viewportSize.height * targetRoomCamRef.current.zoom);
        let screenRightWorldX = 1;
        if (cam && asm) {
          const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
          const asmRight = new THREE.Vector3(1, 0, 0).applyQuaternion(asm.quaternion);
          const dot = camRight.dot(asmRight);
          screenRightWorldX = Math.abs(dot) > 0.25 ? Math.sign(dot) : 1;
        }
        const worldDeltaX = dx * pixelsToWorldScale * screenRightWorldX * 1.15;
        const layoutNow = computeTelescopicAssemblyLayout({
          configId: telescopicState.configId,
          duty: telescopicState.duty,
          openingWidthWorld: projection.doorWidth,
          openingHeightWorld: projection.doorHeight,
          openingHeightMm: telescopicState.opening.heightMm,
          handleSide: telescopicState.opening.handleSide,
          openProgress: openProgressRef.current,
        });
        openProgressRef.current = applyTelescopicDragDelta(
          openProgressRef.current,
          worldDeltaX,
          startInfo.panelIndex,
          layoutNow
        );
        reportState('telescopic-slide');
        return;
      }

      if (activeGestureRef.current === 'room-camera') {
        targetRoomCamRef.current = clampRoomCamera(
          {
            yaw: targetRoomCamRef.current.yaw - dx * 0.014,
            pitch: targetRoomCamRef.current.pitch + dy * 0.0075,
          },
          targetRoomCamRef.current
        );
        reportState('room-camera');
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    // Note: No click/tap open animation on pointerup (strictly drag-driven telescopic panels!)
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) lastPinchDistRef.current = null;
    if (pointersRef.current.size === 0) {
      activeGestureRef.current = 'none';
      gestureStartRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const deltaScale = e.deltaY < 0 ? 1.07 : 0.93;
    targetRoomCamRef.current = clampRoomCamera(
      { zoom: targetRoomCamRef.current.zoom * deltaScale },
      targetRoomCamRef.current
    );
    reportState('room-camera');
  };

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

  const needsOpeningCutout = true;

  const fallbackView = (
    <div
      className="absolute border-4 border-[#1B1C20] bg-[#BFE2E6]/60"
      style={{
        left: projection.imgX + projection.alignedBounds.x * projection.imgW,
        top: projection.imgY + projection.alignedBounds.y * projection.imgH,
        width: projection.alignedBounds.width * projection.imgW,
        height: projection.alignedBounds.height * projection.imgH,
      }}
    />
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        touchAction: 'none',
        background: 'linear-gradient(180deg, #ECEEF2 0%, #D8DCE3 100%)',
      }}
      data-testid="tpro-3d-viewport"
      data-system-type="telescopic-sliding"
      data-interaction-mode="room-placement"
      data-gesture-target={gestureAttr}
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
            <ambientLight intensity={lightingTone === 'warm' ? 1.05 : 0.96} />
            <directionalLight position={[1.5, 2.8, 3.6]} intensity={1.35} castShadow />
            <directionalLight position={[-1.8, 1.4, 2.8]} intensity={0.75} />
            <directionalLight position={[0, -0.6, 3.2]} intensity={0.42} />

            <RoomSurroundForTelescopic
              imageAsset={imageAsset}
              projection={projection}
              alignment={alignment}
              lightingTone={lightingTone}
              needsOpeningCutout={needsOpeningCutout}
            />

            <TelescopicCameraController
              projection={projection}
              alignment={alignment}
              targetRoomCamRef={targetRoomCamRef}
              orbitResetSignal={orbitResetSignal}
              telescopicState={telescopicState}
              openProgressRef={openProgressRef}
              assemblyGroupRef={assemblyGroupRef}
              raycastBridgeRef={raycastBridgeRef}
            />
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>

      {/* Corner Alignment Handles: visible ONLY when user activates Corner Edit Mode (zero text inside viewport) */}
      {isEditingCorners && alignment && onChangeAlignment && (
        <svg
          ref={cornerOverlaySvgRef}
          width={viewportSize.width}
          height={viewportSize.height}
          viewBox={`0 0 ${viewportSize.width} ${viewportSize.height}`}
          className="absolute inset-0 w-full h-full z-20"
          style={{ touchAction: 'none' }}
          data-testid="tpro-corner-handles-overlay"
          onPointerMove={handleCornerPointerMove}
          onPointerUp={() => setDraggingCorner(null)}
          onPointerCancel={() => setDraggingCorner(null)}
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
