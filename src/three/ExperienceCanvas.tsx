import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { AtmosphericEnvironment } from './AtmosphericEnvironment';
import { CameraRig } from './CameraRig';
import { createTaitonMaterials } from './materials';
import { getProceduralTextures } from './textures';
import type { ApplicationSpec, DeviceTier } from '../types/scene';

// Lazy-load heavy GLB-backed product scenes to keep initial bundle lean
const LazyAluminiumProfileShowcase = lazy(() =>
  import('./AluminiumProfileShowcase').then((m) => ({ default: m.AluminiumProfileShowcase }))
);
const LazyShowerEnclosureShowcase = lazy(() =>
  import('./ShowerEnclosureShowcase').then((m) => ({ default: m.ShowerEnclosureShowcase }))
);
const LazyApplicationsGallery = lazy(() =>
  import('./ApplicationsGallery').then((m) => ({ default: m.ApplicationsGallery }))
);
const LazyTaitonFinale = lazy(() =>
  import('./TaitonFinale').then((m) => ({ default: m.TaitonFinale }))
);

interface ExperienceCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
  selectedApp: ApplicationSpec | null;
  onSelectApp: (app: ApplicationSpec) => void;
  onLoadProgress: (progress: number, ready: boolean) => void;
  onContextLost: () => void;
  paused?: boolean;
  showroomReturnKey: number;
  onCrossedDoorway: () => void;
}

function AssetProgressBridge({
  onLoadProgress,
}: {
  onLoadProgress: (progress: number, ready: boolean) => void;
}) {
  const { progress, active } = useProgress();

  useEffect(() => {
    const normalized = Math.min(100, Math.round(progress));
    onLoadProgress(normalized, !active && normalized >= 100);
  }, [progress, active, onLoadProgress]);

  return null;
}

export function ExperienceCanvas({
  scrollProgressRef,
  deviceTier,
  selectedApp,
  onSelectApp,
  onLoadProgress,
  onContextLost,
  paused = false,
  showroomReturnKey,
  onCrossedDoorway,
}: ExperienceCanvasProps) {
  const [inspectedOffset] = useState({ yaw: 0, pitch: 0, active: false });
  const isDraggingDoorRef = useRef(false);

  const materials = useMemo(
    () => createTaitonMaterials(deviceTier.enableTransmission),
    [deviceTier.enableTransmission]
  );

  useEffect(() => {
    return () => {
      materials.dispose();
      getProceduralTextures().dispose();
    };
  }, [materials]);

  return (
    <div
      aria-hidden={paused}
      className={`fixed inset-0 z-0 h-screen w-screen overflow-hidden bg-[#CFE3F2] ${
        paused ? 'pointer-events-none invisible' : ''
      }`}
    >
      <Canvas
        frameloop={paused ? 'never' : 'always'}
        style={{ touchAction: 'pan-y' }}
        shadows={deviceTier.isMobile ? false : 'soft'}
        dpr={deviceTier.dpr}
        camera={{ position: [-9.6, 3.6, 22.8], fov: deviceTier.isMobile ? 54 : 46, near: 0.1, far: 360 }}
        gl={{
          antialias: !deviceTier.isMobile,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            onContextLost();
          });
        }}
      >
        <AssetProgressBridge onLoadProgress={onLoadProgress} />

        <AtmosphericEnvironment
          materials={materials}
          scrollProgressRef={scrollProgressRef}
          deviceTier={deviceTier}
          isDraggingObjectRef={isDraggingDoorRef}
        />
        <CameraRig
          scrollProgressRef={scrollProgressRef}
          deviceTier={deviceTier}
          inspectedOffset={inspectedOffset}
          isDraggingDoorRef={isDraggingDoorRef}
          showroomReturnKey={showroomReturnKey}
          onCrossedDoorway={onCrossedDoorway}
          paused={paused}
        />

        {/* Lazy-loaded Separate Architectural Product Buildings */}
        <Suspense fallback={null}>
          <LazyAluminiumProfileShowcase
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />
          <LazyShowerEnclosureShowcase
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />
          <LazyApplicationsGallery
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            selectedApp={selectedApp}
            onSelectApp={onSelectApp}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />
          <LazyTaitonFinale
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            particleCount={deviceTier.particleCount}
            isDraggingDoorRef={isDraggingDoorRef}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
