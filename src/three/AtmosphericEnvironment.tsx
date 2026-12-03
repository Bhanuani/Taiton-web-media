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
    vec3 col = mix(vec3(0.659, 0.686, 0.710), vec3(0.839, 0.757, 0.627), 0.55);
    gl_FragColor = vec4(col, circle * clamp(vAlpha, 0.0, 0.34));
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
      bgDaylight: new THREE.Color('#FFFFFF'),
      bgTechnical: new THREE.Color('#F5F7F8'),
      bgWarmShowroom: new THREE.Color('#F8F5F0'),
      bgGallery: new THREE.Color('#F5F0E8'),
      bgFinale: new THREE.Color('#102F4A'),
      fogDaylight: new THREE.Color('#F5F7F8'),
      fogWarm: new THREE.Color('#EFEBE4'),
      fogFinale: new THREE.Color('#174C78'),
      floorDaylight: new THREE.Color('#ECEFF2'),
      floorWarm: new THREE.Color('#EAE4DA'),
      floorFinale: new THREE.Color('#133757'),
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
        blending: THREE.NormalBlending,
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
        .copy(atmosphereStops.bgDaylight)
        .lerp(atmosphereStops.bgTechnical, techW)
        .lerp(atmosphereStops.bgWarmShowroom, warmW)
        .lerp(atmosphereStops.bgGallery, galleryW)
        .lerp(atmosphereStops.bgFinale, finaleW);

      fogRef.current.color
        .copy(atmosphereStops.fogDaylight)
        .lerp(atmosphereStops.fogWarm, Math.max(warmW, galleryW))
        .lerp(atmosphereStops.fogFinale, finaleW);

      floorMatRef.current.color
        .copy(atmosphereStops.floorDaylight)
        .lerp(atmosphereStops.floorWarm, Math.max(warmW, galleryW))
        .lerp(atmosphereStops.floorFinale, finaleW);
    }

    if (keyLightRef.current) {
      // Follow camera focal corridor along Z so hero, profile, enclosure, gallery, and finale all receive sculpted showroom lighting
      const zFocus = THREE.MathUtils.lerp(2, -52, p);
      keyLightRef.current.position.set(
        5 + Math.sin(p * Math.PI * 2) * 3.5,
        9.5 - p * 1.5,
        zFocus + 6
      );
      keyLightRef.current.target.position.set(0, 1.4, zFocus);
      keyLightRef.current.target.updateMatrixWorld();
      const finaleDim = 1 - THREE.MathUtils.smoothstep(p, 0.85, 0.95) * 0.52;
      keyLightRef.current.intensity = (148 + Math.sin(p * Math.PI * 3) * 28) * finaleDim;
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = 1.9 + Math.cos(p * Math.PI * 4) * 0.35;
    }
  });

  return (
    <>
      <color ref={bgColorRef} attach="background" args={['#FFFFFF']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#F5F7F8', deviceTier.isMobile ? 0.02 : 0.017]} />

      {/* Architectural Showroom Studio HDRI Environment */}
      <Environment resolution={deviceTier.envResolution} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 0.2]}>
          <Lightformer
            form="rect"
            intensity={3.2}
            color="#FFFDF8"
            position={[0, 8, -4]}
            scale={[18, 2.4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#D6C1A0"
            position={[-9, 3, 2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[12, 1.2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#F5F7F8"
            position={[9, 4, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[14, 1.8, 1]}
          />
          <Lightformer
            form="ring"
            intensity={1.3}
            color="#FFFFFF"
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={14}
          />
        </group>
      </Environment>

      {/* Natural Daylight + Warm Architectural Showroom Lighting Rig */}
      <ambientLight intensity={0.58} color="#F7F5F0" />
      <directionalLight
        ref={rimLightRef}
        position={[-7, 8, -12]}
        intensity={1.9}
        color="#F8FAFC"
      />
      <spotLight
        ref={keyLightRef}
        position={[5, 9.5, 6]}
        angle={0.48}
        penumbra={0.85}
        intensity={148}
        distance={38}
        decay={1.8}
        color="#FFF9F0"
        castShadow={!deviceTier.isMobile}
        shadow-mapSize-width={deviceTier.shadowMapSize}
        shadow-mapSize-height={deviceTier.shadowMapSize}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
        shadow-radius={3}
      />

      {/* Architectural Limestone / Showroom Floor Corridor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -22]} receiveShadow>
        <planeGeometry args={[52, 92]} />
        <meshStandardMaterial
          ref={floorMatRef}
          color="#ECEFF2"
          metalness={0.04}
          roughness={0.86}
          roughnessMap={textures.floorRoughness}
          aoMap={textures.floorAo}
          aoMapIntensity={0.42}
          envMapIntensity={0.22}
        />
      </mesh>

      {/* Subtle Champagne Architectural Floor Light-Guide Strips */}
      {[-3.4, 3.4].map((x) => (
        <mesh key={x} position={[x, -0.012, -22]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.025, 80]} />
          <meshBasicMaterial color="#D6C1A0" transparent opacity={0.45} />
        </mesh>
      ))}

      {!deviceTier.isMobile && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.26}
          scale={24}
          blur={2.4}
          far={5}
          resolution={256}
          color="#102F4A"
        />
      )}

      {/* Floating atmospheric dust & micro-metallic particles */}
      <points ref={ambientDustRef} geometry={particleGeometry} material={particleMaterial} />
    </>
  );
}
