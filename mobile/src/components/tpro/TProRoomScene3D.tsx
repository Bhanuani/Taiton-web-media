import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  TProCameraPreset,
  TProFinishCode,
  TProPlacementItem,
  TProRoomAnalysis,
  TProViewMode,
} from './tproTypes';
import { TPRO_FINISH_OPTIONS } from './tproTypes';

interface TProRoomScene3DProps {
  imageUrl: string;
  analysis: TProRoomAnalysis;
  activeFinish: TProFinishCode;
  viewMode: TProViewMode;
  autoAnimate: boolean;
  autoOrbit: boolean;
  explodeAmount: number;
  cameraPreset: TProCameraPreset;
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  showLabels?: boolean;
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

function getFinishMaterialProps(code: TProFinishCode) {
  return (
    TPRO_FINISH_OPTIONS.find((f) => f.code === code) ?? TPRO_FINISH_OPTIONS[0]
  );
}

function AmbientParticles({
  color,
  count = 46,
  active = true,
}: {
  color: string;
  count?: number;
  active?: boolean;
}) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 5.6;
      arr[i * 3 + 1] = 0.25 + Math.random() * 2.55;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 4.0;
    }
    return arr;
  }, [count]);

  useFrame(({ clock }) => {
    if (!ref.current || !active) return;
    ref.current.rotation.y = clock.getElapsedTime() * 0.03;
    ref.current.position.y = Math.sin(clock.getElapsedTime() * 0.4) * 0.08;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={0.045}
        transparent
        opacity={0.55}
        depthWrite={false}
      />
    </points>
  );
}

