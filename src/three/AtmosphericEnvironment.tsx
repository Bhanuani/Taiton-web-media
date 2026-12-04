import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { TaitonMainBuilding } from './TaitonMainBuilding';
import type { TaitonMaterialSet } from './materials';
import type { DeviceTier } from '../types/scene';

interface AtmosphericEnvironmentProps {
  materials: TaitonMaterialSet;
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
  isDraggingObjectRef: React.MutableRefObject<boolean>;
}

const SUNSET_SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SUNSET_SKY_FRAG = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.15, 1.0);

    // Golden-hour architectural sky matching Reference Image 1:
    // Warm amber sunset horizon -> apricot transition -> slate-cerulean upper sky
    vec3 groundCol = vec3(0.45, 0.42, 0.39);
    vec3 horizonCol = vec3(0.95, 0.72, 0.47);
    vec3 midSkyCol = vec3(0.68, 0.74, 0.84);
    vec3 zenithCol = vec3(0.24, 0.40, 0.60);

    vec3 sky = mix(horizonCol, midSkyCol, smoothstep(0.0, 0.24, h));
    sky = mix(sky, zenithCol, smoothstep(0.18, 0.82, h));
    sky = mix(groundCol, sky, smoothstep(-0.08, 0.02, h));

    // Warm golden sun position on left horizon (matching Reference Image 1)
    vec3 sunDir = normalize(vec3(-0.78, 0.18, -0.58));
    float sunDot = max(dot(dir, sunDir), 0.0);
    sky += vec3(1.0, 0.68, 0.32) * pow(sunDot, 5.0) * 0.42;
    sky += vec3(1.0, 0.88, 0.62) * pow(sunDot, 36.0) * 0.55;
    sky += vec3(1.0, 0.97, 0.88) * smoothstep(0.9965, 0.9994, sunDot) * 0.85;

    // Soft atmospheric golden-lit cloud bands
    float band = sin(dir.x * 7.0 + dir.z * 5.0) * cos(dir.y * 16.0);
    float cloudMask = smoothstep(0.04, 0.36, h) * (1.0 - smoothstep(0.36, 0.72, h));
    vec3 cloudCol = mix(vec3(0.54, 0.57, 0.65), vec3(0.98, 0.76, 0.52), pow(sunDot, 2.2));
    sky = mix(sky, cloudCol, clamp(band * 0.16 + 0.14, 0.0, 0.35) * cloudMask);

    gl_FragColor = vec4(sky, 1.0);
  }
