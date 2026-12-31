import React, { Component, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  TELESCOPIC_FINISH_META,
  type OpeningSelection,
  type TelescopicConfigurationRecord,
  type TelescopicFinishCode,
  type TelescopicSelectedHardware,
} from './telescopicTypes';

interface TelescopicDoorViewer3DProps {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  selection: OpeningSelection;
  config: TelescopicConfigurationRecord;
  finish: TelescopicFinishCode;
  hardware: TelescopicSelectedHardware;
  productYaw: number;
  productPitch: number;
  onRotateProduct: (yaw: number, pitch: number) => void;
  /** Strictly conceptual preview (0 = resting closed, 1 = conceptual open slide). */
  conceptualPreviewOpen: boolean;
}

class ViewerErrorBoundary extends Component<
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

interface DoorAssemblyProps {
  config: TelescopicConfigurationRecord;
  finish: TelescopicFinishCode;
  hardware: TelescopicSelectedHardware;
  yaw: number;
  pitch: number;
  conceptualPreviewOpen: boolean;
}

function TelescopicDoorConceptualAssembly({
  config,
  finish,
  hardware,
  yaw,
  pitch,
  conceptualPreviewOpen,
}: DoorAssemblyProps) {
  const rootRef = useRef<THREE.Group | null>(null);
  const shutterRefs = useRef<Array<THREE.Group | null>>([]);
  const openProgressRef = useRef(0);

  const finishMeta = TELESCOPIC_FINISH_META[finish];
  const totalPanels = Math.max(1, config.slidingShutters + config.secondSlotCount);
  const doorWidth = 2.4;
  const doorHeight = 2.18;
  const panelWidth = doorWidth / totalPanels;
  const railThickness = 0.055;
  const frameDepth = 0.048;
  const channelSpacingZ = 0.062; // conceptual visual spacing only (NOT_VERIFIED)

  // Shared GPU materials disposed cleanly on unmount or dependency change
  const frameMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: finishMeta.swatchHex,
        metalness: finishMeta.metalness,
        roughness: finishMeta.roughness,
      }),
    [finishMeta.swatchHex, finishMeta.metalness, finishMeta.roughness],
  );

  const trackMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: finishMeta.swatchHex,
        metalness: Math.min(0.95, finishMeta.metalness + 0.05),
        roughness: Math.max(0.18, finishMeta.roughness - 0.04),
      }),
    [finishMeta.swatchHex, finishMeta.metalness, finishMeta.roughness],
  );

  const glassMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#dceef8',
        transparent: true,
        opacity: 0.36,
        roughness: 0.08,
        metalness: 0.06,
        reflectivity: 0.85,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const handleMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: hardware.handleCode === 'TAV-STH' ? '#1f2328' : finishMeta.swatchHex,
        metalness: 0.85,
        roughness: 0.24,
      }),
    [hardware.handleCode, finishMeta.swatchHex],
  );

  useEffect(() => {
    return () => {
      frameMaterial.dispose();
      trackMaterial.dispose();
      glassMaterial.dispose();
      handleMaterial.dispose();
    };
  }, [frameMaterial, trackMaterial, glassMaterial, handleMaterial]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (rootRef.current) {
      rootRef.current.rotation.y += (yaw - rootRef.current.rotation.y) * Math.min(1, dt * 12);
      rootRef.current.rotation.x += (pitch - rootRef.current.rotation.x) * Math.min(1, dt * 12);
    }

    const targetOpen = conceptualPreviewOpen ? 1 : 0;
    openProgressRef.current += (targetOpen - openProgressRef.current) * Math.min(1, dt * 5);
    const p = openProgressRef.current;

    // Conceptual proportional stacking visual only (NOT_VERIFIED engineering sequence)
    for (let i = 0; i < totalPanels; i++) {
      const grp = shutterRefs.current[i];
      if (!grp) continue;
      const baseX = -doorWidth / 2 + panelWidth * (i + 0.5);
      const isSliding = i < config.slidingShutters;
      if (!isSliding) {
        grp.position.x = baseX;
      } else {
        const stackTargetX = doorWidth / 2 - panelWidth * 0.5;
        const maxTravel = stackTargetX - baseX;
        const ratio = config.slidingShutters > 0 ? (config.slidingShutters - i) / config.slidingShutters : 1;
        grp.position.x = baseX + maxTravel * p * Math.min(1, ratio * 0.92);
      }
    }
  });

  const hasTrackCover = Boolean(hardware.trackCoverCode);
  const trackTotalDepth = Math.max(0.11, totalPanels * channelSpacingZ + 0.05);

  return (
    <group ref={rootRef}>
      {/* Fixed Overhead Track & Optional Track Cover */}
      <mesh position={[0, doorHeight / 2 + 0.045, 0]} material={trackMaterial} castShadow>
        <boxGeometry args={[doorWidth + 0.06, hasTrackCover ? 0.11 : 0.08, trackTotalDepth]} />
      </mesh>

      {/* Slim Outer Side Jambs */}
      <mesh position={[-doorWidth / 2 - 0.025, 0, 0]} material={trackMaterial}>
        <boxGeometry args={[0.045, doorHeight + 0.06, trackTotalDepth * 0.92]} />
      </mesh>
      <mesh position={[doorWidth / 2 + 0.025, 0, 0]} material={trackMaterial}>
        <boxGeometry args={[0.045, doorHeight + 0.06, trackTotalDepth * 0.92]} />
      </mesh>

      {/* Subtle Bottom Alignment Guide Rail */}
      <mesh position={[0, -doorHeight / 2 - 0.015, 0]} material={trackMaterial}>
        <boxGeometry args={[doorWidth + 0.06, 0.024, trackTotalDepth * 0.65]} />
      </mesh>

      {/* Shutters: exact verified sliding + second-slot panel count */}
      {Array.from({ length: totalPanels }).map((_, idx) => {
        const isSliding = idx < config.slidingShutters;
        const baseX = -doorWidth / 2 + panelWidth * (idx + 0.5);
        const zPos = ((totalPanels - 1) / 2 - idx) * channelSpacingZ;
        const innerW = Math.max(0.18, panelWidth - railThickness * 2);
        const innerH = doorHeight - railThickness * 2;
        const showHandleOnLead = idx === 0 && Boolean(hardware.handleCode);
        const showLockOnLead = idx === 0 && Boolean(hardware.lockCode);

        return (
          <group
            key={`panel-${config.code}-${idx}`}
            ref={(el) => {
              shutterRefs.current[idx] = el;
            }}
            position={[baseX, 0, zPos]}
          >
            {/* Top rail */}
            <mesh position={[0, doorHeight / 2 - railThickness / 2, 0]} material={frameMaterial}>
              <boxGeometry args={[panelWidth, railThickness, frameDepth]} />
            </mesh>
            {/* Bottom rail */}
            <mesh position={[0, -doorHeight / 2 + railThickness / 2, 0]} material={frameMaterial}>
              <boxGeometry args={[panelWidth, railThickness, frameDepth]} />
            </mesh>
            {/* Left stile */}
            <mesh position={[-panelWidth / 2 + railThickness / 2, 0, 0]} material={frameMaterial}>
              <boxGeometry args={[railThickness, innerH, frameDepth]} />
            </mesh>
            {/* Right stile */}
            <mesh position={[panelWidth / 2 - railThickness / 2, 0, 0]} material={frameMaterial}>
              <boxGeometry args={[railThickness, innerH, frameDepth]} />
            </mesh>
            {/* Tempered glass leaf */}
            <mesh position={[0, 0, 0]} material={glassMaterial}>
              <boxGeometry args={[innerW, innerH, 0.012]} />
            </mesh>

            {/* Optional Verified Handle on Leading Shutter */}
            {showHandleOnLead && (
              <>
                <mesh
                  position={[-panelWidth / 2 + railThickness * 0.6, -0.02, frameDepth / 2 + 0.028]}
                  material={handleMaterial}
                >
                  <boxGeometry
                    args={[
                      hardware.handleCode === 'TAV-STH' ? 0.032 : 0.028,
                      hardware.handleCode === 'TAV-STH' ? 0.24 : 0.42,
                      0.036,
                    ]}
                  />
                </mesh>
                <mesh
                  position={[-panelWidth / 2 + railThickness * 0.6, -0.02, -frameDepth / 2 - 0.028]}
                  material={handleMaterial}
                >
                  <boxGeometry
                    args={[
                      hardware.handleCode === 'TAV-STH' ? 0.032 : 0.028,
                      hardware.handleCode === 'TAV-STH' ? 0.24 : 0.42,
                      0.036,
                    ]}
                  />
                </mesh>
              </>
            )}

            {/* Optional Verified Sliding Lock on Leading Shutter */}
            {showLockOnLead && isSliding && (
              <mesh
                position={[-panelWidth / 2 + railThickness * 0.55, -0.34, frameDepth / 2 + 0.016]}
                material={handleMaterial}
              >
                <boxGeometry args={[0.036, 0.14, 0.024]} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

/**
 * Clean 2-layer Telescopic 3D Viewer:
 * - Layer A: Stationary original uploaded room photograph (ZERO orbit/zoom/alteration).
 * - Layer B: Transparent WebGL canvas confined to the confirmed opening region — dragging rotates ONLY the Aluminium Door product 360°.
 * - STRICTLY ZERO text, labels, buttons, icons, or overlays inside the viewport!
 */
export function TelescopicDoorViewer3D({
  imageUrl,
  imageWidth,
  imageHeight,
  selection,
  config,
  finish,
  hardware,
  productYaw,
  productPitch,
  onRotateProduct,
  conceptualPreviewOpen,
}: TelescopicDoorViewer3DProps) {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  } | null>(null);

  const aspectRatio = imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 4 / 3;
  const b = selection.bounds;

  const handleProductPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: productYaw,
      startPitch: productPitch,
    };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleProductPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextYaw = drag.startYaw + dx * 0.014;
    const nextPitch = Math.max(-0.42, Math.min(0.42, drag.startPitch + dy * 0.008));
    onRotateProduct(nextYaw, nextPitch);
  };

  const handleProductPointerUp = (e: React.PointerEvent) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    }
  };

  return (
    <div
      data-testid="telescopic-clean-viewport"
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#101826] select-none"
    >
      {/* Layer A: Aspect-locked, completely stationary original room photograph */}
      <div
        style={{
          aspectRatio: String(aspectRatio),
          maxWidth: '100%',
          maxHeight: '100%',
        }}
        className="relative w-full overflow-hidden"
      >
        <img
          src={imageUrl}
          alt="Original room background"
          draggable={false}
          data-testid="telescopic-stationary-room"
          className="h-full w-full object-contain pointer-events-none select-none"
        />

        {/* Layer B: Transparent product-only 360° 3D overlay anchored to confirmed opening bounds */}
        <div
          data-testid="telescopic-product-3d-zone"
          onPointerDown={handleProductPointerDown}
          onPointerMove={handleProductPointerMove}
          onPointerUp={handleProductPointerUp}
          onPointerCancel={handleProductPointerUp}
          style={{
            left: `${b.minX * 100}%`,
            top: `${b.minY * 100}%`,
            width: `${Math.max(12, b.width * 100)}%`,
            height: `${Math.max(16, b.height * 100)}%`,
            touchAction: 'none',
          }}
          className="absolute cursor-grab active:cursor-grabbing"
        >
          <ViewerErrorBoundary
            fallback={<div className="h-full w-full border border-sky-400/50 bg-sky-500/10" />}
          >
            <Canvas
              gl={{ alpha: true, antialias: true, powerPreference: 'default' }}
              dpr={[1, 1.75]}
              camera={{ position: [0, 0.1, 4.15], fov: 36, near: 0.1, far: 30 }}
              style={{ background: 'transparent', width: '100%', height: '100%' }}
            >
              <ambientLight intensity={1.15} />
              <hemisphereLight args={['#ffffff', '#d8e2ec', 1.1]} />
              <directionalLight position={[3, 4.5, 4]} intensity={1.8} color="#ffffff" />
              <directionalLight position={[-3.5, 2.5, 3.5]} intensity={1.15} color="#fff7ed" />
              <directionalLight position={[0, -1, -4]} intensity={0.75} color="#dbeafe" />
              <TelescopicDoorConceptualAssembly
                config={config}
                finish={finish}
                hardware={hardware}
                yaw={productYaw}
                pitch={productPitch}
                conceptualPreviewOpen={conceptualPreviewOpen}
              />
            </Canvas>
          </ViewerErrorBoundary>
        </div>
      </div>
    </div>
  );
}

export default TelescopicDoorViewer3D;