function RoomPhotoBackWall({
  imageUrl,
  viewMode,
  wallColorHex,
}: {
  imageUrl: string;
  viewMode: TProViewMode;
  wallColorHex: string;
}) {
  const texture = useMemo(() => {
    const tex = new THREE.TextureLoader().load(imageUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [imageUrl]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  if (viewMode === 'blueprint') {
    return (
      <mesh position={[0, 1.5, -2.05]}>
        <planeGeometry args={[6.2, 3.0]} />
        <meshBasicMaterial color="#0b2442" wireframe transparent opacity={0.4} />
      </mesh>
    );
  }

  return (
    <group position={[0, 1.5, -2.02]}>
      {/* Base solid architectural wall */}
      <mesh position={[0, 0, -0.04]} receiveShadow>
        <boxGeometry args={[6.2, 3.0, 0.08]} />
        <meshStandardMaterial
          color={viewMode === 'hybrid-photo' ? '#1c2430' : wallColorHex}
          roughness={0.85}
          metalness={0.05}
        />
      </mesh>
      {/* Projected user uploaded room photograph */}
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[5.95, 2.82]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={viewMode === 'hybrid-photo' ? 0.92 : 0.28}
        />
      </mesh>
      {/* Subtle architectural frame trim */}
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(6.0, 2.86, 0.02)]} />
        <lineBasicMaterial
          color={viewMode === 'hybrid-photo' ? '#4db5ff' : '#8aa0b8'}
          transparent
          opacity={0.45}
        />
      </lineSegments>
    </group>
  );
}

function CutawayRoomShell({
  imageUrl,
  analysis,
  viewMode,
}: {
  imageUrl: string;
  analysis: TProRoomAnalysis;
  viewMode: TProViewMode;
}) {
  const isBlueprint = viewMode === 'blueprint';
  const accent = isBlueprint ? '#2ec5ff' : analysis.accentColorHex;

  return (
    <group>
      {/* Floor slab */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
        <boxGeometry args={[6.4, 4.6, 0.06]} />
        <meshStandardMaterial
          color={isBlueprint ? '#07182c' : analysis.floorColorHex}
          roughness={isBlueprint ? 0.5 : 0.38}
          metalness={isBlueprint ? 0.3 : 0.14}
        />
      </mesh>

      {/* Architectural precision grid */}
      <gridHelper
        args={[
          6.2,
          24,
          isBlueprint ? '#1ea7ff' : '#94a3b8',
          isBlueprint ? '#0e3c66' : '#cbd5e1',
        ]}
        position={[0, 0.002, 0]}
      />

      {/* Back wall with user's uploaded photo */}
      <RoomPhotoBackWall
        imageUrl={imageUrl}
        viewMode={viewMode}
        wallColorHex={analysis.wallColorHex}
      />

      {/* Left cutaway wall */}
      <mesh position={[-3.12, 1.5, 0]} receiveShadow>
        <boxGeometry args={[0.08, 3.0, 4.2]} />
        <meshStandardMaterial
          color={isBlueprint ? '#0c2a4a' : analysis.wallColorHex}
          roughness={0.86}
          metalness={0.04}
          transparent={isBlueprint}
          opacity={isBlueprint ? 0.35 : 0.92}
          wireframe={isBlueprint}
        />
      </mesh>

      {/* Baseboard glow strip */}
      <mesh position={[0, 0.04, -1.96]}>
        <boxGeometry args={[6.1, 0.04, 0.03]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={isBlueprint ? 1.8 : 0.45}
        />
      </mesh>

      {/* Architectural ceiling light bar */}
      <mesh position={[0, 2.94, -0.4]}>
        <boxGeometry args={[4.4, 0.05, 0.18]} />
        <meshStandardMaterial
          color="#f8fbff"
          emissive={analysis.lightingMood === 'warm' ? '#ffd9a0' : '#d6eeff'}
          emissiveIntensity={isBlueprint ? 1.2 : 0.9}
        />
      </mesh>

      {/* Ambient floating dust/light motes */}
      <AmbientParticles color={isBlueprint ? '#38bdf8' : '#b7dcff'} count={42} />
    </group>
  );
}

function EquipmentMesh({
  item,
  finishCode,
  autoAnimate,
  explodeAmount,
  blueprint,
  selected,
}: {
  item: TProPlacementItem;
  finishCode: TProFinishCode;
  autoAnimate: boolean;
  explodeAmount: number;
  blueprint: boolean;
  selected: boolean;
}) {
  const finish = getFinishMaterialProps(finishCode);
  const doorPivotRef = useRef<THREE.Group>(null);
  const slideLeftRef = useRef<THREE.Group>(null);
  const slideRightRef = useRef<THREE.Group>(null);
  const foldARef = useRef<THREE.Group>(null);
  const foldBRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const sensorBeamRef = useRef<THREE.Mesh>(null);
  const shimmerRef = useRef<THREE.Mesh>(null);
  const rootRef = useRef<THREE.Group>(null);

  const glassMat = useMemo(
    () =>
      blueprint
        ? {
            color: '#2dc5ff',
            transparent: true,
            opacity: 0.24,
            roughness: 0.2,
            metalness: 0.3,
            emissive: '#0c75b0',
            emissiveIntensity: selected ? 0.9 : 0.35,
          }
        : {
            color: selected ? '#bae6ff' : '#d9eefc',
            transparent: true,
            opacity: 0.42,
            roughness: 0.08,
            metalness: 0.12,
            emissive: selected ? '#0071e3' : '#000000',
            emissiveIntensity: selected ? 0.28 : 0,
          },
    [blueprint, selected],
  );

  const metalMat = useMemo(
    () => ({
      color: blueprint ? '#67e8f9' : finish.hex,
      metalness: blueprint ? 0.6 : finish.metalness,
      roughness: blueprint ? 0.25 : finish.roughness,
      emissive: selected ? '#0066cc' : blueprint ? '#0284c7' : '#000000',
      emissiveIntensity: selected ? 0.45 : blueprint ? 0.4 : 0,
    }),
    [blueprint, finish.hex, finish.metalness, finish.roughness, selected],
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (doorPivotRef.current) {
      doorPivotRef.current.rotation.y = autoAnimate
        ? Math.sin(t * 0.9 + item.position.x) * 0.42 + 0.16
        : 0.12;
    }
    if (slideLeftRef.current && slideRightRef.current) {
      const open = autoAnimate ? (Math.sin(t * 0.95) * 0.5 + 0.5) * 0.52 : 0.15;
      slideLeftRef.current.position.x = -0.45 - open;
      slideRightRef.current.position.x = 0.45 + open;
    }
    if (foldARef.current && foldBRef.current) {
      const f = autoAnimate ? (Math.sin(t * 0.85) * 0.5 + 0.5) * 0.85 : 0.25;
      foldARef.current.rotation.y = -f;
      foldBRef.current.rotation.y = f * 1.9;
    }
    if (pulseRef.current) {
      const s = 1 + (Math.sin(t * 2.8) * 0.5 + 0.5) * 0.35;
      pulseRef.current.scale.set(s, s, 1);
      const mat = pulseRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.55 - (s - 1) * 0.9;
    }
    if (sensorBeamRef.current) {
      sensorBeamRef.current.rotation.y = autoAnimate ? Math.sin(t * 1.6) * 0.35 : 0;
      const mat = sensorBeamRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.12 + (Math.sin(t * 3.1) * 0.5 + 0.5) * 0.18;
    }
    if (shimmerRef.current) {
      shimmerRef.current.position.y = 1.15 + Math.sin(t * 1.4) * 0.55;
    }
    if (rootRef.current && item.verdict === 'enhance') {
      rootRef.current.position.y = explodeAmount * 0.28 + Math.sin(t * 1.9) * 0.025;
    } else if (rootRef.current) {
      rootRef.current.position.y = explodeAmount * (item.verdict === 'avoid' ? 0.12 : 0.18);
    }
  });

  // Render subtle red hatched warning footprint for 'avoid' items
  if (item.verdict === 'avoid') {
    return (
      <group ref={rootRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -item.position.y + 0.015, 0]}>
          <ringGeometry args={[0.34, 0.52, 32]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -item.position.y + 0.02, 0]}>
          <ringGeometry args={[0.52, 0.62, 32]} />
          <meshBasicMaterial color="#ff6b6b" transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
        {/* Translucent red warning silhouette */}
        <mesh position={[0, 0.32, 0]}>
          <boxGeometry args={[0.48, 0.56, 0.22]} />
          <meshStandardMaterial
            color="#ef4444"
            transparent
            opacity={0.22}
            wireframe
          />
        </mesh>
        <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.52, 0.06, 0.06]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.85} />
        </mesh>
        <mesh position={[0, 0.32, 0]} rotation={[0, 0, -Math.PI / 4]}>
          <boxGeometry args={[0.52, 0.06, 0.06]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.85} />
        </mesh>
      </group>
    );
  }

  switch (item.kind) {
    case 'shower-enclosure':
      return (
        <group ref={rootRef}>
          {/* Curb / wet zone threshold */}
          <mesh position={[0, 0.03, 0]} receiveShadow>
            <boxGeometry args={[1.62, 0.06, 1.15]} />
            <meshStandardMaterial color={blueprint ? '#082f49' : '#e2e8f0'} roughness={0.35} />
          </mesh>
          {/* Fixed glass return panel */}
          <mesh position={[-0.78, 1.05, 0]}>
            <boxGeometry args={[0.035, 2.05, 1.1]} />
            <meshStandardMaterial {...glassMat} />
          </mesh>
          {/* Reinforcing overhead rod */}
          <mesh position={[0, 2.09, 0.52]}>
            <cylinderGeometry args={[0.018, 0.018, 1.6, 12]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
          {/* Swinging glass shower door */}
          <group ref={doorPivotRef} position={[-0.72, 0, 0.52]}>
            <mesh position={[0.42, 1.05, 0]}>
              <boxGeometry args={[0.82, 2.02, 0.032]} />
              <meshStandardMaterial {...glassMat} />
            </mesh>
            {/* TSH-1 hinges */}
            <mesh position={[0.02, 0.42, 0]}>
              <boxGeometry args={[0.09, 0.14, 0.07]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
            <mesh position={[0.02, 1.66, 0]}>
              <boxGeometry args={[0.09, 0.14, 0.07]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
            {/* Towel Bar / Handle */}
            <mesh position={[0.68, 1.04, 0.06]}>
              <cylinderGeometry args={[0.014, 0.014, 0.48, 10]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
            <mesh position={[0.42, 1.04, -0.05]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.014, 0.014, 0.46, 10]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
          </group>
          {/* Magnetic seal line */}
          <mesh position={[0.78, 1.05, 0.52]}>
            <boxGeometry args={[0.04, 2.04, 0.04]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.65} />
          </mesh>
          {/* Floating wet-zone steam motes */}
          <AmbientParticles color="#bae6fd" count={18} active={autoAnimate} />
        </group>
      );

    case 'sensor-sliding-door':
      return (
        <group ref={rootRef}>
          {/* Overhead brushed operator header */}
          <RoundedBox args={[2.3, 0.18, 0.2]} radius={0.02} position={[0, 2.18, 0]}>
            <meshStandardMaterial {...metalMat} />
          </RoundedBox>
          {/* Radar motion sensor pod */}
          <mesh position={[0, 2.12, 0.14]}>
            <boxGeometry args={[0.28, 0.06, 0.08]} />
            <meshStandardMaterial color="#111827" emissive="#0ea5e9" emissiveIntensity={0.7} />
          </mesh>
          {/* Animated translucent sensor detection cone */}
          <mesh ref={sensorBeamRef} position={[0, 1.15, 0.65]} rotation={[-0.38, 0, 0]}>
            <coneGeometry args={[0.92, 1.95, 24, 1, true]} />
            <meshBasicMaterial
              color="#0ea5e9"
              transparent
              opacity={0.18}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {/* Sliding Left Leaf */}
          <group ref={slideLeftRef} position={[-0.48, 0, 0]}>
            <mesh position={[0, 1.06, 0.02]}>
              <boxGeometry args={[0.88, 2.08, 0.032]} />
              <meshStandardMaterial {...glassMat} />
            </mesh>
            <mesh position={[0, 2.06, 0.02]}>
              <boxGeometry args={[0.88, 0.07, 0.06]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
          </group>
          {/* Sliding Right Leaf */}
          <group ref={slideRightRef} position={[0.48, 0, 0]}>
            <mesh position={[0, 1.06, 0.02]}>
              <boxGeometry args={[0.88, 2.08, 0.032]} />
              <meshStandardMaterial {...glassMat} />
            </mesh>
            <mesh position={[0, 2.06, 0.02]}>
              <boxGeometry args={[0.88, 0.07, 0.06]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
          </group>
        </group>
      );

    case 'office-partition':
      return (
        <group ref={rootRef}>
          {/* Slim aluminium perimeter frame */}
          <mesh position={[0, 2.25, 0]}>
            <boxGeometry args={[3.1, 0.06, 0.09]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[3.1, 0.06, 0.09]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
          {[-1.52, -0.5, 0.5, 1.52].map((x) => (
            <mesh key={x} position={[x, 1.14, 0]}>
              <boxGeometry args={[0.045, 2.24, 0.08]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
          ))}
          {/* Fixed acoustic glass bays */}
          <mesh position={[-1.01, 1.14, 0]}>
            <boxGeometry args={[0.98, 2.16, 0.025]} />
            <meshStandardMaterial {...glassMat} />
          </mesh>
          <mesh position={[1.01, 1.14, 0]}>
            <boxGeometry args={[0.98, 2.16, 0.025]} />
            <meshStandardMaterial {...glassMat} />
          </mesh>
          {/* Animated office glass door */}
          <group ref={doorPivotRef} position={[-0.48, 0, 0]}>
            <mesh position={[0.48, 1.12, 0]}>
              <boxGeometry args={[0.92, 2.16, 0.03]} />
              <meshStandardMaterial {...glassMat} />
            </mesh>
            <mesh position={[0.84, 1.05, 0.05]}>
              <cylinderGeometry args={[0.015, 0.015, 0.52, 10]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
          </group>
          {/* Acoustic wave isolation ring */}
          <mesh ref={pulseRef} position={[0, 1.25, 0.08]}>
            <ringGeometry args={[0.42, 0.46, 36]} />
            <meshBasicMaterial color="#0066cc" transparent opacity={0.42} side={THREE.DoubleSide} />
          </mesh>
        </group>
      );

    case 'sliding-folding':
    case 'acoustic-wall':
      return (
        <group ref={rootRef}>
          <mesh position={[0, 2.22, 0]}>
            <boxGeometry args={[2.5, 0.1, 0.12]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
          <group position={[-1.1, 0, 0]}>
            <group ref={foldARef} position={[0, 0, 0]}>
              <mesh position={[0.52, 1.1, 0]}>
                <boxGeometry args={[1.0, 2.14, item.kind === 'acoustic-wall' ? 0.09 : 0.032]} />
                {item.kind === 'acoustic-wall' ? (
                  <meshStandardMaterial
                    color={blueprint ? '#0c4a6e' : '#334155'}
                    roughness={0.75}
                    metalness={0.18}
                  />
                ) : (
                  <meshStandardMaterial {...glassMat} />
                )}
              </mesh>
              <group ref={foldBRef} position={[1.02, 0, 0]}>
                <mesh position={[0.52, 1.1, 0]}>
                  <boxGeometry args={[1.0, 2.14, item.kind === 'acoustic-wall' ? 0.09 : 0.032]} />
                  {item.kind === 'acoustic-wall' ? (
                    <meshStandardMaterial
                      color={blueprint ? '#0369a1' : '#475569'}
                      roughness={0.75}
                      metalness={0.18}
                    />
                  ) : (
                    <meshStandardMaterial {...glassMat} />
                  )}
                </mesh>
              </group>
            </group>
          </group>
        </group>
      );

    case 'patch-door':
      return (
        <group ref={rootRef}>
          {/* Overhead transom glass */}
          <mesh position={[0, 2.38, 0]}>
            <boxGeometry args={[1.85, 0.45, 0.032]} />
            <meshStandardMaterial {...glassMat} />
          </mesh>
          {/* Pivot door leaf */}
          <group ref={doorPivotRef} position={[-0.48, 0, 0]}>
            <mesh position={[0.48, 1.08, 0]}>
              <boxGeometry args={[0.96, 2.12, 0.035]} />
              <meshStandardMaterial {...glassMat} />
            </mesh>
            {/* Top/bottom patch fittings (TPF-2 / TPF-3) */}
            <mesh position={[0.1, 2.08, 0]}>
              <boxGeometry args={[0.2, 0.08, 0.075]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
            <mesh position={[0.1, 0.06, 0]}>
              <boxGeometry args={[0.2, 0.08, 0.075]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
            {/* H-Type architectural handle */}
            <mesh position={[0.82, 1.08, 0.065]}>
              <cylinderGeometry args={[0.017, 0.017, 0.78, 12]} />
              <meshStandardMaterial {...metalMat} />
            </mesh>
          </group>
          {/* Swing clearance floor arc */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.48, 0.014, 0]}>
            <ringGeometry args={[0.9, 0.96, 32, 1, 0, Math.PI / 2]} />
            <meshBasicMaterial color="#10b981" transparent opacity={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
      );

    case 'embossed-panel':
      return (
        <group ref={rootRef}>
          <RoundedBox args={[2.15, 2.38, 0.08]} radius={0.04} position={[0, 1.24, 0]}>
            <meshStandardMaterial
              color={blueprint ? '#0c4a6e' : '#e6b868'}
              emissive={blueprint ? '#0ea5e9' : '#d9932f'}
              emissiveIntensity={blueprint ? 0.55 : 0.42}
              roughness={0.18}
              metalness={0.32}
            />
          </RoundedBox>
          {/* Outer frame */}
          <mesh position={[0, 1.24, -0.02]}>
            <boxGeometry args={[2.28, 2.5, 0.05]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
          {/* Animated luminous shimmer band */}
          <mesh ref={shimmerRef} position={[0, 1.2, 0.05]}>
            <planeGeometry args={[2.0, 0.16]} />
            <meshBasicMaterial
              color="#fff6d6"
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
        </group>
      );

    case 'smart-lock':
      return (
        <group ref={rootRef}>
          <RoundedBox args={[0.16, 0.46, 0.09]} radius={0.02}>
            <meshStandardMaterial {...metalMat} />
          </RoundedBox>
          <mesh position={[0, 0.08, 0.05]}>
            <planeGeometry args={[0.1, 0.16]} />
            <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={1.1} />
          </mesh>
          <mesh ref={pulseRef} position={[0, 0.08, 0.065]}>
            <ringGeometry args={[0.1, 0.13, 28]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.6} side={THREE.DoubleSide} />
          </mesh>
        </group>
      );

    case 'floor-spring':
      return (
        <group ref={rootRef}>
          <RoundedBox args={[0.42, 0.06, 0.18]} radius={0.01} position={[0, 0.02, 0]}>
            <meshStandardMaterial {...metalMat} />
          </RoundedBox>
          <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
            <ringGeometry args={[0.26, 0.31, 32]} />
            <meshBasicMaterial color="#10b981" transparent opacity={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
      );

    case 'magnetic-seal':
      return (
        <group ref={rootRef}>
          <mesh>
            <boxGeometry args={[0.045, 1.9, 0.055]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#0284c7"
              emissiveIntensity={0.75}
              transparent
              opacity={0.85}
            />
          </mesh>
        </group>
      );

    default:
      return (
        <group ref={rootRef}>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.62, 16]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
          <mesh position={[0, 0.24, -0.05]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.1, 12]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
          <mesh position={[0, -0.24, -0.05]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.1, 12]} />
            <meshStandardMaterial {...metalMat} />
          </mesh>
        </group>
      );
  }
}

function HotspotPin({
  item,
  selected,
  showLabel,
  onSelect,
}: {
  item: TProPlacementItem;
  selected: boolean;
  showLabel: boolean;
  onSelect: () => void;
}) {
  const beaconRef = useRef<THREE.Mesh>(null);
  const color =
    item.verdict === 'should'
      ? '#10b981'
      : item.verdict === 'avoid'
        ? '#ef4444'
        : '#0ea5e9';
  const badgeText =
    item.verdict === 'should'
      ? '✓'
      : item.verdict === 'avoid'
        ? '✕'
        : '★';

  const pinY =
    item.kind === 'floor-spring'
      ? 0.45
      : item.kind === 'pull-handle' || item.kind === 'smart-lock' || item.kind === 'magnetic-seal'
        ? 0.55
        : item.verdict === 'avoid'
          ? 0.92
          : 2.38;

  useFrame(({ clock }) => {
    if (!beaconRef.current) return;
    const t = clock.getElapsedTime();
    beaconRef.current.position.y = pinY + Math.sin(t * 2.6 + item.position.x * 2) * 0.06;
  });

  return (
    <group>
      <mesh
        ref={beaconRef}
        position={[0, pinY, 0.08]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <sphereGeometry args={[selected ? 0.11 : 0.075, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={selected ? 1.4 : 0.8}
        />
        {(showLabel || selected) && (
          <Html
            center
            distanceFactor={8.5}
            style={{ pointerEvents: 'auto' }}
            position={[0, 0.24, 0]}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
              }}
              className={`flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-md backdrop-blur-md transition-transform ${
                selected ? 'scale-110 ring-2 ring-white' : 'hover:scale-105'
              } ${
                item.verdict === 'should'
                  ? 'border-emerald-300/80 bg-emerald-600/90 text-white'
                  : item.verdict === 'avoid'
                    ? 'border-red-300/80 bg-red-600/90 text-white'
                    : 'border-sky-300/80 bg-sky-600/90 text-white'
              }`}
            >
              <span>{badgeText}</span>
              <span>{item.productCode}</span>
            </button>
          </Html>
        )}
      </mesh>
    </group>
  );
}

const CAMERA_PRESETS: Record<
  TProCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  isometric: { pos: [3.85, 2.55, 4.95], target: [0, 1.05, -0.35] },
  front: { pos: [0, 1.45, 5.4], target: [0, 1.15, -0.5] },
  top: { pos: [0, 6.2, 1.9], target: [0, 0.2, -0.4] },
  walkin: { pos: [0.35, 1.5, 2.65], target: [0, 1.2, -1.1] },
};

function SmoothCameraRig({
  cameraPreset,
  autoOrbit,
  controlsRef,
  selectedItem,
}: {
  cameraPreset: TProCameraPreset;
  autoOrbit: boolean;
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
  selectedItem: TProPlacementItem | null;
}) {
  const { camera } = useThree();
  const goalPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.isometric.pos));
  const goalTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.isometric.target));
  const userInteracting = useRef(false);
  const transitionFrames = useRef(0);

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    if (selectedItem) {
      goalTarget.current.set(
        selectedItem.position.x,
        Math.max(0.6, selectedItem.position.y + 0.8),
        selectedItem.position.z,
      );
      goalPos.current.set(
        selectedItem.position.x + 1.85,
        Math.max(1.5, selectedItem.position.y + 1.85),
        selectedItem.position.z + 2.8,
      );
    } else {
      goalPos.current.set(...preset.pos);
      goalTarget.current.set(...preset.target);
    }
    transitionFrames.current = 48;
  }, [cameraPreset, selectedItem]);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const onStart = () => {
      userInteracting.current = true;
      transitionFrames.current = 0;
    };
    const onEnd = () => {
      userInteracting.current = false;
    };
    ctrl.addEventListener('start', onStart);
    ctrl.addEventListener('end', onEnd);
    return () => {
      ctrl.removeEventListener('start', onStart);
      ctrl.removeEventListener('end', onEnd);
    };
  }, [controlsRef]);

  useFrame((_, delta) => {
    if (transitionFrames.current > 0 && !userInteracting.current) {
      const k = Math.min(1, delta * 5.2);
      camera.position.lerp(goalPos.current, k);
      controlsRef.current?.target.lerp(goalTarget.current, k);
      controlsRef.current?.update();
      transitionFrames.current -= 1;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef as React.MutableRefObject<OrbitControlsImpl>}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      autoRotate={autoOrbit && !selectedItem}
      autoRotateSpeed={0.85}
      minDistance={1.9}
      maxDistance={9.5}
      maxPolarAngle={Math.PI / 2 - 0.04}
    />
  );
}

export function TProRoomScene3D({
  imageUrl,
  analysis,
  activeFinish,
  viewMode,
  autoAnimate,
  autoOrbit,
  explodeAmount,
  cameraPreset,
  selectedItemId,
  onSelectItem,
  showLabels = true,
}: TProRoomScene3DProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const isBlueprint = viewMode === 'blueprint';
  const selectedItem =
    analysis.items.find((i) => i.id === selectedItemId) ?? null;

  const fallback = (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0f172a] p-6 text-center text-white">
      <div className="text-sm font-semibold">3D Preview Unavailable on This Device</div>
      <p className="mt-1 max-w-xs text-xs text-slate-300">
        Your room analysis and placement recommendations are ready in the panel below.
      </p>
    </div>
  );

  return (
    <SceneErrorBoundary fallback={fallback}>
      <div className="relative h-full w-full select-none">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ position: [3.85, 2.55, 4.95], fov: 42, near: 0.1, far: 40 }}
          onPointerMissed={() => onSelectItem(null)}
          style={{
            background: isBlueprint
              ? 'radial-gradient(circle at 50% 35%, #0c2c52 0%, #050f1e 100%)'
              : 'radial-gradient(circle at 50% 25%, #e8eef5 0%, #cbd5e1 100%)',
          }}
        >
          <ambientLight intensity={isBlueprint ? 0.55 : 0.72} />
          <hemisphereLight
            args={[
              isBlueprint ? '#38bdf8' : '#ffffff',
              isBlueprint ? '#082f49' : '#94a3b8',
              isBlueprint ? 0.7 : 0.65,
            ]}
          />
          <directionalLight
            position={[4.5, 6.5, 4.2]}
            intensity={isBlueprint ? 0.9 : 1.35}
            castShadow
            shadow-mapSize={[1024, 1024]}
            color={
              analysis.lightingMood === 'warm'
                ? '#ffedd5'
                : isBlueprint
                  ? '#7dd3fc'
                  : '#f8fafc'
            }
          />
          <pointLight
            position={[-3.2, 2.5, 2.0]}
            intensity={isBlueprint ? 1.1 : 0.45}
            color={isBlueprint ? '#0ea5e9' : '#dbeafe'}
          />

          <Suspense fallback={null}>
            <CutawayRoomShell
              imageUrl={imageUrl}
              analysis={analysis}
              viewMode={viewMode}
            />

            {analysis.items.map((item) => (
              <group
                key={item.id}
                position={[item.position.x, item.position.y, item.position.z]}
                rotation={[0, item.rotationY ?? 0, 0]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectItem(item.id);
                }}
              >
                <EquipmentMesh
                  item={item}
                  finishCode={activeFinish}
                  autoAnimate={autoAnimate}
                  explodeAmount={explodeAmount}
                  blueprint={isBlueprint}
                  selected={selectedItemId === item.id}
                />
                <HotspotPin
                  item={item}
                  selected={selectedItemId === item.id}
                  showLabel={showLabels}
                  onSelect={() => onSelectItem(item.id)}
                />
              </group>
            ))}

            {!isBlueprint && (
              <ContactShadows
                position={[0, 0.005, 0]}
                opacity={0.32}
                scale={8}
                blur={1.8}
                far={4}
              />
            )}
          </Suspense>

          <SmoothCameraRig
            cameraPreset={cameraPreset}
            autoOrbit={autoOrbit}
            controlsRef={controlsRef}
            selectedItem={selectedItem}
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