`;

function createCampusTextures() {
  const randFactory = (seed0: number) => {
    let s = seed0;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  };

  // Asphalt street surface
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#2F3338';
  rCtx.fillRect(0, 0, 512, 512);
  const rRand = randFactory(4109);
  for (let i = 0; i < 6000; i++) {
    const shade = Math.floor(38 + rRand() * 28);
    rCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    rCtx.fillRect(rRand() * 512, rRand() * 512, 2, 2);
  }
  const roadTex = new THREE.CanvasTexture(roadCanvas);
  roadTex.colorSpace = THREE.SRGBColorSpace;
  roadTex.wrapS = THREE.RepeatWrapping;
  roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(6, 26);

  // Landscaped campus lawn
  const lawnCanvas = document.createElement('canvas');
  lawnCanvas.width = 512;
  lawnCanvas.height = 512;
  const lCtx = lawnCanvas.getContext('2d')!;
  lCtx.fillStyle = '#4A6838';
  lCtx.fillRect(0, 0, 512, 512);
  const lRand = randFactory(1907);
  for (let i = 0; i < 6000; i++) {
    const shift = Math.floor((lRand() - 0.5) * 28);
    lCtx.fillStyle = `rgba(${72 + shift},${104 + shift},${54 + Math.floor(shift * 0.6)},0.35)`;
    lCtx.fillRect(lRand() * 512, lRand() * 512, 2, 5);
  }
  const lawnTex = new THREE.CanvasTexture(lawnCanvas);
  lawnTex.colorSpace = THREE.SRGBColorSpace;
  lawnTex.wrapS = THREE.RepeatWrapping;
  lawnTex.wrapT = THREE.RepeatWrapping;
  lawnTex.repeat.set(36, 36);

  return {
    roadTex,
    lawnTex,
    dispose: () => {
      roadTex.dispose();
      lawnTex.dispose();
    },
  };
}

/**
 * Campus landscape trees & foliage clusters.
 */
function CampusTree({
  position,
  scale = 1,
  variant = 'olive',
  canopyMat,
  altCanopyMat,
  trunkMat,
  castShadow,
}: {
  position: [number, number, number];
  scale?: number;
  variant?: 'olive' | 'cypress';
  canopyMat: THREE.Material;
  altCanopyMat: THREE.Material;
  trunkMat: THREE.Material;
  castShadow: boolean;
}) {
  if (variant === 'cypress') {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 1.2, 0]} material={trunkMat} castShadow={castShadow}>
          <cylinderGeometry args={[0.12, 0.18, 2.4, 8]} />
        </mesh>
        <mesh position={[0, 3.6, 0]} material={altCanopyMat} castShadow={castShadow}>
          <coneGeometry args={[0.88, 4.8, 10]} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.15, 0]} material={trunkMat} castShadow={castShadow}>
        <cylinderGeometry args={[0.16, 0.24, 2.3, 10]} />
      </mesh>
      <mesh position={[0, 2.75, 0]} material={canopyMat} castShadow={castShadow}>
        <dodecahedronGeometry args={[1.35, 1]} />
      </mesh>
      <mesh position={[0.85, 2.4, 0.45]} material={altCanopyMat} castShadow={castShadow}>
        <dodecahedronGeometry args={[0.92, 1]} />
      </mesh>
      <mesh position={[-0.78, 2.45, -0.35]} material={canopyMat} castShadow={castShadow}>
        <dodecahedronGeometry args={[0.95, 1]} />
      </mesh>
    </group>
  );
}

export function AtmosphericEnvironment({
  materials,
  scrollProgressRef,
  deviceTier,
  isDraggingObjectRef,
}: AtmosphericEnvironmentProps) {
  const keyLightRef = useRef<THREE.SpotLight>(null);
  const autoCenterRef = useRef(false);
  const campusTex = useMemo(() => createCampusTextures(), []);
  const castShadow = !deviceTier.isMobile;

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SUNSET_SKY_VERT,
        fragmentShader: SUNSET_SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );

  const campusMats = useMemo(() => {
    return {
      road: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#FFFFFF'),
        map: campusTex.roadTex,
        roughness: 0.84,
        metalness: 0.05,
        envMapIntensity: 0.4,
      }),
      curb: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#C7C1B8'),
        roughness: 0.78,
      }),
      lawn: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#FFFFFF'),
        map: campusTex.lawnTex,
        roughness: 0.92,
        envMapIntensity: 0.25,
      }),
      compoundWall: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#B7AEA2'),
        roughness: 0.85,
      }),
      skyline: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#545C68'),
        roughness: 0.75,
        metalness: 0.15,
      }),
      canopyA: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3F5C33'),
        roughness: 0.9,
      }),
      canopyB: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2F4926'),
        roughness: 0.92,
      }),
      trunk: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#4E3D30'),
        roughness: 0.92,
      }),
    };
  }, [campusTex]);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      campusTex.dispose();
      Object.values(campusMats).forEach((m) => m.dispose());
    };
  }, [skyMaterial, campusTex, campusMats]);

  useFrame((state) => {
    const p = scrollProgressRef.current;
    autoCenterRef.current = p > 0.095;

    // Follow active building plot with subtle architectural fill light
    if (keyLightRef.current) {
      const zFocus = THREE.MathUtils.lerp(0, -180, p);
      const xFocus = Math.sin(p * Math.PI * 5) * 14;
      keyLightRef.current.position.set(xFocus + 4, 10, zFocus + 8);
      keyLightRef.current.target.position.set(xFocus, 1.5, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
    }
    void state;
  });

  // Distant sunset city skyline silhouettes framing the horizon around the campus
  const skylineBlocks = useMemo(
    () => [
      { pos: [-78, 12, -24], size: [12, 24, 12] },
      { pos: [-66, 16, -48], size: [14, 32, 14] },
      { pos: [-82, 10, 12], size: [12, 20, 12] },
      { pos: [76, 14, -32], size: [14, 28, 14] },
      { pos: [84, 18, -76], size: [16, 36, 16] },
      { pos: [-74, 15, -110], size: [14, 30, 14] },
      { pos: [78, 13, -142], size: [14, 26, 14] },
      { pos: [-45, 16, -228], size: [18, 32, 14] },
      { pos: [48, 14, -230], size: [16, 28, 14] },
    ],
    []
  );

  const treePlacements: Array<{ pos: [number, number, number]; scale: number; variant: 'olive' | 'cypress' }> =
    useMemo(
      () => [
        // Flanking Main TAITON HQ (Reference Image 1 compound trees)
        { pos: [-14.5, 0, -3.5], scale: 1.55, variant: 'olive' },
        { pos: [-19.0, 0, -7.0], scale: 1.7, variant: 'olive' },
        { pos: [12.5, 0, -5.0], scale: 1.65, variant: 'olive' },
        { pos: [17.5, 0, -8.5], scale: 1.5, variant: 'olive' },
        { pos: [-11.5, 0, 14.5], scale: 1.3, variant: 'cypress' },
        // Along Campus Boulevard
        { pos: [6.0, 0, -24], scale: 1.25, variant: 'cypress' },
        { pos: [28.0, 0, -34], scale: 1.45, variant: 'olive' },
        { pos: [-6.0, 0, -56], scale: 1.35, variant: 'olive' },
        { pos: [-26.5, 0, -68], scale: 1.45, variant: 'cypress' },
        { pos: [26.0, 0, -102], scale: 1.4, variant: 'olive' },
        { pos: [-25.5, 0, -124], scale: 1.35, variant: 'cypress' },
        { pos: [25.5, 0, -146], scale: 1.4, variant: 'olive' },
        { pos: [-11.5, 0, -172], scale: 1.35, variant: 'olive' },
        { pos: [11.5, 0, -174], scale: 1.35, variant: 'cypress' },
      ],
      []
    );

  return (
    <>
      <color attach="background" args={['#D7B99D']} />
      <fogExp2 attach="fog" args={['#DFC7B0', deviceTier.isMobile ? 0.0028 : 0.0021]} />

      {/* Golden-Hour Architectural Sunset Sky Dome (matching Reference Image 1) */}
      <mesh position={[0, 0, -90]} material={skyMaterial}>
        <sphereGeometry args={[280, 36, 22]} />
      </mesh>

      {/* Warm Golden Sunset + Cool Sky Architectural HDRI Reflections */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <group rotation={[-Math.PI / 3.4, 0.25, 0]}>
          <Lightformer
            form="rect"
            intensity={3.5}
            color="#FFD59E"
            position={[-12, 7, 6]}
            scale={[22, 7, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#87CEEB"
            position={[10, 8, -4]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[20, 6, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.8}
            color="#F5EFE6"
            position={[0, 10, 10]}
            scale={[24, 4, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.7}
            color="#6A7362"
            position={[0, -6, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={22}
          />
        </group>
      </Environment>

      {/* Golden Sunset Sunlight + Soft Sky Bounce */}
      <hemisphereLight args={['#B8D4EE', '#8E7D6A', 0.9]} />
      <ambientLight intensity={0.34} color="#FFF6E8" />
      <directionalLight
        position={[-38, 28, 24]}
        intensity={2.65}
        color="#FFE2B8"
        castShadow={castShadow}
        shadow-mapSize-width={deviceTier.shadowMapSize}
        shadow-mapSize-height={deviceTier.shadowMapSize}
        shadow-camera-near={4}
        shadow-camera-far={240}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-bias={-0.0003}
        shadow-normalBias={0.035}
      />

      <spotLight
        ref={keyLightRef}
        position={[0, 10, 8]}
        angle={0.62}
        penumbra={0.85}
        intensity={110}
        distance={36}
        decay={1.7}
        color="#FFF1DC"
      />

      {/* =====================================================================
          SHARED CAMPUS GROUNDS, ASPHALT STREET, CURBS, COMPOUND WALL & HORIZON
         ===================================================================== */}
      {/* Continuous landscaped campus ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, -90]} material={campusMats.lawn} receiveShadow>
        <planeGeometry args={[320, 320]} />
      </mesh>

      {/* Main Asphalt Road in front of TAITON HQ (matching Reference Image 1) */}
      <mesh position={[0, -0.025, 11.5]} rotation={[-Math.PI / 2, 0, 0]} material={campusMats.road} receiveShadow>
        <planeGeometry args={[90, 19.5]} />
      </mesh>
      {/* Sidewalk & Stone Curb along front of TAITON HQ */}
      <mesh position={[0, 0.01, 1.3]} material={campusMats.curb} receiveShadow>
        <boxGeometry args={[18, 0.08, 2.8]} />
      </mesh>

      {/* Continuous Campus Drive Connecting All Separate Product Buildings */}
      <mesh position={[0, -0.02, -96]} rotation={[-Math.PI / 2, 0, 0]} material={campusMats.road} receiveShadow>
        <planeGeometry args={[12.5, 200]} />
      </mesh>
      {[-6.45, 6.45].map((cx) => (
        <mesh key={cx} position={[cx, 0.01, -96]} material={campusMats.curb} receiveShadow>
          <boxGeometry args={[0.35, 0.07, 200]} />
        </mesh>
      ))}

      {/* Compound Perimeter Wall flanking TAITON HQ (Reference Image 1) */}
      <mesh position={[-15.8, 1.15, -5.0]} material={campusMats.compoundWall} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[18.5, 2.3, 0.35]} />
      </mesh>
      <mesh position={[15.8, 1.15, -5.0]} material={campusMats.compoundWall} castShadow={castShadow} receiveShadow>
        <boxGeometry args={[18.5, 2.3, 0.35]} />
      </mesh>

      {/* Campus Trees */}
      {treePlacements.map((t, idx) => (
        <CampusTree
          key={idx}
          position={t.pos}
          scale={t.scale}
          variant={t.variant}
          canopyMat={campusMats.canopyA}
          altCanopyMat={campusMats.canopyB}
          trunkMat={campusMats.trunk}
          castShadow={castShadow}
        />
      ))}

      {/* Distant Sunset City Skyline */}
      {skylineBlocks.map((b, idx) => (
        <mesh
          key={idx}
          position={b.pos as [number, number, number]}
          material={campusMats.skyline}
        >
          <boxGeometry args={b.size as [number, number, number]} />
        </mesh>
      ))}

      {/* =====================================================================
          OPENING SCENE: MAIN TAITON SHOWROOM BUILDING (Reference Image 1 & 2)
         ===================================================================== */}
      <TaitonMainBuilding
        materials={materials}
        scrollProgressRef={scrollProgressRef}
        isMobile={deviceTier.isMobile}
        isDraggingObjectRef={isDraggingObjectRef}
        autoCenterActive={autoCenterRef.current}
      />
    </>
  );
}
