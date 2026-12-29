import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { AtmosphericEnvironment } from './AtmosphericEnvironment';
import { CameraRig } from './CameraRig';
import { HeroMonolith } from './HeroMonolith';
import { MilestonePlaceholderScene } from './MilestonePlaceholderScene';
import { createTaitonMaterials } from './materials';
import { getProceduralTextures } from './textures';
import { MILESTONE_PLACEHOLDER_ASSETS } from '../data/milestoneAssets';
import { getMilestoneOrigin } from '../data/scenes';
import type { ApplicationSpec, DeviceTier } from '../types/scene';

// Lazy-load heavy architectural product scenes to keep initial bundle lean
const LazyAluminiumProfileShowcase = lazy(() =>
  import('./AluminiumProfileShowcase').then((m) => ({ default: m.AluminiumProfileShowcase }))
);
const LazyShowerEnclosureShowcase = lazy(() =>
  import('./ShowerEnclosureShowcase').then((m) => ({ default: m.ShowerEnclosureShowcase }))
);
const LazyReusedMilestoneStation = lazy(() =>
  import('./ReusedMilestoneStation').then((m) => ({ default: m.ReusedMilestoneStation }))
);
const LazyTaitonFinale = lazy(() =>
  import('./TaitonFinale').then((m) => ({ default: m.TaitonFinale }))
);
const LazyRfidLocksShowcase = lazy(() =>
  import('./RfidLocksShowcase').then((m) => ({ default: m.RfidLocksShowcase }))
);
const LazyTavicPartitionShowcase = lazy(() =>
  import('./TavicPartitionShowcase').then((m) => ({ default: m.TavicPartitionShowcase }))
);
const LazyRailingShowcase = lazy(() =>
  import('./RailingShowcase').then((m) => ({ default: m.RailingShowcase }))
);
const LazyTrillionsWindowsShowcase = lazy(() =>
  import('./TrillionsWindowsShowcase').then((m) => ({ default: m.TrillionsWindowsShowcase }))
);
const LazyEmbossGlassShowcase = lazy(() =>
  import('./EmbossGlassShowcase').then((m) => ({ default: m.EmbossGlassShowcase }))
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
  void selectedApp;
  void onSelectApp;
  const [inspectedOffset] = useStateSafe();
  const isDraggingDoorRef = useRef(false);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);

  const materials = useMemo(
    () => createTaitonMaterials(deviceTier.enableTransmission),
    [deviceTier.enableTransmission]
  );

  useEffect(() => {
    return () => {
      materials.dispose();
      getProceduralTextures().dispose();
      // Let React Three Fiber's unmountComponentAtNode dispose child render targets
      // (e.g. drei <Environment>'s WebGLCubeRenderTarget) before releasing WebGL state.
      // Calling gl.dispose() synchronously here clears WebGLProperties prematurely
      // and crashes Three.js deallocateRenderTarget on unmount.
      glRef.current = null;
    };
  }, [materials]);

  return (
    <div
      aria-hidden={paused}
      className={`fixed inset-0 z-0 h-screen w-screen overflow-hidden bg-[#040D1E] ${
        paused ? 'pointer-events-none invisible' : ''
      }`}
    >
      <Canvas
        frameloop={paused ? 'never' : 'always'}
        style={{ touchAction: 'pan-y' }}
        shadows={deviceTier.isMobile ? true : 'soft'}
        dpr={deviceTier.dpr}
        camera={{ position: [-1.2, 3.8, 12.2], fov: deviceTier.isMobile ? 54 : 68, near: 0.1, far: 540 }}
        gl={{
          antialias: deviceTier.enableAntialias,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.14,
        }}
        onCreated={({ gl }) => {
          glRef.current = gl;
          const onLost = (e: Event) => {
            e.preventDefault();
          };
          const onRestored = () => {
            gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, deviceTier.dpr[1]));
          };
          gl.domElement.addEventListener('webglcontextlost', onLost);
          gl.domElement.addEventListener('webglcontextrestored', onRestored);
          if (!gl.getContext()) {
            onContextLost();
          }
        }}
      >
        <AssetProgressBridge onLoadProgress={onLoadProgress} />

        <AtmosphericEnvironment scrollProgressRef={scrollProgressRef} deviceTier={deviceTier} />
        <CameraRig
          scrollProgressRef={scrollProgressRef}
          deviceTier={deviceTier}
          inspectedOffset={inspectedOffset}
          isDraggingDoorRef={isDraggingDoorRef}
          showroomReturnKey={showroomReturnKey}
          onCrossedDoorway={onCrossedDoorway}
        />

        {/* Scene 02 (2018): Introducing Automatic Doors (Repositioned HeroMonolith bi-parting doors) */}
        <HeroMonolith
          materials={materials}
          scrollProgressRef={scrollProgressRef}
          isMobile={deviceTier.isMobile}
          isDraggingObjectRef={isDraggingDoorRef}
          basePosition={getMilestoneOrigin(1)}
          visibilityRange={[0.03, 0.21]}
          openRange={[0.085, 0.145]}
        />

        {/* 13 Chronological Exhibition Promenade Scenes (2017 -> 2027) */}
        <Suspense fallback={null}>
          {/* Scene 01 (2017): Company Starts with Glass & Door Controller Hardware */}
          <LazyShowerEnclosureShowcase
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            isDraggingObjectRef={isDraggingDoorRef}
            basePosition={getMilestoneOrigin(0)}
            visibilityRange={[0.0, 0.14]}
            swingRange={[0.015, 0.07]}
          />

          {/* Scene 03 (2019): RFID, Digital Locks & Lockers — Real 3D 4-Lock Showcase */}
          <LazyRfidLocksShowcase
            position={getMilestoneOrigin(2)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.1, 0.29]}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 04 (2019): MAXIA Luxury Shower Cubicles */}
          <LazyReusedMilestoneStation
            sceneIndex={4}
            modelType="shower-cubicle"
            position={getMilestoneOrigin(3)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.18, 0.36]}
            isMobile={deviceTier.isMobile}
            scale={1.45}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 05 (2020): Wardrobe Profiles */}
          <LazyAluminiumProfileShowcase
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
            basePosition={getMilestoneOrigin(4)}
            visibilityRange={[0.25, 0.44]}
            spinCenter={0.34}
          />

          {/* Scene 06 (2021): TAVIC Office Partition & Automatic Door Bay */}
          <LazyTavicPartitionShowcase
            position={getMilestoneOrigin(5)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.33, 0.51]}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 07 (2022): Railing — Real 3D L-Corner Tempered Glass Terrace Balustrade */}
          <LazyRailingShowcase
            position={getMilestoneOrigin(6)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.4, 0.59]}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 08 (2023): External Sliding Folding Doors */}
          <LazyReusedMilestoneStation
            sceneIndex={8}
            modelType="sliding-folding"
            position={getMilestoneOrigin(7)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.48, 0.66]}
            isMobile={deviceTier.isMobile}
            scale={1.48}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 09 (2024): Times Glass Glass Industries */}
          <MilestonePlaceholderScene
            asset={MILESTONE_PLACEHOLDER_ASSETS['09']}
            position={getMilestoneOrigin(8)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.55, 0.74]}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 10 (2024): 5D Emboss Glass — Uploaded Krishna & Radha 5D Embossed Glass Panel */}
          <LazyEmbossGlassShowcase
            position={getMilestoneOrigin(9)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.63, 0.81]}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 11 (2025): Kitchen Profiles */}
          <MilestonePlaceholderScene
            asset={MILESTONE_PLACEHOLDER_ASSETS['11']}
            position={getMilestoneOrigin(10)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.7, 0.89]}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />

          {/* Scene 12 (2026): Trillions Doors */}
          <LazyTaitonFinale
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            particleCount={deviceTier.particleCount}
            isDraggingDoorRef={isDraggingDoorRef}
            basePosition={getMilestoneOrigin(11)}
            revealRange={[0.78, 0.84]}
            convergeRange={[0.81, 0.88]}
            uiMinProgress={0.835}
            visibilityRange={[0.77, 0.96]}
          />

          {/* Scene 13 (2027): Trillions Windows — Real 3D Gunmetal Aluminium Window System */}
          <LazyTrillionsWindowsShowcase
            position={getMilestoneOrigin(12)}
            materials={materials}
            scrollProgressRef={scrollProgressRef}
            visibilityRange={[0.905, 1.0]}
            isMobile={deviceTier.isMobile}
            isDraggingObjectRef={isDraggingDoorRef}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}

function useStateSafe() {
  return useMemo(() => [{ yaw: 0, pitch: 0, active: false }] as const, []);
}
