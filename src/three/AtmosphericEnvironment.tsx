import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { getProceduralTextures } from './textures';
import type { DeviceTier } from '../types/scene';

interface AtmosphericEnvironmentProps {
  scrollProgressRef: React.MutableRefObject<number>;
  deviceTier: DeviceTier;
}

const PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  attribute float aScale;
  attribute float aSpeed;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * aSpeed + pos.x * 0.7) * 0.35;
    pos.x += cos(uTime * aSpeed * 0.7 + pos.z * 0.4) * 0.25;
    // Slight forward drift linked to scroll
    pos.z += sin(uScroll * 6.2831 + pos.y) * 0.6;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * (96.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;

    float distFade = smoothstep(42.0, 6.0, -mvPosition.z);
    vAlpha = distFade * (0.18 + 0.22 * sin(uTime * 1.1 + aScale * 12.0));
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float circle = smoothstep(0.5, 0.08, d);
    vec3 col = mix(vec3(0.682, 0.722, 0.761), vec3(0.776, 0.643, 0.416), 0.52);
    gl_FragColor = vec4(col, circle * clamp(vAlpha, 0.0, 0.36));
  }
`;

export function AtmosphericEnvironment({
  scrollProgressRef,
  deviceTier,
}: AtmosphericEnvironmentProps) {
  const textures = useMemo(() => getProceduralTextures(), []);
  const keyLightRef = useRef<THREE.SpotLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientDustRef = useRef<THREE.Points>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const atmosphereStops = useMemo(
    () => ({
      bgCharcoal: new THREE.Color('#15191E'),
      bgGraphite: new THREE.Color('#222A32'),
      bgShowroomWarm: new THREE.Color('#1D2228'),
      bgGallery: new THREE.Color('#1F262E'),
      bgFinale: new THREE.Color('#121A24'),
      floorCharcoal: new THREE.Color('#1B2027'),
      floorGraphite: new THREE.Color('#262F38'),
      floorWarm: new THREE.Color('#21262D'),
      floorFinale: new THREE.Color('#161F2B'),
    }),
    []
  );

  const particleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScroll: { value: 0 },
    }),
    []
  );

  const particleGeometry = useMemo(() => {
    const count = deviceTier.particleCount;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const speeds = new Float32Array(count);

    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 26;
      positions[i * 3 + 1] = rand() * 8.5 + 0.2;
      positions[i * 3 + 2] = 14 - rand() * 76; // Spans z = +14 down to -62
      scales[i] = 0.6 + rand() * 1.9;
      speeds[i] = 0.2 + rand() * 0.45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    return geo;
  }, [deviceTier.particleCount]);

  const particleMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: particleUniforms,
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [particleUniforms]
  );

  useEffect(() => {
    return () => {
      particleGeometry.dispose();
      particleMaterial.dispose();
    };
  }, [particleGeometry, particleMaterial]);

  useFrame((state) => {
    const p = scrollProgressRef.current;
    particleUniforms.uTime.value = state.clock.elapsedTime;
    particleUniforms.uScroll.value = p;

    if (bgColorRef.current && fogRef.current && floorMatRef.current) {
      const techW = THREE.MathUtils.smoothstep(p, 0.24, 0.36) * (1 - THREE.MathUtils.smoothstep(p, 0.42, 0.5));
      const warmW = THREE.MathUtils.smoothstep(p, 0.44, 0.56) * (1 - THREE.MathUtils.smoothstep(p, 0.72, 0.8));
      const galleryW = THREE.MathUtils.smoothstep(p, 0.7, 0.8) * (1 - THREE.MathUtils.smoothstep(p, 0.86, 0.94));
      const finaleW = THREE.MathUtils.smoothstep(p, 0.85, 0.95);

      bgColorRef.current
        .copy(atmosphereStops.bgCharcoal)
        .lerp(atmosphereStops.bgGraphite, techW)
        .lerp(atmosphereStops.bgShowroomWarm, warmW)
        .lerp(atmosphereStops.bgGallery, galleryW)
        .lerp(atmosphereStops.bgFinale, finaleW);

      fogRef.current.color.copy(bgColorRef.current);

      floorMatRef.current.color
        .copy(atmosphereStops.floorCharcoal)
        .lerp(atmosphereStops.floorGraphite, techW)
        .lerp(atmosphereStops.floorWarm, Math.max(warmW, galleryW))
        .lerp(atmosphereStops.floorFinale, finaleW);
    }

    if (keyLightRef.current) {
      // Follow camera focal corridor along Z so hero, profile, enclosure, gallery, and finale receive warm showroom sculpting
      const zFocus = THREE.MathUtils.lerp(2, -52, p);
      keyLightRef.current.position.set(
        5 + Math.sin(p * Math.PI * 2) * 3.5,
        9.5 - p * 1.5,
        zFocus + 6
      );
      keyLightRef.current.target.position.set(0, 1.4, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
      const finaleDim = 1 - THREE.MathUtils.smoothstep(p, 0.85, 0.95) * 0.4;
      keyLightRef.current.intensity = (182 + Math.sin(p * Math.PI * 3) * 28) * finaleDim;
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = 2.15 + Math.cos(p * Math.PI * 4) * 0.35;
    }
  });

  return (
    <>
      <color ref={bgColorRef} attach="background" args={['#15191E']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#15191E', deviceTier.isMobile ? 0.026 : 0.022]} />

      {/* Dark Luxury Architectural Showroom HDRI Environment */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 0.2]}>
          <Lightformer
            form="rect"
            intensity={3.1}
            color="#FFF4E2"
            position={[0, 8, -4]}
            scale={[18, 2.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#C6A46A"
            position={[-9, 3.5, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[12, 1.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.5}
            color="#AEB8C2"
            position={[9, 4, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[14, 1.8, 1]}
          />
          <Lightformer
            form="ring"
            intensity={0.45}
            color="#2A343E"
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={14}
          />
        </group>
      </Environment>

      {/* Warm Showroom Spotlights + Architectural Steel Rim Rig */}
      <ambientLight intensity={0.34} color="#D8CFC2" />
      <directionalLight
        ref={rimLightRef}
        position={[-7, 8, -12]}
        intensity={2.15}
        color="#B8CCE0"
      />
      <spotLight
        ref={keyLightRef}
        position={[5, 9.5, 6]}
        angle={0.46}
        penumbra={0.85}
        intensity={182}
        distance={38}
        decay={1.8}
        color="#FFEAD0"
        castShadow={!deviceTier.isMobile}
        shadow-mapSize-width={deviceTier.shadowMapSize}
        shadow-mapSize-height={deviceTier.shadowMapSize}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
        shadow-radius={3}
      />

      {/* Dark Honed Concrete / Basalt Showroom Floor Corridor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -28]} receiveShadow>
        <planeGeometry args={[90, 130]} />
        <meshStandardMaterial
          ref={floorMatRef}
          color="#1B2027"
          metalness={0.18}
          roughness={0.56}
          aoMap={textures.floorAo}
          aoMapIntensity={0.55}
          envMapIntensity={0.12}
        />
      </mesh>

      {/* Subtle Champagne Architectural Floor Light-Guide Strips */}
      {[-3.4, 3.4].map((x) => (
        <mesh key={x} position={[x, -0.012, -22]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.022, 80]} />
          <meshBasicMaterial color="#C6A46A" transparent opacity={0.28} />
        </mesh>
      ))}

      {/* Subtle Architectural Showroom Concrete Pilasters along outer gallery flanks */}
      {[-6, -20, -34, -48].map((z) =>
        [-10.5, 10.5].map((x) => (
          <group key={`${x}_${z}`} position={[x, 4.4, z]}>
            <mesh receiveShadow>
              <boxGeometry args={[0.55, 9.0, 1.35]} />
              <meshStandardMaterial color="#1F262E" metalness={0.08} roughness={0.78} />
            </mesh>
            <mesh position={[x < 0 ? 0.28 : -0.28, -0.5, 0]}>
              <boxGeometry args={[0.02, 7.6, 0.04]} />
              <meshBasicMaterial color="#C6A46A" transparent opacity={0.22} />
            </mesh>
          </group>
        ))
      )}

      {!deviceTier.isMobile && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.55}
          scale={24}
          blur={2.4}
          far={5}
          resolution={256}
          color="#07090C"
        />
      )}

      {/* Floating atmospheric dust & micro-metallic particles */}
      <points ref={ambientDustRef} geometry={particleGeometry} material={particleMaterial} />
    </>
  );
}
